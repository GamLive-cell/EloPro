import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { ContaAtual } from '../auth/conta';
import { ContaPolicy } from '../auth/conta.policy';
import { AtualizarStatusDto, EnviarCandidaturaDto } from './candidatura.dto';
import { CandidaturasService } from './candidaturas.service';
import { EnviarMensagemDto } from './enviar-mensagem.dto';
import { MensagensCandidaturaService } from './mensagens-candidatura.service';

@Controller('candidaturas')
export class CandidaturasController {
  constructor(
    private readonly candidaturas: CandidaturasService,
    private readonly mensagens: MensagensCandidaturaService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'autenticada')
  listar(@CurrentUser() conta: ContaAtual) {
    return this.candidaturas.listar(conta);
  }

  @Post('vagas/:id')
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'engenheiro')
  enviar(
    @CurrentUser() conta: ContaAtual,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EnviarCandidaturaDto,
  ) {
    if (dto.contaId !== conta.id) {
      throw new ForbiddenException(
        'A conta mudou. Entre novamente antes de enviar a candidatura.',
      );
    }
    return this.candidaturas.enviar(conta, id);
  }

  @Patch(':id/status')
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'empresa')
  alterarStatus(
    @CurrentUser() conta: ContaAtual,
    @Param('id') id: string,
    @Body() dto: AtualizarStatusDto,
  ) {
    return this.candidaturas.alterarStatus(conta, id, dto);
  }

  @Get(':id/curriculo')
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'autenticada')
  @Header('X-Content-Type-Options', 'nosniff')
  @Header('Cross-Origin-Resource-Policy', 'same-origin')
  baixarCurriculo(@CurrentUser() conta: ContaAtual, @Param('id') id: string) {
    return this.candidaturas.baixarCurriculo(conta, id);
  }

  @Get(':id/mensagens')
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'autenticada')
  consultarMensagens(
    @CurrentUser() conta: ContaAtual,
    @Param('id') id: string,
    @Query('antesDe') antesDe?: string,
  ) {
    return this.mensagens.consultar(conta, id, antesDe);
  }

  @Post(':id/mensagens')
  @Header('Cache-Control', 'no-store')
  @Can(ContaPolicy, 'autenticada')
  enviarMensagem(
    @CurrentUser() conta: ContaAtual,
    @Param('id') id: string,
    @Body() dto: EnviarMensagemDto,
  ) {
    return this.mensagens.enviar(conta, id, dto);
  }
}
