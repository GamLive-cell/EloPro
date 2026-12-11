export enum TipoConta {
  Engenheiro = 'engenheiro',
  Empresa = 'empresa',
}

export interface ContaAtual {
  id: string;
  nome: string;
  email: string;
  tipo: TipoConta;
  emailVerificado: boolean;
}

export function normalizarEmail(email: string): string {
  return email.trim().normalize('NFC').toLowerCase();
}
