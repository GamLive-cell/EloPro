import { extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  StreamableFile,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { fileTypeFromBuffer } from 'file-type';
import { mongo, type Connection } from 'mongoose';

export const LIMITE_CURRICULO = 50_000_000;
const LIMITE_FOTO = 2_000_000;
const tiposFoto: Readonly<Record<string, string>> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};
const extensoesEquivalentes: Readonly<Record<string, readonly string[]>> = {
  doc: ['cfb', 'doc', 'rtf'],
  jpeg: ['jpg'],
  tif: ['tif', 'tiff'],
  tiff: ['tif', 'tiff'],
  heic: ['heic', 'heif'],
  heif: ['heic', 'heif'],
  png: ['png', 'apng'],
};
const extensoesCurriculo = new Set([
  'pdf',
  'doc',
  'docx',
  'odt',
  'rtf',
  'txt',
  'png',
  'jpg',
  'jpeg',
  'webp',
  'gif',
  'bmp',
  'tif',
  'tiff',
  'heic',
  'heif',
]);

export type TipoAnexo = 'foto' | 'curriculo';
export interface ArquivoRecebido {
  originalname: string;
  buffer: Buffer;
}
export interface AnexoPerfil {
  id: mongo.ObjectId;
  nome: string;
  tamanho: number;
  tipo: string;
}
export type AlteracoesAnexos = Partial<
  Record<TipoAnexo, ArquivoRecebido | null>
>;
export type AnexosPerfil = Partial<Record<TipoAnexo, AnexoPerfil | null>>;

function textoValido(buffer: Buffer): boolean {
  const marcaUtf16 = buffer.subarray(0, 2).toString('hex');
  const encoding =
    marcaUtf16 === 'fffe'
      ? 'utf-16le'
      : marcaUtf16 === 'feff'
        ? 'utf-16be'
        : 'windows-1252';
  const texto = new TextDecoder(encoding).decode(buffer);
  // oxlint-disable-next-line eslint/no-control-regex -- Texto de currículo aceita tabulação e quebra de linha.
  return !/[\u0000-\u0008\u000e-\u001f]/.test(texto);
}

@Injectable()
export class ArquivosPerfilService {
  private readonly logger = new Logger(ArquivosPerfilService.name);
  private bucket?: mongo.GridFSBucket;

  constructor(@InjectConnection() private readonly connection: Connection) {}

  private storage(): mongo.GridFSBucket {
    const db = this.connection.db;
    if (!db) throw new Error('Conexão com MongoDB indisponível');
    return (this.bucket ??= new mongo.GridFSBucket(db, {
      bucketName: 'perfil_arquivos',
    }));
  }

  async gravar(alteracoes: AlteracoesAnexos): Promise<AnexosPerfil> {
    const entradas = await Promise.all(
      (['foto', 'curriculo'] as const).map(async (tipo) => {
        const arquivo = alteracoes[tipo];
        const anexo = arquivo ? await this.validar(tipo, arquivo) : arquivo;
        return { tipo, arquivo, anexo };
      }),
    );
    const anexos: AnexosPerfil = {};
    try {
      for (const { tipo, arquivo, anexo } of entradas) {
        if (anexo === undefined) continue;
        anexos[tipo] = anexo;
        if (arquivo && anexo) {
          const upload = this.storage().openUploadStreamWithId(
            anexo.id,
            anexo.nome,
          );
          await pipeline([arquivo.buffer], upload);
        }
      }
      return anexos;
    } catch (error) {
      await this.remover(anexos);
      throw error;
    }
  }

  async copiarCurriculo(original: AnexoPerfil): Promise<AnexoPerfil> {
    const copia = {
      id: new mongo.ObjectId(),
      nome: original.nome,
      tamanho: original.tamanho,
      tipo: original.tipo,
    };
    const bucket = this.storage();
    try {
      await pipeline(
        bucket.openDownloadStream(original.id),
        bucket.openUploadStreamWithId(copia.id, copia.nome),
      );
      return copia;
    } catch {
      await this.remover({ curriculo: copia });
      throw new ConflictException(
        'Não foi possível anexar o currículo. Confira o arquivo no seu perfil e tente novamente.',
      );
    }
  }

  servir(tipo: TipoAnexo, anexo: AnexoPerfil | null | undefined, id: string) {
    if (!anexo || anexo.id.toHexString() !== id) {
      throw new NotFoundException('Arquivo não encontrado');
    }
    const foto = tipo === 'foto';
    // O nome enviado pelo navegador entra no cabeçalho apenas codificado.
    const nome = encodeURIComponent(anexo.nome).replace(
      /[!'()*]/g,
      (char) => '%' + char.charCodeAt(0).toString(16),
    );
    return new StreamableFile(this.storage().openDownloadStream(anexo.id), {
      length: anexo.tamanho,
      type: foto ? anexo.tipo : 'application/octet-stream',
      disposition: foto
        ? 'inline'
        : `attachment; filename="curriculo${extname(anexo.nome)}"; filename*=UTF-8''${nome}`,
    });
  }

  async remover(anexos: AnexosPerfil) {
    for (const anexo of Object.values(anexos)) {
      if (!anexo) continue;
      try {
        await this.storage().delete(anexo.id);
      } catch {
        this.logger.warn(
          `Não foi possível limpar o arquivo ${anexo.id.toHexString()}`,
        );
      }
    }
  }

  private async validar(
    tipo: TipoAnexo,
    { originalname, buffer }: ArquivoRecebido,
  ): Promise<AnexoPerfil> {
    const foto = tipo === 'foto';
    if (
      !buffer.length ||
      buffer.length > (foto ? LIMITE_FOTO : LIMITE_CURRICULO)
    ) {
      throw new BadRequestException(
        foto
          ? 'Envie uma foto de até 2 MB após o recorte'
          : 'Envie um currículo de até 50 MB',
      );
    }
    const nome = originalname
      .normalize('NFC')
      .replace(/[\p{Cc}\p{Cf}]/gu, '')
      .trim();
    const extensao = extname(nome).slice(1).toLowerCase();
    if (!foto && (nome.length > 255 || !extensoesCurriculo.has(extensao))) {
      throw new BadRequestException(
        'Use um nome de até 255 caracteres e um formato de currículo aceito',
      );
    }

    const detectado = await fileTypeFromBuffer(buffer).catch(() => undefined);
    const tipoFoto =
      detectado && Object.hasOwn(tiposFoto, detectado.ext)
        ? tiposFoto[detectado.ext]
        : undefined;
    const candidatos = Object.hasOwn(extensoesEquivalentes, extensao)
      ? extensoesEquivalentes[extensao]
      : [extensao];
    const valido = foto
      ? !!tipoFoto
      : detectado
        ? candidatos.includes(detectado.ext)
        : extensao === 'txt' && textoValido(buffer);
    if (!valido) {
      throw new BadRequestException(
        foto
          ? 'Use uma imagem JPG, PNG ou WebP para a foto'
          : 'O conteúdo do currículo não corresponde ao formato do arquivo',
      );
    }
    return {
      id: new mongo.ObjectId(),
      nome: foto ? `foto.${detectado?.ext}` : nome,
      tamanho: buffer.length,
      tipo: foto && tipoFoto ? tipoFoto : 'application/octet-stream',
    };
  }
}
