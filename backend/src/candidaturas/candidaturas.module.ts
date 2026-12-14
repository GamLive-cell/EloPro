import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EngenheirosModule } from '../engenheiros/engenheiros.module';
import { VagasModule } from '../vagas/vagas.module';
import { Candidatura, CandidaturaSchema } from './candidatura.schema';
import { CandidaturasController } from './candidaturas.controller';
import { CandidaturasService } from './candidaturas.service';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Candidatura.name, schema: CandidaturaSchema },
    ]),
    EngenheirosModule,
    VagasModule,
  ],
  controllers: [CandidaturasController],
  providers: [CandidaturasService],
})
export class CandidaturasModule {}
