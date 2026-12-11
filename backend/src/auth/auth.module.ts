import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ThrottlerModule } from '@nestjs/throttler';
import { AuthController } from './auth.controller';
import { Conta, ContaSchema } from './conta.schema';
import { EmailVerificacaoMailer } from './email-verificacao.mailer';
import { EmailVerificacaoService } from './email-verificacao.service';
import { ContasService } from './contas.service';
import { SessaoProvider } from './sessao.provider';
import { Sessao, SessaoSchema } from './sessao.schema';
import { SessoesStore } from './sessoes.store';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Conta.name, schema: ContaSchema },
      { name: Sessao.name, schema: SessaoSchema },
    ]),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 10 }]),
  ],
  controllers: [AuthController],
  providers: [
    ContasService,
    SessaoProvider,
    SessoesStore,
    EmailVerificacaoMailer,
    EmailVerificacaoService,
  ],
})
export class AuthModule {}
