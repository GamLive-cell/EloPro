import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ConversationParty, Conversations, messageLimit } from './conversations';
import { DesktopNavigation } from './desktop-navigation';
import { initials } from './recruitment';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

const messageDate=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'});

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
  protected readonly room=computed(()=>this.conversations.room(this.jobId(),this.personKey(),this.party));
  protected readonly otherName=computed(()=>{
    const room=this.room();
    if(!room)return '';
    return this.party==='company'?this.store.candidate(this.personKey(),this.jobId())?.name??'Candidato':room.job.company;
  });
  protected readonly backLink=computed(()=>this.party==='engineer'?['/engenheiro/candidaturas']:
    this.room()?['/empresa/vagas',this.jobId(),'triagem',this.personKey()]:['/empresa/vagas']);
  protected readonly draft=signal('');
  protected readonly error=signal('');
  protected readonly limit=messageLimit;
  protected readonly initials=initials;
  protected readonly date=(timestamp:number)=>messageDate.format(timestamp);
  private readonly history=viewChild<ElementRef<HTMLElement>>('history');

  constructor(){
    effect(()=>{
      this.jobId();
      this.personKey();
      this.draft.set('');
      this.error.set('');
    });
    effect(()=>{
      const history=this.history()?.nativeElement;
      if(!this.room()?.messages.length||!history)return;
      requestAnimationFrame(()=>{history.scrollTop=history.scrollHeight;});
    });
  }

  protected send(event:Event){
    event.preventDefault();
    if(!this.draft().trim())return;
    const error=this.conversations.send(this.jobId(),this.personKey(),this.party,this.draft());
    this.error.set(error??'');
    if(!error)this.draft.set('');
  }
}
