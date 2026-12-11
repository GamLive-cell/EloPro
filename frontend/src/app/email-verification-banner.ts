import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { accountReturn, verificationPath } from './account-access';
import { EmailVerification } from './account-email';
import { RecruitmentStore } from './store';

@Component({
  selector: 'elo-email-banner',
  imports: [RouterLink],
  template: `
    @if (pending()) {
      <aside class="verification-banner" aria-label="Verificação de e-mail pendente">
        <div class="banner-inner">
          <span class="banner-icon" aria-hidden="true">✉</span>
          <div>
            <strong>Verifique seu e-mail</strong>
            <p>Confirme seu endereço para enviar candidaturas.</p>
          </div>
          <a [routerLink]="path" [queryParams]="{ continuar: continueTo() }">Verificar e-mail</a>
        </div>
      </aside>
    }
  `,
  styles: `
    :host { display: block; position: sticky; top: 0; z-index: 4; }
    .verification-banner { background: #fff5e3; color: #5d3b12; border-bottom: 1px solid #eed4a5; }
    .banner-inner { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 8px 13px; width: min(1320px, 100%); margin: auto; padding: 9px clamp(14px, 3vw, 34px); }
    .banner-icon { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 8px; background: #f7e3bc; font-size: 18px; }
    strong { display: block; font-size: 14px; }
    p { margin: 2px 0 0; font-size: 13px; line-height: 1.4; }
    a { display: inline-flex; align-items: center; min-height: 40px; padding: 0 11px; border: 1px solid #bb9250; border-radius: 7px; color: #583408; background: #fffaf1; font-size: 13px; font-weight: 700; text-decoration: none; }
    a:hover { background: #f7e3bc; }
    @media (max-width: 560px) {
      .banner-inner { grid-template-columns: auto minmax(0, 1fr); padding-block: 10px; }
      a { grid-column: 2; justify-self: start; }
    }
  `,
})
export class EmailVerificationBanner {
  private readonly router = inject(Router);
  private readonly store = inject(RecruitmentStore);
  private readonly verification = inject(EmailVerification);
  private readonly url = toSignal(this.router.events.pipe(
    filter(event => event instanceof NavigationEnd), map(event => event.urlAfterRedirects),
  ), { initialValue: this.router.url });
  protected readonly path = verificationPath;
  protected readonly continueTo = computed(() => accountReturn('engineer', this.url()));
  protected readonly pending = computed(() => {
    const account = this.store.accountFor('engineer');
    return !!account && !this.verification.isVerified(account);
  });
}
