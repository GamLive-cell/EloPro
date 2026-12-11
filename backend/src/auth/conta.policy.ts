import { Policy } from '@nestjs/authorization';
import { type ContaAtual, TipoConta } from './conta';

@Policy()
export class ContaPolicy {
  autenticada(conta: ContaAtual | null): boolean {
    return Boolean(conta);
  }

  engenheiro(conta: ContaAtual | null): boolean {
    return conta?.tipo === TipoConta.Engenheiro;
  }

  empresa(conta: ContaAtual | null): boolean {
    return conta?.tipo === TipoConta.Empresa;
  }
}
