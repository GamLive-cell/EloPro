import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { AuthenticationModule } from '@nestjs/authentication';
import { AuthorizationModule } from '@nestjs/authorization';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { EngenheirosModule } from './engenheiros/engenheiros.module';
import { EmpresasModule } from './empresas/empresas.module';
import { VagasModule } from './vagas/vagas.module';
import { CandidaturasModule } from './candidaturas/candidaturas.module';
import { AuthModule } from './auth/auth.module';
import { ContaPolicy } from './auth/conta.policy';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env.local', '.env'],
    }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri: config.getOrThrow<string>('MONGODB_URI'),
        dbName: config.get<string>('MONGODB_DB', 'elopro'),
      }),
    }),
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'backend',
    }),
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const producao = config.get('NODE_ENV') === 'production';
        const origem = config.get<string>('APP_PUBLIC_ORIGIN')?.trim();
        const url = new URL(
          origem ||
            (producao
              ? config.getOrThrow<string>('APP_PUBLIC_ORIGIN')
              : 'http://127.0.0.1:4200'),
        );
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(
          url.hostname,
        );
        if (
          (url.protocol !== 'https:' &&
            (producao || url.protocol !== 'http:' || !local)) ||
          url.username ||
          url.password ||
          url.pathname !== '/' ||
          url.search ||
          url.hash
        ) {
          throw new Error(
            'APP_PUBLIC_ORIGIN deve conter somente a origem HTTPS do front-end, ou HTTP local em desenvolvimento.',
          );
        }
        return {
          passwordReset: {
            url: new URL('/recuperar-senha/nova', url).href,
            ttl: '30m' as const,
          },
          session: {
            cookieName: producao ? '__Host-elopro-sid' : 'elopro-sid',
            cookie: { secure: producao },
            absoluteTtl: '7d',
            idleTtl: '1d',
            trustedOrigins: producao
              ? [url.origin]
              : [
                  ...new Set([
                    'http://127.0.0.1:4200',
                    'http://localhost:4200',
                    url.origin,
                  ]),
                ],
          },
        };
      },
    }),
    AuthorizationModule.forRoot({ policies: [ContaPolicy] }),
    AuthModule,
    EngenheirosModule,
    EmpresasModule,
    VagasModule,
    CandidaturasModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    },
  ],
})
export class AppModule {}
