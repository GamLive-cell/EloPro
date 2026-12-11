import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsDefined,
  IsEmail,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  IsTaxId,
  IsUrl,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { OmitType } from '@nestjs/mapped-types';
import { CreateEngenheiroDto } from './create-engenheiro.dto';

const url = {
  protocols: ['http', 'https'],
  require_protocol: true,
  disallow_auth: true,
};

class RedesSociaisDto {
  @IsOptional()
  @IsUrl(url)
  linkedin?: string;

  @IsOptional()
  @IsUrl(url)
  facebook?: string;

  @IsOptional()
  @IsUrl(url)
  instagram?: string;

  @IsOptional()
  @IsUrl(url)
  github?: string;
}

export class DadosPessoaisDto {
  @IsString()
  @Matches(/^(?:\d{10,11}|\+\d{10,15})$/)
  telefone!: string;

  @Matches(/^\d{11}$/, { message: 'Informe os 11 dígitos do CPF.' })
  @IsTaxId('pt-BR', {
    message: 'CPF inválido. Confira os dígitos e tente novamente.',
  })
  cpf!: string;

  @Matches(/^(?!0000)\d{4}-\d{2}-\d{2}$/)
  @IsISO8601({ strict: true })
  nascimento!: string;

  @IsString()
  @Length(1, 120)
  nacionalidade!: string;

  @IsIn([
    'Solteiro(a)',
    'Casado(a)',
    'União estável',
    'Separado(a)',
    'Divorciado(a)',
    'Viúvo(a)',
    'Prefiro não informar',
  ])
  estadoCivil!: string;

  @IsIn(['Feminino', 'Masculino', 'Intersexo', 'Prefiro não informar'])
  sexo!: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => RedesSociaisDto)
  redesSociais?: RedesSociaisDto;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(25)
  @IsUrl(url, { each: true })
  links?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  identidadeGenero?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  orientacaoSexual?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  corRaca?: string;
}

export class IdiomaDto {
  @IsString()
  @Length(1, 120)
  nome!: string;

  @IsIn(['Nativo', 'Fluente', 'Avançado', 'Intermediário', 'Básico'])
  nivel!: string;
}

export class SalvarPerfilDto extends OmitType(CreateEngenheiroDto, [
  'email',
  'habilidades',
  'estado',
] as const) {
  @IsEmail()
  @MaxLength(254)
  emailContato!: string;

  @Matches(/^[A-Z]{2}$/)
  estado!: string;

  @IsIn([
    'Integral',
    'Meio período',
    'Turnos',
    'Escala',
    'Flexível',
    'Sem preferência',
  ])
  jornada!: string;

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Length(1, 120, { each: true })
  habilidades!: string[];

  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(30)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => IdiomaDto)
  idiomas!: IdiomaDto[];

  @IsDefined()
  @IsObject()
  @ValidateNested()
  @Type(() => DadosPessoaisDto)
  dadosPessoais!: DadosPessoaisDto;
}
