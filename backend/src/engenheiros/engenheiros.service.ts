import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, isObjectIdOrHexString } from 'mongoose';

import { Engenheiro } from './entities/engenheiro.entity';
import { CreateEngenheiroDto } from './dto/create-engenheiro.dto';
import { UpdateEngenheiroDto } from './dto/update-engenheiro.dto';

@Injectable()
export class EngenheirosService {
  constructor(
    @InjectModel(Engenheiro.name)
    private readonly engenheiroModel: Model<Engenheiro>,
  ) {}

  async create(dto: CreateEngenheiroDto) {
    try {
      return await this.engenheiroModel.create(dto);
    } catch (error) {
      this.verificarDuplicidade(error);
      throw error;
    }
  }

  async findAll() {
    return this.engenheiroModel.find().exec();
  }

  async findOne(id: string) {
    this.validarId(id);

    const engenheiro = await this.engenheiroModel
      .findById(id)
      .exec();

    if (!engenheiro) {
      throw new NotFoundException('Engenheiro não encontrado');
    }

    return engenheiro;
  }

  async update(id: string, dto: UpdateEngenheiroDto) {
    this.validarId(id);

    try {
      const engenheiro = await this.engenheiroModel
        .findByIdAndUpdate(id, dto, {
          new: true,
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

  async remove(id: string) {
    this.validarId(id);

    const engenheiro = await this.engenheiroModel
      .findByIdAndDelete(id)
      .exec();

    if (!engenheiro) {
      throw new NotFoundException('Engenheiro não encontrado');
    }

    return {
      mensagem: 'Engenheiro excluído com sucesso',
    };
  }

  private validarId(id: string) {
    if (!isObjectIdOrHexString(id)) {
      throw new BadRequestException('ID inválido');
    }
  }

  private verificarDuplicidade(error: unknown) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 11000
    ) {
      throw new ConflictException('E-mail já cadastrado');
    }
  }
}