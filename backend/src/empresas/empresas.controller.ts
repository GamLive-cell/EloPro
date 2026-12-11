import { Body, Controller, Get, Header, Put } from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { ContaAtual } from '../auth/conta';
import { ContaPolicy } from '../auth/conta.policy';
import { EmpresasService } from './empresas.service';
import { CreateEmpresaDto } from './dto/create-empresa.dto';

@Controller('empresas')
@Can(ContaPolicy, 'empresa')
export class EmpresasController {
  constructor(private readonly empresas: EmpresasService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  findAll(@CurrentUser() conta: ContaAtual) {
    return this.empresas.findAll(conta.id);
  }

  @Get('me')
  @Header('Cache-Control', 'no-store')
  async findProfile(@CurrentUser() conta: ContaAtual) {
    return { perfil: await this.empresas.findProfile(conta.id) };
  }

  @Put('me')
  @Header('Cache-Control', 'no-store')
  saveProfile(@CurrentUser() conta: ContaAtual, @Body() dto: CreateEmpresaDto) {
    return this.empresas.saveProfile(conta.id, dto);
  }
}
