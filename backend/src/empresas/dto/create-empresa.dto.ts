import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export class CreateEmpresaDto {
  @IsString()
  @Length(1, 200)
  razaoSocial!: string;

  @IsString()
  @Length(1, 200)
  nomeFantasia!: string;

  @Matches(/^\d{14}$/)
  cnpj!: string;

  @IsEmail()
  @MaxLength(254)
  emailContato!: string;

  @IsString()
  @Length(1, 150)
  cidade!: string;

  @Matches(/^[A-Z]{2}$/)
  estado!: string;

  @IsString()
  @Length(1, 150)
  segmento!: string;

  @IsString()
  @Length(1, 5000)
  descricao!: string;
}
