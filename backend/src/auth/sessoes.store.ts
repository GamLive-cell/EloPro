import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore,
} from '@nestjs/authentication';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { Sessao } from './sessao.schema';

function registro({ _id, ...sessao }: Sessao): SessionRecord {
  return { id: _id, ...sessao };
}

@Injectable()
export class SessoesStore implements SessionStore, OnModuleInit {
  constructor(
    @InjectModel(Sessao.name) private readonly sessoes: Model<Sessao>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  async onModuleInit(): Promise<void> {
    await this.sessoes.init();
  }

  async getSession(id: string): Promise<SessionRecord | undefined> {
    const sessao = await this.sessoes
      .findById(id)
      .read('primary')
      .lean()
      .exec();
    return sessao ? registro(sessao) : undefined;
  }

  async createSession({ id, ...sessao }: SessionRecord): Promise<void> {
    await this.sessoes.create({ _id: id, ...sessao });
  }

  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.sessoes
      .updateOne({ _id: id }, { $max: { lastActiveAt } })
      .exec();
  }

  async deleteSession(id: string): Promise<boolean> {
    const { deletedCount } = await this.sessoes.deleteOne({ _id: id }).exec();
    return deletedCount === 1;
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const sessoes = await this.sessoes
      .find({ userId })
      .read('primary')
      .lean()
      .exec();
    return sessoes.map(registro);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessoes.deleteMany({ userId }).exec();
  }
}
