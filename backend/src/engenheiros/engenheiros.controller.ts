import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Header,
} from '@nestjs/common';
import { CurrentUser } from '@nestjs/authentication';
import { Can } from '@nestjs/authorization';
import type { ContaAtual } from '../auth/conta';
import { ContaPolicy } from '../auth/conta.policy';

import { EngenheirosService } from './engenheiros.service';
import { CreateEngenheiroDto } from './dto/create-engenheiro.dto';
import { UpdateEngenheiroDto } from './dto/update-engenheiro.dto';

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
