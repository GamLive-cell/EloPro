import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type Types } from 'mongoose';

@Schema({ timestamps: true, collection: 'empresas' })
export class Empresa {
  @Prop({
    type: SchemaTypes.ObjectId,
    required: true,
    unique: true,
    immutable: true,
  })
  contaId!: Types.ObjectId;

  @Prop({ required: true, trim: true })
  razaoSocial!: string;

  @Prop({ required: true, trim: true })
  nomeFantasia!: string;

  @Prop({ required: true })
  cnpj!: string;

  @Prop({ required: true, lowercase: true, trim: true })
  emailContato!: string;

  @Prop({ required: true, trim: true })
  cidade!: string;

  @Prop({ required: true })
  estado!: string;

  @Prop({ required: true, trim: true })
  segmento!: string;

  @Prop({ required: true, trim: true })
  descricao!: string;
}

export const EmpresaSchema = SchemaFactory.createForClass(Empresa);
