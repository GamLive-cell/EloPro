import { Component, computed, inject, input, output } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Conversations } from './conversations';
import { Application, Candidate, Job, applicationMatch, dateLabel, initials, money, salaryRange } from './recruitment';
import { pendingMatchLabel, type MatchSummary } from './elopro-match';
import { Table } from './scene.model';

export interface CandidateRow { person: Candidate; application: Application; score?: number }
export interface JobRow { job: Job; applications?: number; comparison?: MatchSummary }
export interface ApplicationRow { job: Job; application: Application }
export interface TableAction {
  action: 'view-opportunity' | 'view-job' | 'edit-job' | 'screen-job' | 'view-candidate' | 'page';
  id?: string;
  page?: number;
}

@Component({
  selector: 'elo-results',
  imports: [NgTemplateOutlet, RouterLink],
  templateUrl: './results.html',
  styleUrl: './results.css',
})
export class Results {
  protected readonly conversations=inject(Conversations);
  readonly type=input.required<Table['type']>();
  readonly jobs=input<JobRow[]>([]);
  readonly applications=input<ApplicationRow[]>([]);
  readonly people=input<CandidateRow[]>([]);
  readonly vacancy=input<Job>();
  readonly page=input(1);
  readonly totalPages=input(1);
  readonly activate=output<TableAction>();
  protected readonly dateLabel=dateLabel;
  protected readonly initials=initials;
  protected readonly money=money;
  protected readonly salaryRange=salaryRange;
  protected readonly applicationMatch=applicationMatch;
  protected readonly pendingMatchLabel=pendingMatchLabel;
  protected readonly empty=computed(()=>{
    const type=this.type();
    return type==='candidates'?!this.people().length:type==='applications'?!this.applications().length:!this.jobs().length;
  });
  protected readonly statuses:Record<string,string>={'Enviada':'blue','Em análise':'blue','Selecionada para entrevista':'mint','Processo encerrado':'plain'};
}
