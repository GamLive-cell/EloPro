import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { EmailTokenPurpose } from '@nestjs/authentication';

@Schema({ collection: 'tokens_email', versionKey: false })
export class TokenEmail {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: String, required: true })
  purpose!: EmailTokenPurpose;

  @Prop({ required: true })
  userId!: string;

  @Prop({ required: true })
  email!: string;

  @Prop()
  fingerprint?: string;

  @Prop({ required: true })
  createdAt!: Date;

  @Prop({ required: true, expires: 0 })
  expiresAt!: Date;
}

export const TokenEmailSchema = SchemaFactory.createForClass(TokenEmail);
TokenEmailSchema.index({ userId: 1, purpose: 1, createdAt: -1, _id: -1 });
