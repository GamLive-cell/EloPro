import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EmpresasModule } from '../empresas/empresas.module';
import { EngenheirosModule } from '../engenheiros/engenheiros.module';
import { Vaga, VagaSchema } from './vaga.schema';
import { VagasController } from './vagas.controller';
import { VagasService } from './vagas.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Vaga.name, schema: VagaSchema }]),
    EmpresasModule,
    EngenheirosModule,
  ],
  controllers: [VagasController],
  providers: [VagasService],
  exports: [VagasService],
})
export class VagasModule {}
