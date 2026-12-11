import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { accountPathname, accountReturn } from './account-access';
import { EmailVerification } from './account-email';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

const codeDuration = 10 * 60_000;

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
  private readonly verification = inject(EmailVerification);
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  private readonly query = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected readonly account = computed(() => this.store.accountFor('engineer'));
  protected readonly isVerified = computed(() => this.verification.isVerified(this.account()));
  protected readonly challenge = signal<{ code: string; expires: number; email: string } | null>(null);
  protected readonly answer = signal('');
  protected readonly error = signal('');
  private readonly destination = computed(() => accountReturn('engineer', this.query().get('continuar')));
  protected readonly returnUrl = computed(() => this.router.parseUrl(this.destination()));
  protected readonly backUrl = computed(() => {
    const path = accountPathname(this.destination());
    if (path.endsWith('/candidatura')) return this.router.parseUrl(path.slice(0, -'/candidatura'.length));
    return this.returnUrl();
  });

  protected sendCode(): void {
    const account = this.account();
    if (!account) return;
    const random = crypto.getRandomValues(new Uint32Array(1))[0];
    let code = String(100_000 + random % 900_000);
    if (code === this.challenge()?.code) code = code === '999999' ? '100000' : String(Number(code) + 1);
    this.challenge.set({ code, email: account.email, expires: Date.now() + codeDuration });
    this.answer.set('');
    this.error.set('');
    afterNextRender(() => {
      const input = this.codeInput()?.nativeElement;
      if (input) {
        input.value = this.answer();
        input.focus();
      }
    }, { injector: this.injector });
  }

  protected enterCode(input: HTMLInputElement): void {
    const value = input.value.replace(/\D/g, '').slice(0, 6);
    input.value = value;
    this.answer.set(value);
    this.error.set('');
  }

  protected verify(event: Event): void {
    event.preventDefault();
    const challenge = this.challenge();
    const account = this.account();
    if (!challenge || !account || account.email !== challenge.email || Date.now() >= challenge.expires) {
      this.error.set('Gere um novo código para verificar este e-mail.');
      return;
    }
    if (this.answer().length !== 6) {
      this.error.set('Digite os seis números do código.');
      return;
    }
    if (challenge.code !== this.answer()) {
      this.error.set('Código incorreto. Confira os números e tente novamente.');
      return;
    }
    this.verification.confirm(account);
    void this.router.navigateByUrl(this.returnUrl(), { replaceUrl: true });
  }
}
