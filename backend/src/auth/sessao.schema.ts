import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { SessionRecord } from '@nestjs/authentication';
import { SchemaTypes } from 'mongoose';

@Schema({ collection: 'sessoes', versionKey: false })
export class Sessao {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ required: true, index: true })
  userId!: string;

  @Prop({ required: true })
  createdAt!: Date;

  @Prop({ required: true, expires: 0 })
  expiresAt!: Date;

  @Prop({ required: true })
  lastActiveAt!: Date;

  @Prop({ type: String })
  mfa?: SessionRecord['mfa'];

  @Prop({ type: SchemaTypes.Mixed })
  metadata?: SessionRecord['metadata'];
}

export const SessaoSchema = SchemaFactory.createForClass(Sessao);
