import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';

export type EngenheiroDocument = HydratedDocument<Engenheiro>;

@Schema({ timestamps: true, collection: 'engenheiros' })
export class Engenheiro {
  @Prop({
    type: SchemaTypes.ObjectId,
    unique: true,
    sparse: true,
    immutable: true,
  })
  contaId?: Types.ObjectId;

  @Prop({ required: true, trim: true })
  nome!: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  @Prop({ required: true })
  formacao!: string;

  @Prop()
  crea?: string;

  @Prop({
    required: true,
    enum: ['INICIANTE', 'JUNIOR', 'PLENO', 'SENIOR'],
  })
  nivelProfissional!: string;

  @Prop({ default: 0, min: 0 })
  experienciaIndustrialMeses!: number;

  @Prop({ type: [String], default: [] })
  certificacoes!: string[];

  @Prop({ type: [String], default: [] })
  habilidades!: string[];

  @Prop({ min: 0 })
  pretensaoSalarial?: number;

  @Prop({ required: true })
  cidade!: string;

  @Prop({ required: true })
  estado!: string;

  @Prop({ default: false })
  disponibilidadeMudanca!: boolean;
}

export const EngenheiroSchema = SchemaFactory.createForClass(Engenheiro);
