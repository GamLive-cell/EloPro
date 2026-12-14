
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
export type AccountRole = 'engineer' | 'company';

interface AccountResponse {
  id: string;
  nome: string;
  email: string;
  tipo: 'engenheiro' | 'empresa';
  emailVerificado: boolean;
}

type VerificationRequest =
  | { emailVerificado: true }
  | { emailVerificado: false; validadeMinutos: number; reenvioEmSegundos: number };

export interface SessionAccount {
  id: string;
  role: AccountRole;
  email: string;
  name: string;
  emailVerified: boolean;
}

export function describeApiError(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 429) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    if (error.status === 503 && typeof error.error?.message === 'string') return error.error.message;
    if (error.status === 0 || error.status >= 500) return 'O EloPro não conseguiu acessar o servidor. Tente novamente.';
    const message = error.error?.message;
    if (typeof message === 'string') return message;
  }
  return fallback;
}

@Injectable({providedIn: 'root'})
export class AccountSession {
  private readonly http = inject(HttpClient);
  private readonly current = signal<SessionAccount | null>(null);
  readonly account = this.current.asReadonly();
  private checking?: Promise<SessionAccount | null>;

  async restore(): Promise<SessionAccount | null> {
    if (this.checking) return this.checking;
    this.checking = this.readSession();
    try {
      return await this.checking;
    } finally {
      this.checking = undefined;
    }
  }

  private async readSession(): Promise<SessionAccount | null> {
    try {
      const response = await firstValueFrom(this.http.get<AccountResponse>('/api/auth/me').pipe(timeout(8000)));
      return this.accept(response);
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
      this.current.set(null);
      return null;
    }
  }

  async register(name: string, email: string, password: string, role: AccountRole): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/cadastro', {
      nome: name, email, senha: password, tipo: role === 'company' ? 'empresa' : 'engenheiro',
    }).pipe(timeout(8000)));
  }

  async login(email: string, password: string): Promise<SessionAccount> {
    await this.checking?.catch(() => undefined);
    const response = await firstValueFrom(this.http.post<AccountResponse>('/api/auth/login', {
      email, senha: password,
    }).pipe(timeout(8000)));
    return this.accept(response);
  }

  async logout(): Promise<void> {
    await this.checking?.catch(() => undefined);
    try {
      await firstValueFrom(this.http.post('/api/auth/logout', null).pipe(timeout(8000)));
    } catch (error) {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401) throw error;
    }
    this.current.set(null);
  }

  async requestPasswordReset(email: string): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/senha/recuperar', {email}).pipe(timeout(8000)));
  }

  async resetPassword(token: string, senha: string): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/senha/redefinir', {token, senha}).pipe(timeout(12000)));
  }

  async sendVerificationCode(): Promise<VerificationRequest> {
    const id = this.current()?.id;
    const response = await firstValueFrom(this.http.post<VerificationRequest>(
      '/api/auth/email/codigo', null,
    ).pipe(timeout(12000)));
    if (response.emailVerificado) this.markEmailVerified(id);
    return response;
  }

  async confirmVerificationCode(codigo: string): Promise<void> {
    const id = this.current()?.id;
    await firstValueFrom(this.http.post('/api/auth/email/confirmar', {codigo}).pipe(timeout(12000)));
    this.markEmailVerified(id);
  }

  private markEmailVerified(id: string | undefined): void {
    this.current.update(account => account && account.id === id ? {...account, emailVerified: true} : account);
  }

  private accept(response: AccountResponse): SessionAccount {
    const account: SessionAccount = {
      id: response.id, name: response.nome, email: response.email,
      role: response.tipo === 'empresa' ? 'company' : 'engineer',
      emailVerified: response.emailVerificado,
    };
    this.current.set(account);
    return account;
  }
}
