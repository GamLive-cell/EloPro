import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { TipoConta } from './conta';

@Schema({ _id: false })
class VerificacaoEmail {
  @Prop({ required: true })
  id!: string;

  @Prop()
  resumo?: string;

  @Prop({ required: true })
  tentativasRestantes!: number;

  @Prop({ required: true })
  expiraEm!: Date;

  @Prop({ required: true })
  reenvioEm!: Date;
}

const VerificacaoEmailSchema = SchemaFactory.createForClass(VerificacaoEmail);

@Schema({ collection: 'contas', timestamps: true })
export class Conta {
  @Prop({ required: true, trim: true })
  nome!: string;

  @Prop({ required: true, unique: true })
  email!: string;

  @Prop({ required: true, select: false })
  senhaHash!: string;

  @Prop({ default: 0 })
  versaoSenha?: number;

  @Prop({ select: false })
  ultimoLinkSenhaEm?: Date;

  @Prop({ required: true, enum: TipoConta, type: String, immutable: true })
  tipo!: TipoConta;

  @Prop({ required: true, default: false })
  emailVerificado!: boolean;

  @Prop({ type: VerificacaoEmailSchema, select: false })
  verificacaoEmail?: VerificacaoEmail;
}

export const ContaSchema = SchemaFactory.createForClass(Conta);
