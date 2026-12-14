import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { EMPTY, catchError, exhaustMap, firstValueFrom, timer } from 'rxjs';
import { describeApiError } from './account-session';
import { type ConversationHistory, type ConversationMessage, type ConversationParty, Conversations, messageLimit } from './conversations';
import { DesktopNavigation } from './desktop-navigation';
import { initials } from './recruitment';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

const messageDate=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});

function mergeMessages(first:ConversationMessage[], second:ConversationMessage[]) {
  const merged=new Map(first.map(message=>[message.id,message]));
  for(const message of second)merged.set(message.id,message);
  return [...merged.values()].sort((a,b)=>a.id.localeCompare(b.id));
}

@Component({
  selector:'elo-conversation',
  imports:[RouterLink, DesktopNavigation, SiteBrand],
  templateUrl:'./conversation-page.html',
  styleUrl:'./conversation-page.css',
})
export class ConversationPage {
  private readonly route=inject(ActivatedRoute);
  private readonly store=inject(RecruitmentStore);
  private readonly conversations=inject(Conversations);
  private readonly params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  protected readonly party:ConversationParty=this.route.snapshot.data['role']==='company'?'company':'engineer';
  protected readonly jobId=computed(()=>this.params().get('job')??'');
  private readonly personKey=computed(()=>this.params().get('person')??'');
  private readonly application=computed(()=>this.conversations.application(this.jobId(),this.personKey(),this.party));
  private readonly accountId=computed(()=>this.store.accountFor(this.party)?.id);
  private readonly roomKey=computed(()=>JSON.stringify([this.accountId(),this.jobId(),this.personKey()]));
  private readonly historyState=signal<{key:string;data:ConversationHistory}|null>(null);
  private readonly denied=signal(false);
  protected readonly room=computed(()=>{
    const application=this.application();
    const job=application&&this.store.historyJob(application);
    if(!job||!application||this.denied())return undefined;
    const state=this.historyState();
    const history=state?.key===this.roomKey()?state.data:null;
    return {job,application,history,archive:this.conversations.localHistory(application)};
  });
  protected readonly otherName=computed(()=>{
    const room=this.room();
    if(!room)return '';
    return this.party==='company'?this.store.candidate(this.personKey(),this.jobId())?.name??'Candidato':room.job.company;
  });
  protected readonly backLink=computed(()=>this.party==='engineer'?['/engenheiro/candidaturas']:
    this.room()?['/empresa/vagas',this.jobId(),'triagem',this.personKey()]:['/empresa/vagas']);
  protected readonly draft=signal('');
  protected readonly error=signal('');
  protected readonly refreshError=signal('');
  protected readonly sending=signal(false);
  protected readonly loadingOlder=signal(false);
  protected readonly limit=messageLimit;
  protected readonly initials=initials;
  protected readonly date=(timestamp:number)=>messageDate.format(timestamp);
  private readonly history=viewChild<ElementRef<HTMLElement>>('history');
  private readonly newest=computed(()=>this.room()?.history?.mensagens.at(-1)?.id??this.room()?.archive.at(-1)?.id);
  private followNewest=true;
  private attempt?:{text:string;id:string};

  constructor(){
    effect(cleanup=>{
      const key=this.roomKey();
      const id=this.application()?.id;
      const accountId=this.accountId();
      this.draft.set('');
      this.error.set('');
      this.refreshError.set('');
      this.sending.set(false);
      this.loadingOlder.set(false);
      this.denied.set(false);
      this.historyState.set(null);
      this.followNewest=true;
      this.attempt=undefined;
      if(!id||!accountId)return;
      const poll=timer(0,4000).pipe(exhaustMap(()=>
        this.conversations.history(id).pipe(catchError(error=>{
          if(this.roomKey()===key){
            const denied=error instanceof HttpErrorResponse&&[401,403,404].includes(error.status);
            if(denied){this.denied.set(true);this.historyState.set(null);}
            this.refreshError.set(describeApiError(error,'Não foi possível atualizar a conversa.'));
          }
          return EMPTY;
        })),
      )).subscribe(data=>this.receive(key,data));
      cleanup(()=>poll.unsubscribe());
    });
    effect(()=>{
      const history=this.history()?.nativeElement;
      if(!this.newest()||!history||!this.followNewest)return;
      requestAnimationFrame(()=>{if(history.isConnected)history.scrollTop=history.scrollHeight;});
    });
  }

  protected scrolled(element:HTMLElement){
    this.followNewest=element.scrollHeight-element.scrollTop-element.clientHeight<80;
  }

  private receive(key:string,data:ConversationHistory){
    if(key!==this.roomKey())return;
    this.denied.set(false);
    this.refreshError.set('');
    this.historyState.update(state=>{
      const previous=state?.key===key?state.data:null;
      const oldest=data.mensagens[0]?.id;
      const recent=previous?.mensagens.at(-1)?.id;
      // If the newest page no longer overlaps, the returned cursor covers the missing interval.
      if(!previous||(oldest&&recent&&oldest>recent))return {key,data};
      const mensagens=mergeMessages(previous.mensagens,data.mensagens);
      const hasOlder=previous.mensagens.length>0&&mensagens[0]?.id===previous.mensagens[0].id;
      return {key,data:{...data,mensagens,antesDe:hasOlder?previous.antesDe:data.antesDe}};
    });
  }

  protected async showOlder(){
    const room=this.room(), key=this.roomKey(), id=room?.application.id, cursor=room?.history?.antesDe;
    if(!id||!cursor||this.loadingOlder())return;
    this.loadingOlder.set(true);
    this.error.set('');
    try {
      const older=await firstValueFrom(this.conversations.history(id,cursor));
      if(key!==this.roomKey())return;
      const element=this.history()?.nativeElement;
      const before=element?.scrollHeight??0;
      const top=element?.scrollTop??0;
      this.historyState.update(state=>{
        if(state?.key!==key||state.data.antesDe!==cursor)return state;
        return {key,data:{
          ...state.data, mensagens:mergeMessages(state.data.mensagens,older.mensagens),antesDe:older.antesDe,
        }};
      });
      if(element)requestAnimationFrame(()=>{
        if(element.isConnected)element.scrollTop=top+element.scrollHeight-before;
      });
    } catch(error) {
      if(key===this.roomKey())this.error.set(describeApiError(error,'Não foi possível carregar as mensagens anteriores.'));
    } finally {
      if(key===this.roomKey())this.loadingOlder.set(false);
    }
  }

  protected async send(event:Event){
    event.preventDefault();
    const room=this.room(), id=room?.application.id, accountId=this.accountId(), key=this.roomKey();
    const text=this.draft().trim();
    if(!id||!accountId||!text||!room?.history?.podeEnviar||this.sending())return;
    if(text.length>messageLimit){
      this.error.set('Digite uma mensagem com até 2.000 caracteres.');
      return;
    }
    if(this.attempt?.text!==text)this.attempt={text,id:crypto.randomUUID()};
    this.sending.set(true);
    this.error.set('');
    try {
      const message=await this.conversations.send(id,accountId,text,this.attempt.id);
      if(key!==this.roomKey())return;
      this.followNewest=true;
      this.historyState.update(state=>state?.key===key?{
        key,data:{...state.data,mensagens:mergeMessages(state.data.mensagens,[message])},
      }:state);
      this.draft.set('');
      this.attempt=undefined;
    } catch(error) {
      if(key===this.roomKey())this.error.set(describeApiError(error,'Não foi possível enviar a mensagem. Tente novamente.'));
    } finally {
      if(key===this.roomKey())this.sending.set(false);
    }
  }
}
