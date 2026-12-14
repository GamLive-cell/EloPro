import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ArquivosPerfilService } from './arquivos-perfil.service';
import { EngenheirosService } from './engenheiros.service';
import { EngenheirosController } from './engenheiros.controller';
import { Engenheiro, EngenheiroSchema } from './entities/engenheiro.entity';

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
  providers: [EngenheirosService, ArquivosPerfilService],
  exports: [EngenheirosService, ArquivosPerfilService],
})
export class EngenheirosModule {}
