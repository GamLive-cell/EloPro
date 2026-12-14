import { Transform } from 'class-transformer';
import { IsMongoId, IsString, IsUUID, Length } from 'class-validator';
import { limiteMensagem } from './mensagem-candidatura.schema';

export class EnviarMensagemDto {
  @IsMongoId()
  contaId!: string;

  @IsUUID('4')
  envioId!: string;

  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(1, limiteMensagem)
  texto!: string;
}
