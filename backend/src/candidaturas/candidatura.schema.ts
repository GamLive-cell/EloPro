import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, type Types } from 'mongoose';
import type { AnexoPerfil } from '../engenheiros/arquivos-perfil.service';
import type { IdiomaDto } from '../engenheiros/dto/salvar-perfil.dto';
import type { calcularMatch } from '../vagas/elopro-match';
import type { VagaPublica } from '../vagas/vagas.service';
import { statusCandidatura, type StatusCandidatura } from './candidatura.dto';

export interface PerfilEnviado {
  name: string;
  education: string;
  crea: string;
  level: VagaPublica['level'];
  months: number;
  certifications: string[];
  skills: string[];
  salary?: number;
  city: string;
  state: string;
  canMove: boolean;
  schedule: string;
  languages: { name: string; level: IdiomaDto['nivel'] }[];
}

@Schema({ collection: 'candidaturas', timestamps: true, versionKey: false })
export class Candidatura {
  @Prop({ type: SchemaTypes.ObjectId, required: true, immutable: true })
  candidatoId!: Types.ObjectId;

  @Prop({ type: SchemaTypes.ObjectId, required: true, immutable: true })
  empresaId!: Types.ObjectId;

  @Prop({ required: true, immutable: true })
  vagaId!: string;

  @Prop({ type: SchemaTypes.Mixed, required: true, immutable: true })
  vaga!: VagaPublica;

  @Prop({ type: SchemaTypes.Mixed, required: true, immutable: true })
  perfil!: PerfilEnviado;

  @Prop({ type: SchemaTypes.Mixed, immutable: true })
  curriculo?: AnexoPerfil;

  @Prop({ type: SchemaTypes.Mixed, required: true, immutable: true })
  match!: ReturnType<typeof calcularMatch>;

  @Prop({
    type: String,
    enum: statusCandidatura,
    default: 'Enviada',
    required: true,
  })
  status!: StatusCandidatura;

  createdAt!: Date;
  updatedAt!: Date;
}

export const CandidaturaSchema = SchemaFactory.createForClass(Candidatura);
CandidaturaSchema.index({ candidatoId: 1, vagaId: 1 }, { unique: true });
CandidaturaSchema.index({ candidatoId: 1, createdAt: -1 });
CandidaturaSchema.index({ empresaId: 1, createdAt: -1 });
