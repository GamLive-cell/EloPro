import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AccountSession, describeApiError } from './account-session';
import { SiteBrand } from './site-brand';

@Component({
  selector: 'elo-password-recovery',
  imports: [RouterLink, SiteBrand],
  templateUrl: './password-recovery-page.html',
  styleUrls: ['./email-verification-page.css', './password-recovery-page.css'],
})
export class PasswordRecoveryPage {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly account = inject(AccountSession);
  private readonly token = new URLSearchParams(this.route.snapshot.fragment ?? '').get('token') ?? '';
  protected readonly step = this.route.snapshot.data['step'] as 'request' | 'sent' | 'reset' | 'done';
  protected readonly validLink = /^[A-Za-z0-9_-]{43}$/.test(this.token);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected async solicitar(event: Event, email: HTMLInputElement) {
    event.preventDefault();
    if (this.busy()) return;
    if (!email.value.trim() || !email.validity.valid) {
      this.error.set('Informe o e-mail que você usa para entrar.');
      email.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.account.requestPasswordReset(email.value.trim());
      await this.router.navigate(['/recuperar-senha/confirmacao']);
    } catch (error) {
      this.error.set(describeApiError(error, 'Não foi possível solicitar o link. Tente novamente.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async redefinir(event: Event, senha: HTMLInputElement, confirmacao: HTMLInputElement) {
    event.preventDefault();
    if (!this.validLink || this.busy()) return;
    if (senha.value.length < 8 || senha.value.length > 128) {
      this.error.set('Use entre 8 e 128 caracteres.');
      senha.focus();
      return;
    }
    if (senha.value !== confirmacao.value) {
      this.error.set('As senhas precisam ser iguais.');
      confirmacao.focus();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    try {
      await this.account.resetPassword(this.token, senha.value);
      await this.router.navigate(['/recuperar-senha/concluida'], { replaceUrl: true });
    } catch (error) {
      this.error.set(describeApiError(error, 'Não foi possível redefinir a senha. Tente novamente.'));
    } finally {
      this.busy.set(false);
    }
  }
}
