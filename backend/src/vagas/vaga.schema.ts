import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type Types } from 'mongoose';
import { type EscreverVagaDto, modalidades, niveis } from './vaga.dto';

@Schema({ collection: 'vagas', versionKey: false })
export class Vaga implements EscreverVagaDto {
  @Prop({ type: String, required: true })
  _id!: string;

  @Prop({ type: SchemaTypes.ObjectId, required: true, immutable: true })
  contaId!: Types.ObjectId;

  @Prop({ required: true })
  title!: string;

  @Prop({ required: true })
  context!: string;

  @Prop({ required: true })
  company!: string;

  @Prop({ default: '' })
  companyDescription!: string;

  @Prop({ required: true })
  description!: string;

  @Prop({ required: true })
  duties!: string;

  @Prop({ required: true })
  education!: string;

  @Prop({ required: true })
  city!: string;

  @Prop({ required: true })
  state!: string;

  @Prop({ type: String, enum: niveis, required: true })
  level!: EscreverVagaDto['level'];

  @Prop({ required: true, min: 0 })
  min!: number;

  @Prop({ min: 0 })
  salaryMin?: number;

  @Prop({ min: 0 })
  salaryMax?: number;

  @Prop({ type: [String], default: [] })
  certifications!: string[];

  @Prop({ type: [String], default: [] })
  skills!: string[];

  @Prop({ type: String, enum: modalidades, required: true })
  mode!: EscreverVagaDto['mode'];

  @Prop({ required: true })
  publishedAt!: Date;

  @Prop({ required: true, default: true })
  open!: boolean;

  @Prop({ required: true })
  considerMove!: boolean;
}

export const VagaSchema = SchemaFactory.createForClass(Vaga);
VagaSchema.index({ open: 1, publishedAt: -1 });
VagaSchema.index({ contaId: 1, publishedAt: -1 });
