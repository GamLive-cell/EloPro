import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { CurrentUser, Public } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { ContaAtual } from '../auth/conta';
import { ContaPolicy } from '../auth/conta.policy';
import { EscreverVagaDto, PublicarVagaDto } from './vaga.dto';
import { VagasService } from './vagas.service';

@Controller('vagas')
export class VagasController {
  constructor(private readonly vagas: VagasService) {}

  @Public()
  @Header('Cache-Control', 'no-store')
  @Get()
  abertas() {
    return this.vagas.abertas();
  }

  @Can(ContaPolicy, 'empresa')
  @Header('Cache-Control', 'no-store')
  @Get('minhas')
  minhas(@CurrentUser() conta: ContaAtual) {
    return this.vagas.minhas(conta.id);
  }

  @Can(ContaPolicy, 'engenheiro')
  @Header('Cache-Control', 'no-store')
  @Get('match')
  listarMatches(@CurrentUser() conta: ContaAtual) {
    return this.vagas.listarMatches(conta.id);
  }

  @Can(ContaPolicy, 'engenheiro')
  @Header('Cache-Control', 'no-store')
  @Get(':id/match')
  detalharMatch(
    @CurrentUser() conta: ContaAtual,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vagas.detalharMatch(conta.id, id);
  }

  @Public()
  @Header('Cache-Control', 'no-store')
  @Get(':id')
  buscar(@Param('id', ParseUUIDPipe) id: string) {
    return this.vagas.buscar(id);
  }

  @Can(ContaPolicy, 'empresa')
  @Post()
  publicar(@CurrentUser() conta: ContaAtual, @Body() dto: PublicarVagaDto) {
    return this.vagas.publicar(conta, dto);
  }

  @Can(ContaPolicy, 'empresa')
  @Put(':id')
  editar(
    @CurrentUser() conta: ContaAtual,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EscreverVagaDto,
  ) {
    return this.vagas.editar(conta.id, id, dto);
  }

  @Can(ContaPolicy, 'empresa')
  @Patch(':id/encerrar')
  encerrar(
    @CurrentUser() conta: ContaAtual,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.vagas.encerrar(conta.id, id);
  }
}
