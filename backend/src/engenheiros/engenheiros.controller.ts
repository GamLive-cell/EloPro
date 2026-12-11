import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
} from '@nestjs/common';

import { EngenheirosService } from './engenheiros.service';
import { CreateEngenheiroDto } from './dto/create-engenheiro.dto';
import { UpdateEngenheiroDto } from './dto/update-engenheiro.dto';

@Controller('engenheiros')
export class EngenheirosController {
  constructor(
    private readonly engenheirosService: EngenheirosService,
  ) {}

  @Post()
  create(@Body() dto: CreateEngenheiroDto) {
    return this.engenheirosService.create(dto);
  }

  @Get()
  findAll() {
    return this.engenheirosService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.engenheirosService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateEngenheiroDto,
  ) {
    return this.engenheirosService.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.engenheirosService.remove(id);
  }
}