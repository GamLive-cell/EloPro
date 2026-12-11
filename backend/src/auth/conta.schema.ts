import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { TipoConta } from './conta';

@Schema({ collection: 'contas', timestamps: true })
export class Conta {
  @Prop({ required: true, trim: true })
  nome!: string;

  @Prop({ required: true, unique: true })
  email!: string;

  @Prop({ required: true, select: false })
  senhaHash!: string;

  @Prop({ required: true, enum: TipoConta, type: String, immutable: true })
  tipo!: TipoConta;

  @Prop({ required: true, default: false })
  emailVerificado!: boolean;
}

export const ContaSchema = SchemaFactory.createForClass(Conta);
