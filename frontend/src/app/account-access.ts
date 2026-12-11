import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import type { AccountRole } from './account-email';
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

export function signedInAccount(role: AccountRole): CanActivateFn {
  return (_route, state) => {
    const router = inject(Router);
    const account = inject(RecruitmentStore).accountFor(role);
    return !!account || router.createUrlTree(['/entrar'], { queryParams: { continuar: state.url } });
  };
}

export const verificationAccount: CanActivateFn = route => {
  const router = inject(Router);
  const account = inject(RecruitmentStore).accountFor('engineer');
  return !!account || router.createUrlTree(['/entrar'], {
    queryParams: { continuar: accountReturn('engineer', route.queryParamMap.get('continuar')) },
  });
};

export const applicationProfile: CanActivateFn = route => {
  const store = inject(RecruitmentStore);
  if (!store.needsEngineerProfile()) return true;
  return inject(Router).createUrlTree(['/engenheiro/perfil'], {
    queryParams: { vaga: route.paramMap.get('job'), feedback: 'complete-perfil' },
  });
};
