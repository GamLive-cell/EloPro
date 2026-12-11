import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';

@Injectable()
export class AppService {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  getHello(): string {
    return 'Hello World!';
  }

  async checkHealth() {
    try {
      const result = await this.connection.db?.command(
        { ping: 1 },
        { signal: AbortSignal.timeout(2_000) },
      );
      if (result?.ok === 1) {
        return { status: 'ok', database: 'up' };
      }
    } catch {
      // A resposta HTTP informa apenas o estado da conexão.
    }

    throw new ServiceUnavailableException({
      status: 'error',
      database: 'down',
    });
  }
}
