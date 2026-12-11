import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { EngenheirosService } from './engenheiros.service';
import { EngenheirosController } from './engenheiros.controller';
import {
  Engenheiro,
  EngenheiroSchema,
} from './entities/engenheiro.entity';

@Module({
  imports: [
    MongooseModule.forFeature([
      {
        name: Engenheiro.name,
        schema: EngenheiroSchema,
      },
    ]),
  ],
  controllers: [EngenheirosController],
  providers: [EngenheirosService],
})
export class EngenheirosModule {}