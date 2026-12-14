import { IsIn, IsMongoId } from 'class-validator';

export const statusCandidatura = [
  'Enviada',
  'Em análise',
  'Selecionada para entrevista',
  'Processo encerrado',
] as const;

export type StatusCandidatura = (typeof statusCandidatura)[number];

export class EnviarCandidaturaDto {
  @IsMongoId()
  contaId!: string;
}

export class AtualizarStatusDto {
  @IsIn(statusCandidatura)
  status!: StatusCandidatura;

  @IsIn(statusCandidatura)
  statusAnterior!: StatusCandidatura;
}
