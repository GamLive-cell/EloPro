import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type Types } from 'mongoose';

export const limiteMensagem = 2000;
export type Remetente = 'company' | 'engineer';

@Schema({ collection: 'mensagens_candidatura', versionKey: false })
export class MensagemCandidatura {
  @Prop({ type: SchemaTypes.ObjectId, required: true, immutable: true })
  candidaturaId!: Types.ObjectId;

  @Prop({ type: String, enum: ['company', 'engineer'], required: true })
  party!: Remetente;

  @Prop({ required: true })
  envioId!: string;

  @Prop({ required: true, trim: true, maxlength: limiteMensagem })
  text!: string;

  @Prop({ required: true, default: Date.now })
  enviadaEm!: Date;
}

export const MensagemCandidaturaSchema =
  SchemaFactory.createForClass(MensagemCandidatura);
MensagemCandidaturaSchema.index({ candidaturaId: 1, _id: -1 });
MensagemCandidaturaSchema.index(
  { candidaturaId: 1, party: 1, envioId: 1 },
  { unique: true },
);
