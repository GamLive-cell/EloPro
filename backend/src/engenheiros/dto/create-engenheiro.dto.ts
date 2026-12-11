import {
  IsString,
  IsEmail,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsInt,
  IsNumber,
  IsArray,
  IsBoolean,
  Min,
  Length,
} from 'class-validator';

export enum NivelProfissional {
  INICIANTE = 'INICIANTE',
  JUNIOR = 'JUNIOR',
  PLENO = 'PLENO',
  SENIOR = 'SENIOR',
}

export class CreateEngenheiroDto {
  @IsString()
  @IsNotEmpty()
  nome!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @IsNotEmpty()
  formacao!: string;

  @IsOptional()
  @IsString()
  crea?: string;

  @IsEnum(NivelProfissional)
  nivelProfissional!: NivelProfissional;

  @IsOptional()
  @IsInt()
  @Min(0)
  experienciaIndustrialMeses?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  certificacoes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  habilidades?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  pretensaoSalarial?: number;

  @IsString()
  @IsNotEmpty()
  cidade!: string;

  @IsString()
  @Length(2, 2)
  estado!: string;

  @IsOptional()
  @IsBoolean()
  disponibilidadeMudanca?: boolean;
}