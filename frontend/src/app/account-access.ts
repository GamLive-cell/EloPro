import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { AccountRole } from './account-email';
import { AccountSession } from './account-session';
import { RecruitmentStore } from './store';

export const accountHome = (role: AccountRole) => role === 'engineer' ? '/engenheiro' : '/empresa';
export const verificationPath = '/engenheiro/verificar-email';
export const accountPathname = (url: string) => url.split(/[?#]/, 1)[0].replace(/\/+$/, '');

export function isAccountPath(role: AccountRole, url: string): boolean {
  const path = accountPathname(url);
  const home = accountHome(role);
  return path === home || path.startsWith(`${home}/`);
}

export function accountReturn(role: AccountRole, requested: string | null): string {
  if (requested && isAccountPath(role, requested) && accountPathname(requested) !== verificationPath) {
    return requested;
  }
  return accountHome(role);
}

export function signedInAccount(role: AccountRole, completeProfile = false): CanActivateFn {
  return async (route, state) => {
    const router = inject(Router);
    const session = inject(AccountSession);
    const store = inject(RecruitmentStore);
    const continuar = accountPathname(state.url) === verificationPath
      ? accountReturn(role, route.queryParamMap.get('continuar'))
      : state.url;
    try {
      const account = await session.restore();
      if (!account) return router.createUrlTree(['/entrar'], {queryParams: {continuar}});
      if (account.role !== role) return router.parseUrl(accountHome(account.role));
      await store.loadProfile(account);
      if (completeProfile && store.needsEngineerProfile()) {
        return router.createUrlTree(['/engenheiro/perfil'], {
          queryParams: {vaga: route.paramMap.get('job'), feedback: 'complete-perfil'},
        });
      }
      return true;
    } catch {
      return router.createUrlTree(['/entrar'], {queryParams: {continuar, feedback: 'servidor'}});
    }
  };
}

export const browseOpportunities: CanActivateFn = async () => {
  const session = inject(AccountSession);
  const store = inject(RecruitmentStore);
  try {
    const account = await session.restore();
    if (account?.role === 'engineer') await store.loadProfile(account);
  } catch { /* Public vacancies are available during an API outage. */ }
  return true;
};
