import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { applicationMatch, dateLabel, initials, salaryRange, STATUSES } from './recruitment';
import { compareMatchSummaries, pendingMatchLabel } from './elopro-match';
import { SiteBrand } from './site-brand';
import { DesktopNavigation } from './desktop-navigation';
import { Conversations } from './conversations';
import { MobileTabSwipe } from './mobile-tab-swipe';
import { MobileNavigation } from './mobile-navigation';
import { AccountSession, describeApiError } from './account-session';
import { RecruitmentStore } from './store';

@Component({
  selector: 'elo-overview',
  imports: [RouterLink, SiteBrand, DesktopNavigation, MobileNavigation, MobileTabSwipe],
  templateUrl: './overview-page.html',
  styleUrl: './overview-page.css',
})
export class OverviewPage {
  private readonly router = inject(Router);
  private readonly session = inject(AccountSession);
  protected readonly signingOut = signal(false);
  protected readonly logoutError = signal('');
  protected readonly store = inject(RecruitmentStore);
  private readonly conversations=inject(Conversations);
  protected readonly isCompany = inject(ActivatedRoute).snapshot.data['role'] === 'company';
  protected readonly dateLabel = dateLabel;
  protected readonly initials = initials;
  protected readonly salaryRange = salaryRange;
  protected readonly profilePending = this.store.needsEngineerProfile;
  protected readonly name = computed(() => this.profilePending() ? this.store.accountFor('engineer')?.name : this.store.engineer().name);
  protected readonly greeting = computed(() => this.name()?.trim() ? 'Olá, '+this.name()?.trim().split(/\s+/)[0]+'.' : 'Olá!');
  protected readonly applications = computed(() => {
    return this.store.applications().filter(application => this.conversations.belongsToEngineer(application))
      .flatMap(application => {
        const job = this.store.historyJob(application);
        return job ? [{application,job}] : [];
      }).sort((a,b) => b.application.date.localeCompare(a.application.date));
  });
  protected readonly applicationTotals = computed(() => {
    const labels = ['Enviadas', 'Em análise', 'Entrevistas', 'Encerradas'];
    return STATUSES.map((status,index) => ({label:labels[index],value:this.applications().filter(row=>row.application.status===status).length}));
  });
  protected readonly pendingMatchLabel = pendingMatchLabel;
  protected readonly featuredJob = computed(() => {
    const matches=this.store.matchSummaries();
    return this.store.jobs().filter(job=>job.open).sort((a,b)=>
      compareMatchSummaries(matches.get(a.id),matches.get(b.id))||b.published.localeCompare(a.published),
    )[0];
  });
  protected readonly companyJobs = computed(() => this.store.managedJobs().slice()
    .sort((a,b)=>b.published.localeCompare(a.published)).map(job => ({
      job, candidates:this.store.applications().filter(application=>application.jobId===job.id),
    })));
  protected readonly companyTotals = computed(() => {
    const open = this.companyJobs().filter(row=>row.job.open);
    return [
      {label:'Vagas abertas',value:open.length},
      {label:'Candidaturas nas vagas abertas',value:open.reduce((sum,row)=>sum+row.candidates.length,0)},
      {label:'Atendem aos obrigatórios',value:open.reduce((sum,row)=>sum+row.candidates.filter(application=>{
        const person=this.store.candidate(application.candidateKey,row.job.id);
        return person && applicationMatch(row.job,person,application).pending.length===0;
      }).length,0)},
    ];
  });
  protected readonly needsReview = computed(() => this.companyJobs().filter(row=>row.job.open)
    .map(row => ({job:row.job,count:row.candidates.filter(candidate=>candidate.status==='Enviada'||candidate.status==='Em análise').length}))
    .filter(row=>row.count>0).sort((a,b)=>b.count-a.count));
  private readonly navigation = computed(() => {
    if (this.isCompany) {
      const job=this.needsReview()[0]?.job??this.companyJobs().find(row=>row.job.open)?.job;
      return [
        '/empresa','/empresa/vagas',job?`/empresa/vagas/${job.id}/triagem`:'/empresa/vagas','/empresa/perfil',
      ];
    }
    return [
      '/engenheiro','/engenheiro/oportunidades','/engenheiro/candidaturas','/engenheiro/perfil',
    ];
  });

  protected async logout() {
    if(this.signingOut())return;
    this.signingOut.set(true);
    this.logoutError.set('');
    try {
      await this.session.logout();
      this.store.clearProfile();
      await this.router.navigate(['/entrar'], {replaceUrl:true});
    } catch(error) {
      this.logoutError.set(describeApiError(error,'Não foi possível sair da conta. Tente novamente.'));
    } finally {
      this.signingOut.set(false);
    }
  }

  protected openTab(index:number){
    const next=this.navigation()[index];
    if(next)void this.router.navigateByUrl(next);
  }
}
