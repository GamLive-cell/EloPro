import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;
  const command = jest.fn();

  beforeEach(async () => {
    command.mockReset();
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        { provide: getConnectionToken(), useValue: { db: { command } } },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toBe('Hello World!');
    });
  });

  describe('health', () => {
    it('informa que o MongoDB está disponível quando o ping responde', async () => {
      command.mockResolvedValue({ ok: 1 });

      await expect(appController.checkHealth()).resolves.toEqual({
        status: 'ok',
        database: 'up',
      });
      expect(command).toHaveBeenCalledWith(
        { ping: 1 },
        { signal: expect.any(AbortSignal) },
      );
    });

    it('informa indisponibilidade quando o ping falha', async () => {
      command.mockRejectedValue(new Error('Conexão indisponível'));

      await expect(appController.checkHealth()).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });
  });
});
import { ServiceUnavailableException } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
