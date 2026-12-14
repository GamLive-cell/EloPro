import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { Application } from './recruitment';
import { RecruitmentStore } from './store';

export type ConversationParty = 'company' | 'engineer';
export const messageLimit = 2000;

interface Message {
  id: string;
  jobId: string;
  candidateKey: string;
  party: ConversationParty;
  text: string;
  timestamp: number;
}

const prefix='elopro-message-v1:';
const selectedStatus='Selecionada para entrevista';

function readMessage(key:string,value:string|null):Message|undefined {
  if(!value)return undefined;
  try {
    const row=JSON.parse(value) as Partial<Message>;
    if(row.id!==key.slice(prefix.length)||typeof row.jobId!=='string'||typeof row.candidateKey!=='string')return undefined;
    if((row.party!=='company'&&row.party!=='engineer')||typeof row.text!=='string'||!row.text.trim()||row.text.length>messageLimit)return undefined;
    if(typeof row.timestamp!=='number'||!Number.isFinite(row.timestamp)||!Number.isFinite(new Date(row.timestamp).valueOf()))return undefined;
    return row as Message;
  } catch {return undefined;}
}

function loadMessages():Message[] {
  const messages:Message[]=[];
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
  private readonly messages=signal(loadMessages());

  constructor(){
    const sync=(event:StorageEvent)=>{
      if(event.storageArea!==localStorage)return;
      if(event.key===null){this.messages.set(loadMessages());return;}
      if(!event.key.startsWith(prefix))return;
      const message=readMessage(event.key,event.newValue);
      const id=event.key.slice(prefix.length);
      this.messages.update(rows=>{
        const remaining=rows.filter(row=>row.id!==id);
        return message?[...remaining,message]:remaining;
      });
    };
    window.addEventListener('storage',sync);
    inject(DestroyRef).onDestroy(()=>window.removeEventListener('storage',sync));
  }

  private thread(application:Application):Message[]{
    return this.messages().filter(message=>message.jobId===application.jobId&&message.candidateKey===application.candidateKey);
  }

  available(application:Application):boolean {
    return !!this.store.historyJob(application)&&(application.status===selectedStatus||this.thread(application).length>0);
  }

  belongsToEngineer(application:Application):boolean {
    if(this.store.needsEngineerProfile())return false;
    if(application.candidateKey===this.store.applicantKey())return true;
    // The sample recruiter and engineer dashboards use the same demo candidate.
    return application.candidateKey==='mariana'&&this.store.isDemoProfile()&&this.available(application);
  }

  room(jobId:string,key:string,party:ConversationParty){
    const application=this.store.applications().find(row=>row.jobId===jobId&&row.candidateKey===key);
    const job=application&&this.store.historyJob(application);
    if(!job||!application||party==='company'&&!this.store.managedJobs().some(row=>row.id===jobId)||!this.available(application)||party==='engineer'&&!this.belongsToEngineer(application))return undefined;
    const messages=this.thread(application).sort((a,b)=>a.timestamp-b.timestamp||a.id.localeCompare(b.id));
    const closed=application.status==='Processo encerrado';
    return {job,application,messages,closed,canSend:!closed&&(party==='company'||messages.some(message=>message.party==='company'))};
  }

  send(jobId:string,key:string,party:ConversationParty,value:string):string|undefined {
    const room=this.room(jobId,key,party);
    if(!room?.canSend)return 'O envio de mensagens está indisponível nesta conversa.';
    const text=value.trim();
    if(!text||text.length>messageLimit)return 'Digite uma mensagem com até 2.000 caracteres.';
    const message:Message={id:crypto.randomUUID(),jobId,candidateKey:key,party,text,timestamp:Date.now()};
    try {
      // One key per message avoids overwriting messages sent from another tab.
      localStorage.setItem(prefix+message.id,JSON.stringify(message));
      this.messages.update(rows=>[...rows,message]);
    } catch {return 'Não foi possível salvar a mensagem neste navegador.';}
    return undefined;
  }
}
