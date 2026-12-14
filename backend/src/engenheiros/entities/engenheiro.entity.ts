import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { type HydratedDocument, SchemaTypes, type Types } from 'mongoose';

import type { DadosPessoaisDto, IdiomaDto } from '../dto/salvar-perfil.dto';
import type { AnexoPerfil } from '../arquivos-perfil.service';

export type EngenheiroDocument = HydratedDocument<Engenheiro>;

@Schema({ _id: false })
class ReferenciaAnexo {
  @Prop({ type: SchemaTypes.ObjectId, required: true })
  id!: AnexoPerfil['id'];

  @Prop({ required: true })
  nome!: string;

  @Prop({ required: true })
  tamanho!: number;

  @Prop({ required: true })
  tipo!: string;
}

const AnexoPerfilSchema = SchemaFactory.createForClass(ReferenciaAnexo);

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

  @Prop({ lowercase: true, trim: true })
  emailContato?: string;

  @Prop()
  jornada?: string;

  @Prop({
    type: [{ _id: false, nome: String, nivel: String }],
    default: undefined,
  })
  idiomas?: IdiomaDto[];

  @Prop({ type: SchemaTypes.Mixed })
  dadosPessoais?: DadosPessoaisDto;

  @Prop({ type: AnexoPerfilSchema })
  foto?: AnexoPerfil | null;

  @Prop({ type: AnexoPerfilSchema })
  curriculo?: AnexoPerfil | null;
}

export const EngenheiroSchema = SchemaFactory.createForClass(Engenheiro);
