import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { OpeningAnimation } from './brand-opening';
import { landingFaq } from './help-topics';
import { clean, salaryRange } from './recruitment';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

const specialties = [
  {name: 'Manutenção e utilidades', terms: ['manutencao', 'utilidades']},
  {name: 'Automação e painéis', terms: ['automacao', 'paineis', 'comandos', 'instrumentacao']},
  {name: 'Sistemas de energia', terms: ['energia', 'potencia']},
];

@Component({
  selector: 'elo-landing',
  imports: [RouterLink, SiteBrand],
  templateUrl: './landing-page.html',
  styleUrl: './landing-page.css',
})
export class LandingPage {
  protected readonly store = inject(RecruitmentStore);
  private readonly results = viewChild<ElementRef<HTMLElement>>('results');
  private readonly filters = signal({term:'', state:'', area:''});
  protected readonly specialties = specialties;
  protected readonly faq = landingFaq;
  protected readonly term = signal('');
  protected readonly state = signal('');
  protected readonly activeArea = computed(() => this.filters().area);
  protected readonly hasFilters = computed(() => Object.values(this.filters()).some(Boolean));
  protected readonly salaryRange = salaryRange;
  protected readonly openJobs = computed(() => this.store.jobs().filter(job => job.open)
    .sort((a,b) => b.published.localeCompare(a.published)));
  protected readonly states = computed(() => [...new Set(this.openJobs().map(job => job.state))].sort());
  protected readonly jobs = computed(() => {
    const {term,state,area} = this.filters();
    const words = clean(term).split(/\s+/).filter(Boolean);
    const specialty = specialties.find(item => item.name === area);
    return this.openJobs().filter(job => {
      const search = clean([job.title,job.company,job.context,job.city,job.state,...job.skills].join(' '));
      const areaText = clean(job.context+' '+job.title);
      return (!state || job.state === state) && words.every(word => search.includes(word)) &&
        (!specialty || specialty.terms.some(word => areaText.includes(word)));
    });
  });

  constructor() {
    inject(OpeningAnimation).play(true);
    void this.store.loadJobs();
  }

  protected search(event: Event) {
    event.preventDefault();
    this.filters.set({term:this.term().trim(),state:this.state(),area:''});
    this.goToResults();
  }

  protected browseArea(area: string) {
    this.term.set('');
    this.state.set('');
    this.filters.set({term:'',state:'',area});
    this.goToResults();
  }

  private goToResults() {
    const heading = this.results()?.nativeElement;
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'start'});
  }
}
