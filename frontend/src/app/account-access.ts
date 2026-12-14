import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AccountSession, type AccountRole, type SessionAccount } from './account-session';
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
      const id=route.paramMap.get('job');
      const path=accountPathname(state.url);
      if(role==='company'){
        const [,loadedApplications]=await Promise.all([
          store.loadCompanyJobs(account),
          store.loadApplications(account),
        ]);
        const job=store.managedJobs().find(row=>row.id===id);
        if(id&&(!job||!job.open&&/(editar|encerrar)/.test(state.url))){
          return router.createUrlTree(['/empresa/vagas'], {queryParams:{feedback:'vaga-indisponivel'}});
        }
        const person=route.paramMap.get('person');
        if(person&&!store.applications().some(row=>row.jobId===id&&row.candidateKey===person)){
          return router.createUrlTree(['/empresa/vagas',id,'triagem'], {
            queryParams:{feedback:loadedApplications?'candidatura-indisponivel':'falha-candidaturas'},
          });
        }
      }else{
        const [disponivel]=await Promise.all([
          store.loadJobs(completeProfile?id??undefined:undefined),
          completeProfile&&id?store.loadMatch(account,id):
            path===accountHome('engineer')?store.loadMatch(account):undefined,
          completeProfile||path===accountHome('engineer')||path.startsWith('/engenheiro/candidaturas')
            ?store.loadApplications(account):undefined,
        ]);
        if(completeProfile&&(!disponivel||!id||!store.job(id)?.open)){
          return router.createUrlTree(['/engenheiro/oportunidades'], {queryParams:{feedback:'vaga-indisponivel'}});
        }
      }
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

export const browseOpportunities: CanActivateFn = async route => {
  const router=inject(Router);
  const session = inject(AccountSession);
  const store = inject(RecruitmentStore);
  let engineer:SessionAccount|null=null;
  try {
    const account = await session.restore();
    if (account?.role === 'engineer') {
      engineer=account;
      await store.loadProfile(account);
    }
  } catch { /* The catalog does not require a session. */ }
  const id=route.paramMap.get('job')??undefined;
  const [loaded]=await Promise.all([
    store.loadJobs(id),
    engineer?store.loadMatch(engineer,id):undefined,
    engineer&&id?store.loadApplications(engineer):undefined,
  ]);
  if(id&&!loaded)return router.createUrlTree(['/engenheiro/oportunidades'], {queryParams:{feedback:'vaga-indisponivel'}});
  return true;
};
