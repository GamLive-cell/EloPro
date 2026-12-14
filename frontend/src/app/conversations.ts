import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { Application, Status } from './recruitment';
import { RecruitmentStore } from './store';

export type ConversationParty = 'company' | 'engineer';
export const messageLimit = 2000;

export interface ConversationMessage {
  id: string;
  party: ConversationParty;
  text: string;
  timestamp: number;
}

export interface ConversationHistory {
  status: Status;
  disponivel: boolean;
  podeEnviar: boolean;
  mensagens: ConversationMessage[];
  antesDe: string|null;
}

interface LocalMessage extends ConversationMessage {
  jobId: string;
  candidateKey: string;
}

const prefix='elopro-message-v1:';
const selectedStatus='Selecionada para entrevista';
const url = (id:string) => '/api/candidaturas/'+encodeURIComponent(id)+'/mensagens';

function readMessage(key:string,value:string|null):LocalMessage|undefined {
  if(!value)return undefined;
  try {
    const row=JSON.parse(value) as Partial<LocalMessage>;
    if(row.id!==key.slice(prefix.length)||typeof row.jobId!=='string'||typeof row.candidateKey!=='string')return undefined;
    if((row.party!=='company'&&row.party!=='engineer')||typeof row.text!=='string'||!row.text.trim()||row.text.length>messageLimit)return undefined;
    if(typeof row.timestamp!=='number'||!Number.isFinite(row.timestamp)||!Number.isFinite(new Date(row.timestamp).valueOf()))return undefined;
    return row as LocalMessage;
  } catch {return undefined;}
}

function loadMessages():LocalMessage[] {
  const messages:LocalMessage[]=[];
  try {
    for(let index=0;index<localStorage.length;index++){
      const key=localStorage.key(index);
      if(!key?.startsWith(prefix))continue;
      const message=readMessage(key,localStorage.getItem(key));
      if(message)messages.push(message);
    }
  } catch { /* The conversation is empty when browser storage is unavailable. */ }
  return messages;
}

@Injectable({providedIn:'root'})
export class Conversations {
  private readonly store=inject(RecruitmentStore);
  private readonly http=inject(HttpClient);
  private readonly archived=loadMessages();

  localHistory(application:Application):ConversationMessage[]{
    return this.archived.filter(message=>message.jobId===application.jobId&&message.candidateKey===application.candidateKey)
      .sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
  }

  available(application:Application):boolean {
    return !!this.store.historyJob(application)&&(
      (!!application.id&&(application.status===selectedStatus||!!application.conversaIniciada)) ||
      this.localHistory(application).length>0
    );
  }

  belongsToEngineer(application:Application):boolean {
    return !!this.store.accountFor('engineer')&&this.store.applications().some(row=>
      row.jobId===application.jobId&&row.candidateKey===application.candidateKey,
    );
  }

  application(jobId:string,key:string,party:ConversationParty){
    const application=this.store.applications().find(row=>row.jobId===jobId&&row.candidateKey===key);
    if(!application)return undefined;
    const owned=party==='company'?this.store.managedJobs().some(row=>row.id===jobId):this.belongsToEngineer(application);
    return owned?application:undefined;
  }

  history(id:string, antesDe?:string) {
    const params=antesDe?{antesDe}:undefined;
    return this.http.get<ConversationHistory>(url(id),{params}).pipe(timeout(8000));
  }

  send(id:string, contaId:string, texto:string, envioId:string):Promise<ConversationMessage> {
    return firstValueFrom(this.http.post<ConversationMessage>(url(id),{contaId,texto,envioId}).pipe(timeout(8000)));
  }
}
