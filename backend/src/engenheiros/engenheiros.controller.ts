import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Put,
  Param,
  Delete,
  Header,
  BadRequestException,
  ForbiddenException,
  UploadedFiles,
  UseInterceptors,
  ValidationPipe,
  type PipeTransform,
} from '@nestjs/common';
import { FileFieldsInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { ContaAtual } from '../auth/conta';
import { ContaPolicy } from '../auth/conta.policy';

import { EngenheirosService } from './engenheiros.service';
import { CreateEngenheiroDto } from './dto/create-engenheiro.dto';
import { SalvarPerfilDto } from './dto/salvar-perfil.dto';
import { UpdateEngenheiroDto } from './dto/update-engenheiro.dto';
import {
  LIMITE_CURRICULO,
  type AlteracoesAnexos,
  type ArquivoRecebido,
  type TipoAnexo,
} from './arquivos-perfil.service';

interface PerfilMultipart {
  perfil: SalvarPerfilDto;
  contaId: string;
  removerFoto: boolean;
  removerCurriculo: boolean;
}

class PerfilMultipartPipe implements PipeTransform<
  unknown,
  Promise<PerfilMultipart>
> {
  private readonly validator = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  async transform(value: unknown): Promise<PerfilMultipart> {
    if (!value || typeof value !== 'object') {
      throw new BadRequestException(
        'Envie os dados do perfil junto com os arquivos',
      );
    }
    const { perfil, contaId, removerFoto, removerCurriculo, ...extras } =
      value as Record<string, unknown>;
    if (
      Object.keys(extras).length ||
      typeof perfil !== 'string' ||
      typeof contaId !== 'string' ||
      (removerFoto !== undefined && removerFoto !== 'true') ||
      (removerCurriculo !== undefined && removerCurriculo !== 'true')
    ) {
      throw new BadRequestException('Campos de envio do perfil inválidos');
    }
    let dados: unknown;
    try {
      dados = JSON.parse(perfil);
    } catch {
      throw new BadRequestException('Dados do perfil inválidos');
    }
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) {
      throw new BadRequestException('Dados do perfil inválidos');
    }
    return {
      perfil: await this.validator.transform(dados, {
        type: 'body',
        metatype: SalvarPerfilDto,
      }),
      contaId,
      removerFoto: removerFoto === 'true',
      removerCurriculo: removerCurriculo === 'true',
    };
  }
}

@Controller('engenheiros')
@Can(ContaPolicy, 'engenheiro')
export class EngenheirosController {
  constructor(private readonly engenheirosService: EngenheirosService) {}

  @Post()
  create(@CurrentUser() conta: ContaAtual, @Body() dto: CreateEngenheiroDto) {
    return this.engenheirosService.create(conta, dto);
  }

  @Get()
  @Header('Cache-Control', 'no-store')
  findAll(@CurrentUser() conta: ContaAtual) {
    return this.engenheirosService.findAll(conta.id);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  async findProfile(@CurrentUser() conta: ContaAtual) {
    return { perfil: await this.engenheirosService.findProfile(conta.id) };
  }

  @Put('me')
  @Header('Cache-Control', 'no-store')
  saveProfile(@CurrentUser() conta: ContaAtual, @Body() dto: SalvarPerfilDto) {
    return this.engenheirosService.saveProfile(conta, dto);
  }

  @Put('me/anexos')
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FileFieldsInterceptor(
      [
        { name: 'foto', maxCount: 1 },
        { name: 'curriculo', maxCount: 1 },
      ],
      {
        defParamCharset: 'utf8',
        limits: {
          fileSize: LIMITE_CURRICULO + 1,
          files: 2,
          fields: 4,
          fieldSize: 128_000,
          parts: 7,
        },
      },
    ),
  )
  saveProfileWithFiles(
    @CurrentUser() conta: ContaAtual,
    @Body(new PerfilMultipartPipe()) dados: PerfilMultipart,
    @UploadedFiles() files?: Partial<Record<TipoAnexo, ArquivoRecebido[]>>,
  ) {
    if (dados.contaId !== conta.id) {
      throw new ForbiddenException(
        'A conta mudou. Abra o perfil novamente antes de salvar os arquivos',
      );
    }
    const foto = files?.foto?.[0];
    const curriculo = files?.curriculo?.[0];
    if ((foto && dados.removerFoto) || (curriculo && dados.removerCurriculo)) {
      throw new BadRequestException(
        'Escolha entre remover ou substituir cada arquivo',
      );
    }
    const anexos: AlteracoesAnexos = {
      foto: dados.removerFoto ? null : foto,
      curriculo: dados.removerCurriculo ? null : curriculo,
    };
    return this.engenheirosService.saveProfile(conta, dados.perfil, anexos);
  }

  @Get('me/:tipo/:id')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cross-Origin-Resource-Policy', 'same-origin')
  readFile(
    @CurrentUser() conta: ContaAtual,
    @Param('tipo') tipo: string,
    @Param('id') id: string,
  ) {
    if (tipo !== 'foto' && tipo !== 'curriculo') {
      throw new BadRequestException('Tipo de arquivo inválido');
    }
    return this.engenheirosService.baixarAnexo(conta.id, tipo, id);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  findOne(@CurrentUser() conta: ContaAtual, @Param('id') id: string) {
    return this.engenheirosService.findOne(conta.id, id);
  }

  @Patch(':id')
  update(
    @CurrentUser() conta: ContaAtual,
    @Param('id') id: string,
    @Body() dto: UpdateEngenheiroDto,
  ) {
    return this.engenheirosService.update(conta, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() conta: ContaAtual, @Param('id') id: string) {
    return this.engenheirosService.remove(conta.id, id);
  }
}
