import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  type OnModuleInit,
} from '@nestjs/common';
import { instanceToPlain } from 'class-transformer';
import { InjectModel } from '@nestjs/mongoose';
import {
  Model,
  Types,
  isObjectIdOrHexString,
  type UpdateQuery,
} from 'mongoose';
import { type ContaAtual, normalizarEmail } from '../auth/conta';

import { Engenheiro } from './entities/engenheiro.entity';
import { CreateEngenheiroDto } from './dto/create-engenheiro.dto';
import { SalvarPerfilDto } from './dto/salvar-perfil.dto';
import { UpdateEngenheiroDto } from './dto/update-engenheiro.dto';
import {
  ArquivosPerfilService,
  type AlteracoesAnexos,
  type TipoAnexo,
} from './arquivos-perfil.service';

const camposTecnicos = [
  'formacao',
  'nivelProfissional',
  'experienciaIndustrialMeses',
  'certificacoes',
  'habilidades',
  'pretensaoSalarial',
  'cidade',
  'estado',
  'disponibilidadeMudanca',
] as const;
export type PerfilTecnico = Pick<Engenheiro, (typeof camposTecnicos)[number]>;

@Injectable()
export class EngenheirosService implements OnModuleInit {
  constructor(
    @InjectModel(Engenheiro.name)
    private readonly engenheiroModel: Model<Engenheiro>,
    private readonly arquivos: ArquivosPerfilService,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.engenheiroModel.init();
  }

  async create(conta: ContaAtual, dto: CreateEngenheiroDto) {
    this.validarEmail(conta, dto.email);
    try {
      const perfil = new this.engenheiroModel(dto);
      perfil.email = conta.email;
      perfil.contaId = new Types.ObjectId(conta.id);
      return await perfil.save();
    } catch (error) {
      this.verificarDuplicidade(error);
      throw error;
    }
  }

  findProfile(contaId: string) {
    return this.engenheiroModel.findOne({ contaId }).exec();
  }

  findTechnicalProfile(contaId: string) {
    return this.engenheiroModel
      .findOne({ contaId })
      .select(camposTecnicos.join(' ') + ' -_id')
      .lean<PerfilTecnico>()
      .exec();
  }

  async saveProfile(
    conta: ContaAtual,
    dto: SalvarPerfilDto,
    alteracoes?: AlteracoesAnexos,
  ) {
    if (dto.dadosPessoais.nascimento > new Date().toISOString().slice(0, 10)) {
      throw new BadRequestException('Informe uma data de nascimento válida');
    }

    const contaId = new Types.ObjectId(conta.id);
    const anexos = alteracoes ? await this.arquivos.gravar(alteracoes) : {};
    const { pretensaoSalarial, dadosPessoais, ...campos } = dto;
    const update = {
      $set: {
        ...campos,
        ...anexos,
        dadosPessoais: instanceToPlain(dadosPessoais, {
          exposeUnsetFields: false,
        }),
        email: conta.email,
        crea: dto.crea ?? '',
        certificacoes: dto.certificacoes ?? [],
        experienciaIndustrialMeses: dto.experienciaIndustrialMeses ?? 0,
        disponibilidadeMudanca: dto.disponibilidadeMudanca ?? false,
        ...(pretensaoSalarial != null ? { pretensaoSalarial } : {}),
      },
      ...(pretensaoSalarial == null
        ? { $unset: { pretensaoSalarial: 1 } }
        : {}),
    };

    if (!Object.keys(anexos).length)
      return this.atualizarPerfil(contaId, update, 'after');

    const anterior = await this.atualizarPerfil(
      contaId,
      update,
      'before',
    ).catch(async (error: unknown) => {
      const atual = await this.findProfile(conta.id).catch(() => undefined);
      // Em uma falha de conexão, o MongoDB pode já ter aplicado a gravação.
      if (atual !== undefined) {
        await this.arquivos.remover({
          foto: atual?.foto?.id.equals(anexos.foto?.id)
            ? undefined
            : anexos.foto,
          curriculo: atual?.curriculo?.id.equals(anexos.curriculo?.id)
            ? undefined
            : anexos.curriculo,
        });
      }
      throw error;
    });
    await this.arquivos.remover({
      foto: 'foto' in anexos ? anterior?.foto : undefined,
      curriculo: 'curriculo' in anexos ? anterior?.curriculo : undefined,
    });
    return this.findProfile(conta.id);
  }

  async baixarAnexo(contaId: string, tipo: TipoAnexo, id: string) {
    const perfil = await this.findProfile(contaId);
    return this.arquivos.servir(tipo, perfil?.[tipo], id);
  }

  private async atualizarPerfil(
    contaId: Types.ObjectId,
    update: UpdateQuery<Engenheiro>,
    returnDocument: 'before' | 'after',
  ) {
    try {
      return await this.engenheiroModel
        .findOneAndUpdate({ contaId }, update, {
          upsert: true,
          returnDocument,
          runValidators: true,
        })
        .exec();
    } catch (error) {
      if (this.isDuplicate(error)) {
        const perfil = await this.engenheiroModel
          .findOneAndUpdate({ contaId }, update, {
            returnDocument,
            runValidators: true,
          })
          .exec();
        if (perfil) return perfil;
      }
      this.verificarDuplicidade(error);
      throw error;
    }
  }

  async findAll(contaId: string) {
    return this.engenheiroModel.find({ contaId }).exec();
  }

  async findOne(contaId: string, id: string) {
    this.validarId(id);

    const engenheiro = await this.engenheiroModel
      .findOne({ _id: id, contaId })
      .exec();

    if (!engenheiro) {
      throw new NotFoundException('Engenheiro não encontrado');
    }

    return engenheiro;
  }

  async update(conta: ContaAtual, id: string, dto: UpdateEngenheiroDto) {
    this.validarId(id);
    if (dto.email !== undefined) this.validarEmail(conta, dto.email);

    try {
      const engenheiro = await this.engenheiroModel
        .findOneAndUpdate({ _id: id, contaId: conta.id }, dto, {
          returnDocument: 'after',
          runValidators: true,
        })
        .exec();

      if (!engenheiro) {
        throw new NotFoundException('Engenheiro não encontrado');
      }

      return engenheiro;
    } catch (error) {
      this.verificarDuplicidade(error);
      throw error;
    }
  }

  async remove(contaId: string, id: string) {
    this.validarId(id);

    const engenheiro = await this.engenheiroModel
      .findOneAndDelete({ _id: id, contaId })
      .exec();

    if (!engenheiro) {
      throw new NotFoundException('Engenheiro não encontrado');
    }

    await this.arquivos.remover({
      foto: engenheiro.foto,
      curriculo: engenheiro.curriculo,
    });
    return {
      mensagem: 'Engenheiro excluído com sucesso',
    };
  }

  private validarId(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('ID inválido');
    }
  }

  private validarEmail(conta: ContaAtual, email: string) {
    if (typeof email !== 'string' || normalizarEmail(email) !== conta.email) {
      throw new ForbiddenException('O e-mail do perfil deve ser o da conta');
    }
  }

  private isDuplicate(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    );
  }

  private verificarDuplicidade(error: unknown) {
    if (this.isDuplicate(error)) {
      throw new ConflictException(
        'Já existe um perfil para esta conta ou e-mail',
      );
    }
  }
}
