import { Injectable } from '@nestjs/common';
import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import type { ContaAtual } from './conta';
import { ContasService } from './contas.service';

@Injectable()
export class SessaoProvider extends SessionCookieProvider<ContaAtual> {
  constructor(
    private readonly contas: ContasService,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  validate(sessao: SessionRecord) {
    return this.contas.buscarDaSessao(
      sessao.userId,
      sessao.metadata?.versaoSenha,
    );
  }
}
