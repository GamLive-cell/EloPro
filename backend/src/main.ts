import { existsSync } from 'node:fs';
import { extname, join } from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';
import { AppModule, ObserveInstrument } from './app.module';

export async function bootstrap(webRoot?: string) {
  const index = webRoot ? join(webRoot, 'index.html') : undefined;
  if (index && !existsSync(index)) {
    throw new Error('O build do Angular não contém index.html.');
  }

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    instrument: ObserveInstrument,
  });
  if (webRoot && index) {
    app.setGlobalPrefix('api');
    app.set('trust proxy', process.env.TRUST_PROXY?.trim() || 'loopback');
    app.useStaticAssets(webRoot, { index: false });
    app.use((request: Request, response: Response, next: NextFunction) => {
      const leitura = request.method === 'GET' || request.method === 'HEAD';
      if (
        !leitura ||
        /^\/api(?:\/|$)/i.test(request.path) ||
        extname(request.path) ||
        !request.accepts('html')
      ) {
        next();
        return;
      }
      response.setHeader('Cache-Control', 'no-cache');
      response.sendFile(index);
    });
  }
  app.enableShutdownHooks();
  await app.listen(process.env.PORT ?? 3000);
}

if (require.main === module) void bootstrap();
