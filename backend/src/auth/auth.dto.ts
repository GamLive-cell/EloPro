import { Transform } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';
import { normalizarEmail, TipoConta } from './conta';

class EmailDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? normalizarEmail(value) : value,
  )
  @IsEmail()
  @MaxLength(254)
  email!: string;
}

export class CadastroDto extends EmailDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, 120)
  nome!: string;

  @IsString()
  @Length(8, 128)
  senha!: string;

  @IsEnum(TipoConta)
  tipo!: TipoConta;
}

export class LoginDto extends EmailDto {
  @IsString()
  @Length(1, 128)
  senha!: string;
}

export class ConfirmarEmailDto {
  @IsString()
  @Matches(/^\d{6}$/)
  codigo!: string;
}

export class RecuperarSenhaDto extends EmailDto {}

export class RedefinirSenhaDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{43}$/)
  token!: string;

  @IsString()
  @Length(8, 128)
  senha!: string;
}
