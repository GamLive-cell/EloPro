import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { timer, map } from 'rxjs';
import { accountPathname, accountReturn } from './account-access';
import { AccountSession, describeApiError } from './account-session';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

@Component({
  selector: 'elo-email-verification',
  imports: [RouterLink, SiteBrand],
  templateUrl: './email-verification-page.html',
  styleUrl: './email-verification-page.css',
})
export class EmailVerificationPage {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly injector = inject(Injector);
  private readonly store = inject(RecruitmentStore);
  private readonly session = inject(AccountSession);
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  private readonly now = toSignal(timer(0, 1000).pipe(map(() => Date.now())), {initialValue: Date.now()});
  private readonly resendAt = signal(0);
  protected readonly resendSeconds = computed(() => Math.max(0, Math.ceil((this.resendAt()-this.now())/1000)));
  protected readonly account = computed(() => this.store.accountFor('engineer'));
  protected readonly showCode = signal(false);
  protected readonly validity = signal<number | null>(null);
  protected readonly answer = signal('');
  protected readonly sending = signal(false);
  protected readonly confirming = signal(false);
  protected readonly error = signal('');
  private readonly destination = computed(() => accountReturn('engineer', this.query().get('continuar')));
  protected readonly returnUrl = computed(() => this.router.parseUrl(this.destination()));
  protected readonly backUrl = computed(() => {
    const path = accountPathname(this.destination());
    if (path.endsWith('/candidatura')) return this.router.parseUrl(path.slice(0, -'/candidatura'.length));
    return this.returnUrl();
  });

  protected async sendCode(): Promise<void> {
    if (this.sending() || this.confirming() || this.resendSeconds()) return;
    this.sending.set(true);
    this.error.set('');
    try {
      const result = await this.session.sendVerificationCode();
      if (result.emailVerificado) return;
      this.resendAt.set(Date.now() + result.reenvioEmSegundos * 1000);
      this.validity.set(result.validadeMinutos);
      this.answer.set('');
      this.showCodeInput();
    } catch (error) {
      this.error.set(describeApiError(error, 'Não foi possível enviar o código. Tente novamente.'));
    } finally {
      this.sending.set(false);
    }
  }

  protected showCodeInput(): void {
    this.showCode.set(true);
    afterNextRender(() => this.codeInput()?.nativeElement.focus(), {injector: this.injector});
  }

  protected enterCode(input: HTMLInputElement): void {
    const value = input.value.replace(/\D/g, '').slice(0, 6);
    input.value = value;
    this.answer.set(value);
    this.error.set('');
  }

  protected async verify(event: Event): Promise<void> {
    event.preventDefault();
    if (this.sending() || this.confirming()) return;
    if (this.answer().length !== 6) {
      this.error.set('Digite os seis números do código.');
      return;
    }

    this.confirming.set(true);
    this.error.set('');
    try {
      await this.session.confirmVerificationCode(this.answer());
      await this.router.navigateByUrl(this.returnUrl(), {replaceUrl: true});
    } catch (error) {
      this.error.set(describeApiError(error, 'Não foi possível confirmar o código. Tente novamente.'));
    } finally {
      this.confirming.set(false);
    }
  }
}
