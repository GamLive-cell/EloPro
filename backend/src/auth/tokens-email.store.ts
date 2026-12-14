import { Injectable, type OnModuleInit } from '@nestjs/common';
import {
  AuthenticationStorage,
  type EmailTokenPurpose,
  type EmailTokenRecord,
  type EmailTokenStore,
} from '@nestjs/authentication';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { TokenEmail } from './token-email.schema';

@Injectable()
export class TokensEmailStore implements EmailTokenStore, OnModuleInit {
  constructor(
    @InjectModel(TokenEmail.name) private readonly tokens: Model<TokenEmail>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ emailTokens: this });
  }

  async onModuleInit() {
    await this.tokens.init();
  }

  async saveEmailToken({ id, ...record }: EmailTokenRecord) {
    await this.tokens.create({ _id: id, ...record });
    const recentes = { userId: record.userId, purpose: record.purpose };
    await this.tokens
      .deleteMany({ ...recentes, expiresAt: { $lte: new Date() } })
      .exec();
    const excedentes = await this.tokens
      .find(recentes)
      .sort({ createdAt: -1, _id: -1 })
      .skip(5)
      .select('_id')
      .lean()
      .exec();
    if (excedentes.length) {
      await this.tokens
        .deleteMany({ _id: { $in: excedentes.map((token) => token._id) } })
        .exec();
    }
  }

  async consumeEmailToken(
    id: string,
    purpose: EmailTokenPurpose,
  ): Promise<EmailTokenRecord | undefined> {
    const token = await this.tokens
      .findOneAndDelete({ _id: id, purpose })
      .lean()
      .exec();
    if (!token) return undefined;
    const { _id, ...record } = token;
    return { id: _id, ...record };
  }

  async deleteUserEmailTokens(userId: string, purpose: EmailTokenPurpose) {
    await this.tokens.deleteMany({ userId, purpose }).exec();
  }
}
