import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const modalidades = ['Presencial', 'Híbrido', 'Remoto'] as const;
export const niveis = ['Iniciante', 'Júnior', 'Pleno', 'Sênior'] as const;
const estados = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
];
const texto = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class EscreverVagaDto {
  @Transform(texto)
  @IsString()
  @Length(1, 160)
  title!: string;

  @Transform(texto)
  @IsString()
  @Length(1, 6000)
  description!: string;

  @Transform(texto)
  @IsString()
  @Length(1, 6000)
  duties!: string;

  @Transform(texto)
  @IsString()
  @Length(1, 140)
  city!: string;

  @IsIn(estados)
  state!: string;

  @IsIn(modalidades)
  mode!: (typeof modalidades)[number];

  @Transform(texto)
  @IsString()
  @Length(1, 150)
  education!: string;

  @IsIn(niveis)
  level!: (typeof niveis)[number];

  @IsInt()
  @Min(0)
  @Max(Number.MAX_SAFE_INTEGER)
  min!: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryMin?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  salaryMax?: number;

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  certifications!: string[];

  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  skills!: string[];

  @IsBoolean()
  considerMove!: boolean;
}

export class PublicarVagaDto extends EscreverVagaDto {
  @IsUUID('4')
  publicacaoId!: string;
}
