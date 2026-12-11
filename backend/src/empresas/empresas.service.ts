import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateEmpresaDto } from './dto/create-empresa.dto';
import { Empresa } from './entities/empresa.entity';

@Injectable()
export class EmpresasService implements OnModuleInit {
  constructor(
    @InjectModel(Empresa.name) private readonly empresas: Model<Empresa>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.empresas.init();
  }

  findAll(contaId: string) {
    return this.empresas.find({ contaId }).exec();
  }

  findProfile(contaId: string) {
    return this.empresas.findOne({ contaId }).exec();
  }

  saveProfile(id: string, dto: CreateEmpresaDto) {
    const contaId = new Types.ObjectId(id);
    return this.empresas
      .findOneAndUpdate(
        { contaId },
        { $set: dto },
        {
          upsert: true,
          returnDocument: 'after',
          runValidators: true,
        },
      )
      .exec();
  }
}
