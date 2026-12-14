export interface MatchCriterion {
  key: string;
  label: string;
  ok: boolean;
}

export interface MatchRequirement extends MatchCriterion {
  expected: string;
  actual: string;
}

export interface MatchResult {
  score: number;
  attended: number;
  total: number;
  required: MatchRequirement[];
  desirable: MatchCriterion[];
  pending: MatchRequirement[];
  salary: string;
  mobility: string;
}

export interface MatchSummary {
  jobId: string;
  score: number;
  pendingCount: number;
}

export type MatchResponse<T> = ({status: 'calculado'} & T) | {status: 'perfil-incompleto'};
export type MatchState<T> = MatchResponse<T> | {status: 'indisponivel'};
export type MatchCatalog = {vagas: MatchSummary[]};
export type MatchDetail = {resultado: MatchResult};

export function pendingMatchLabel(count: number): string {
  if (!count) return 'Obrigatórios atendidos';
  return count === 1 ? '1 obrigatório pendente' : count + ' obrigatórios pendentes';
}

export function compareMatchSummaries(a?: MatchSummary, b?: MatchSummary): number {
  return (b?.score??-1)-(a?.score??-1) || (a?.pendingCount??0)-(b?.pendingCount??0);
}
