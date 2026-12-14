import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, HostListener, inject, signal, untracked } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, of, startWith, switchMap } from 'rxjs';
import { Results, ApplicationRow, CandidateRow, JobRow, TableAction } from './results';
import {
  applicationMatch, CERTS, Company, ENGINEERING_DEGREES, Engineer,
  JOB_MODES, LEVELS, Level, Mode, SKILLS, STATES, STATUSES, Status, clean, dateLabel, initials, money, salaryRange,
} from './recruitment';
import { compareMatchSummaries, pendingMatchLabel } from './elopro-match';
import { Field, Ink, Item, Scene, SceneAction, Tags } from './scene.model';
import { RecruitmentStore } from './store';
import { ProfilePhoto } from './profile-photo';
import { SiteBrand } from './site-brand';
import { DesktopNavigation } from './desktop-navigation';
import { Conversations } from './conversations';
import { MobileTabSwipe, TabStep } from './mobile-tab-swipe';
import { MobileNavigation } from './mobile-navigation';
import { Municipality, MunicipalityInput } from './municipality-input';
import { ProfileTags } from './profile-tags';
import { ResumePicker, type ResumeSelection } from './resume-picker';
import { ResumeReview } from './resume-review';
import { canAnalyzeResume, resumeFields, type ResumeProfilePatch } from './resume-analysis';
import {
  additionalProfileFields, behavioralSkills, cpfError, describeLanguage, formatCpf, formatPhone, languageLevels, LanguageLevel, languageSuggestions,
  normalizePhone, optionalPersonalFields, optionalProfileLabels, parseSocialLink, parseSocialLinks, personalFields, ProfileLanguage,
  profileChoices, restoreSocialProfiles, socialFields, SocialNetwork, socialNetwork, socialProfileLabels, todayForInput, validBirthDate,
} from './profile-details';
import { downloadResume, downloadResumeBlob, ResumeAttachment, resumeSize } from './resume-files';
import { AccountSession, describeApiError } from './account-session';
import { accountReturn, verificationPath } from './account-access';
import { OpeningAnimation } from './brand-opening';
import { EmailVerificationBanner } from './email-verification-banner';

type Answer = string | boolean | string[];
const UF = /^[A-Z]{2}$/;
const digits=(value:string)=>value.replace(/[^\d]/g,'');
const salaryLabel='Pretensão salarial mensal';
const feedbackMessages:Record<string,string>={
  'perfil-salvo':'Perfil profissional salvo.',
  publicada:'Vaga publicada.',
  editada:'Vaga atualizada.',
  encerrada:'Vaga encerrada.',
  enviada:'Candidatura enviada.',
  'ja-enviada':'Você já enviou uma candidatura para esta vaga.',
  status:'Status da candidatura atualizado.',
};
const inputMasks: Partial<Record<string,(value:string)=>string>>={
  'Telefone para contato':formatPhone,
  CPF:formatCpf,
  [salaryLabel]:formatSalaryInput,
};

function formatSalaryInput(value:string):string{
  const amount=value.replace(/^\s*(?:R\$?|\$)\s*/i,'').replace(/[.\s]/g,'');
  if(!amount)return '';
  if(!/^\d*(?:,\d{0,2})?$/.test(amount))return value;

  const [integer,cents]=amount.split(',');
  const whole=(integer||'0').replace(/^0+(?=\d)/,'').replace(/\B(?=(\d{3})+(?!\d))/g,'.');
  return 'R$ '+whole+(cents===undefined?'':','+cents);
}
function numberInput(value:string):number|undefined{
  if(!value.trim())return undefined;
  const normalized=value.replace(/^\s*R\$\s*/,'').replace(/\s/g,'');
  if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d{1,2})?$/.test(normalized))return NaN;
  return Number(normalized.replaceAll('.','').replace(',','.'));
}
const apiFormat=(value:string)=>value.match(/\(([A-Z]{2})\)$/)?.[1]??value;
const emailFormat=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const immutableModalKeys=new Set(['e-apply','e-match','c-close','c-interview','c-status']);
const requiredProfileFields=['Nome completo','E-mail',...personalFields.map(([label])=>label),'Formação acadêmica','Nível profissional','Tipo de jornada','Experiência industrial em meses','Cidade','Estado'];
const topTextFormat=(str:string,length:number)=>str.length>length?str.slice(0,length-1).trimEnd()+'…':str;
const wordwrap=(value:string,length:number)=>{
  const lines:string[]=[];
  for(const paragraph of value.split('\n')){
    let row='';
    for(const word of paragraph.split(/\s+/)){
      if(row&&(row+' '+word).length>length){lines.push(row);row=word;}
      else row+=row?' '+word:word;
    }
    if(row)lines.push(row);
  }
  return lines;
};

@Component({
  selector:'elo-scene',
  imports:[NgTemplateOutlet, DesktopNavigation, MobileNavigation, MobileTabSwipe, MunicipalityInput, ProfilePhoto, ProfileTags, Results, ResumePicker, ResumeReview, RouterLink, SiteBrand, EmailVerificationBanner],
  templateUrl:'./scene-page.html',
  styleUrl:'./scene-page.css',
})
export class ScenePage {
  private readonly route=inject(ActivatedRoute);
  private readonly router=inject(Router);
  private readonly http=inject(HttpClient);
  private readonly session=inject(AccountSession);
  protected readonly store=inject(RecruitmentStore);
  private readonly opening=inject(OpeningAnimation);
  private readonly conversations=inject(Conversations);
  private readonly routeData=toSignal(this.route.data,{initialValue:this.route.snapshot.data});
  private readonly params=toSignal(this.route.paramMap,{initialValue:this.route.snapshot.paramMap});
  private readonly query=toSignal(this.route.queryParamMap,{initialValue:this.route.snapshot.queryParamMap});
  protected readonly page=computed(()=>String(this.routeData()['key']??'landing'));
  protected readonly jobId=computed(()=>this.params().get('job')??this.store.managedJobs().find(job=>job.open)?.id??'');
  protected readonly personKey=computed(()=>this.params().get('person')??'mariana');
  protected readonly job=computed(()=>this.store.job(this.jobId()));
  protected readonly dateLabel=dateLabel;
  protected readonly salaryRange=salaryRange;
  protected freshEdit(){this.store.draft.set(null);this.navigate('c-edit');}
  protected readonly person=computed(()=>this.store.candidate(this.personKey(),this.jobId()));
  protected readonly selectedApplication=computed(()=>this.job()?.managed?this.store.applications().find(a=>a.jobId===this.jobId()&&a.candidateKey===this.personKey()):undefined);
  protected readonly recruiterConversation=computed(()=>{
    const application=this.selectedApplication();
    return this.page()==='c-person'&&application&&this.conversations.available(application)?application:undefined;
  });
  protected readonly notice=computed(()=>this.query().get('feedback')??'');
  protected readonly vacancyError=computed(()=>
    this.page()==='e-opps'?this.store.publicJobsError():this.page()==='c-jobs'?this.store.ownedJobsError():'');
  protected readonly applicationsError=computed(()=>['e-apps','c-jobs','c-view','c-screen','c-person'].includes(this.page())
    ?this.store.applicationsError():'');
  protected readonly isModal=computed(()=>immutableModalKeys.has(this.page()));
  protected readonly viewport=signal(window.innerWidth);
  protected readonly compact=computed(()=>this.viewport()<1024);
  protected readonly mobileSignup=computed(()=>this.compact()&&this.page().startsWith('signup'));
  protected readonly zoom=computed(()=>Math.min(1,this.viewport()/1920));
  protected readonly loginArtWidth=792;
  protected readonly answers=signal<Record<string,Answer>>({});
  protected readonly errs=signal<Record<string,string>>({});
  protected readonly error=signal('');
  protected readonly pageError=computed(()=>this.error()||this.vacancyError()||this.applicationsError()||
    (this.notice()==='vaga-indisponivel'?'Esta vaga está indisponível.':
      this.notice()==='candidatura-indisponivel'?'Esta candidatura está indisponível.':
      this.notice()==='falha-candidaturas'?'Não foi possível abrir a candidatura.':''));
  protected readonly feedbackMessage=computed(()=>this.notice()==='enviada'&&!this.compact()
    ?'':feedbackMessages[this.notice()]??'');
  protected readonly busy=signal(false);
  protected readonly passwordShown=signal(false);
  protected readonly creaHelp=signal(false);
  protected readonly profilePhoto=signal<string|undefined>(undefined);
  protected readonly readingPhoto=signal(false);
  protected readonly resumeDraft=signal<ResumeAttachment|File|undefined>(undefined);
  protected readonly resumeForAnalysis=signal<ResumeAttachment|File|undefined>(undefined);
  protected readonly canAnalyzeResume=canAnalyzeResume;
  protected readonly resumeCurrent=computed<ResumeProfilePatch>(()=>Object.fromEntries(resumeFields.map(label=>[label,this.fieldValue(label)])));
  protected readonly resumeSize=resumeSize;
  protected readonly resumeDownloading=signal(false);
  protected readonly activeFilters=signal<Record<string,string>>({});
  protected readonly compactFilters=signal(false);
  protected readonly currentPage=signal(1);
  protected readonly tagsOpen=signal<string|null>(null);
  protected readonly formCounter=computed(()=>this.scene()?.role?1:0);

  private readonly picture=computed(()=>{
    const key=this.page(), jobId=this.jobId(), personKey=this.personKey(), job=this.job(), notice=this.notice();
    const isSample=['utilities','auto','power'].includes(jobId);
    const candidate=['mariana','rafael','bruno','elisa'].includes(personKey)?personKey:'mariana';
    switch(key){
      case 'e-detail':return this.sent(jobId)?'e-applied':isSample?'e-detail-'+jobId:'e-detail-utilities';
      case 'e-match':return 'e-match';
      case 'e-apply':return 'e-apply';
      case 'e-apps':return notice==='enviada'?'e-apps-sent':'e-apps';
      case 'c-profile':return notice==='salvo'?'c-profile-saved':'c-profile';
      case 'c-jobs':return notice==='publicada'?'c-jobs-new':notice==='encerrada'?'c-jobs-closed':'c-jobs';
      case 'c-view':return ['controls','night'].includes(jobId)?'c-view-'+jobId:notice==='editada'?'c-view-edited':'c-view-utilities';
      case 'c-screen':return job&&!this.store.applications().some(a=>a.jobId===job.id)?'c-screen-empty':'c-screen';
      case 'c-person':return this.selectedApplication()?.status==='Selecionada para entrevista'
        ?'c-interview-done-'+candidate:notice==='status'?'c-status-done-'+candidate:'c-person-'+candidate;
      case 'c-interview':return 'c-interview-'+candidate;
      case 'c-status':return 'c-status-'+candidate;
      default:return key;
    }
  });
  protected readonly scene=toSignal(toObservable(this.picture).pipe(
    switchMap(key=>this.http.get<Scene>('design/'+key+'.json').pipe(startWith(null),catchError(()=>of(undefined)))),
  ),{initialValue:null});

  protected readonly modalItems=computed(()=>this.scene()?.dialog??[]);
  protected readonly title=computed(()=>{
    if(this.page()==='e-detail'||this.page()==='c-view')return this.job()?.title??'Oportunidade';
    if(this.page()==='c-person')return this.person()?.name??'Perfil do candidato';
    return this.scene()?.title??'EloPro';
  });
  protected readonly tableType=computed(()=>this.scene()?.surface.find(x=>x.kind==='table')?.type);
  protected readonly formFields=computed(()=>(this.scene()?.surface??[]).filter(i=>i.kind==='field'||i.kind==='tags'||i.kind==='check'));
  private readonly engineerFields=computed(()=>new Map([...this.formFields(),...additionalProfileFields].map(field=>[field.label,field] as const)));
  protected readonly identificationLabels=['Nome completo','E-mail',...personalFields.map(([label])=>label)];
  protected readonly qualificationLabels=['Formação acadêmica','Nível profissional','Tipo de jornada','Experiência industrial em meses','Registro CREA'];
  protected readonly locationLabels=['Cidade','Estado','Pretensão salarial mensal','Posso me mudar de cidade ou estado'];
  protected readonly optionalProfileLabels=optionalProfileLabels;
  protected readonly socialProfileLabels=socialProfileLabels;
  protected readonly skillSuggestions=[...SKILLS,...behavioralSkills];
  protected readonly languageSuggestions=languageSuggestions;
  protected readonly languageLevels=languageLevels;
  protected readonly languageDraft=signal<{name:string;level:LanguageLevel|''}[]>([]);
  protected readonly languageNames=computed(()=>this.languageDraft().map(item=>item.name));
  protected readonly describeLanguage=describeLanguage;
  protected readonly latestBirthDate=todayForInput();
  protected readonly footerActions=computed(()=>(this.scene()?.surface??[]).filter((i):i is SceneAction=>
    i.kind==='button'&&!i.navigation&&!i.roleOption&&i.label!=='Abrir triagem de manutenção'));
  protected readonly roleActions=computed(()=>(this.scene()?.surface??[]).filter((i):i is SceneAction=>i.kind==='button'&&Boolean(i.roleOption)));
  protected readonly navActions=computed(()=>(this.scene()?.surface??[]).filter((i):i is SceneAction=>i.kind==='button'&&Boolean(i.navigation)));
  protected readonly activeNav=computed(()=>{
    const page=this.page();
    if (['e-detail','e-match','e-apply'].includes(page)) return 'e-opps';
    if (['c-person','c-status','c-interview'].includes(page)) return 'c-screen';
    if (['c-publish','c-publish-req','c-edit','c-edit-req','c-view','c-close'].includes(page)) return 'c-jobs';
    return page;
  });

  protected swipeTab(step:TabStep){
    const current=this.activeMobileTab();
    if(current>=0)this.openMobileTab(current+step);
  }
  protected readonly activeMobileTab=computed(()=>this.navActions().findIndex(action=>action.target===this.activeNav()));
  protected openMobileTab(index:number){
    const next=this.navActions()[index];
    if(next)void this.act(next);
  }
  protected readonly bodyCopy=computed(()=>(this.scene()?.compactCopy??[]).filter(t=>t.str!==this.title()&&t.size>=16).slice(0,18)
    .map(text=>this.page()==='c-jobs'?{...text,str:this.inkText({kind:'text',...text})}:text));
  protected readonly isPrimary=(ink:Ink)=>ink.fill==='#1D4ED8';
  protected get dialogTitle(){return this.scene()?.name.replace(/^[\d\w]+ · /,'')??'Confirmação';}
  protected readonly signedEngineer=computed(()=>Boolean(this.store.accountFor('engineer')));
  protected readonly matchDetail=computed(()=>this.store.matchFor(this.jobId()));
  protected readonly pendingMatchLabel=pendingMatchLabel;
  protected readonly matchOrder=computed(()=>this.store.matches()?.status==='calculado'?'Maior compatibilidade':'Mais recentes');
  protected readonly catalogMatchNote=computed(()=>{
    if(!this.signedEngineer())return 'Entre como engenheiro para ver sua compatibilidade.';
    const state=this.store.matches()?.status;
    if(state==='perfil-incompleto')return 'Preencha seu perfil profissional para ver o EloPro Match.';
    if(state==='indisponivel')return 'O EloPro Match está indisponível no momento. Você pode continuar navegando pelas vagas.';
    return 'Confira o percentual técnico e os requisitos de cada vaga.';
  });
  protected readonly matchData=computed(()=>{
    const j=this.job();
    if(!j)return null;
    if(this.page().startsWith('c-')){
      const candidate=this.person();
      return candidate?applicationMatch(j,candidate,this.selectedApplication()):null;
    }
    const state=this.matchDetail();
    return state?.status==='calculado'?state.resultado:null;
  });
  protected readonly managedRows=computed<JobRow[]>(()=>{
    const f=this.activeFilters();
    const term=clean(f['Buscar vaga']??'');
    return this.store.managedJobs().filter(j=>!term||clean(j.title+' '+j.context+' '+j.city).includes(term))
      .filter(j=>!f['Situação']||f['Situação']==='Todas'||f['Situação']===(j.open?'Aberta':'Encerrada'))
      .map(job=>({job,applications:this.store.applications().filter(a=>a.jobId===job.id).length}));
  });
  protected readonly opportunityResults=computed<JobRow[]>(()=>{
    const f=this.activeFilters();
    const matches=this.store.matchSummaries();
    const term=clean(f['Buscar vaga ou empresa']??'');
    const range=f['Faixa salarial']??'';
    return this.store.jobs().filter(j=>{
      if(!j.open)return false;
      if(term&&!clean([j.title,j.company,j.context,j.city].join(' ')).includes(term))return false;
      if(STATES.includes(f['Estado'])&&j.state!==f['Estado'])return false;
      if(LEVELS.includes(f['Nível profissional'] as Level)&&j.level!==f['Nível profissional'])return false;
      if(JOB_MODES.includes(f['Modalidade'] as Mode)&&j.mode!==f['Modalidade'])return false;
      if(CERTS.includes(f['Certificações'])&&!j.certifications.includes(f['Certificações']))return false;
      if(f['Exp. industrial']==='Até 12 meses'&&j.min>12)return false;
      if(f['Exp. industrial']==='13 a 24 meses'&&(j.min<13||j.min>24))return false;
      if(f['Exp. industrial']==='Mais de 24 meses'&&j.min<=24)return false;
      if(range==='Até R$ 7.000'&&(j.salaryMin===undefined||j.salaryMin>7000))return false;
      if(range==='A partir de R$ 7.000'&&(j.salaryMax===undefined||j.salaryMax<7000))return false;
      if(range==='A combinar'&&(j.salaryMin!==undefined||j.salaryMax!==undefined))return false;
      return true;
    }).map(job=>({job,comparison:matches.get(job.id)})).sort((a,b)=>
      compareMatchSummaries(a.comparison,b.comparison)||b.job.published.localeCompare(a.job.published));
  });
  protected readonly allCandidates=computed<CandidateRow[]>(()=>{
    const job=this.job(),f=this.activeFilters();
    if(!job?.managed)return [];
    const term=clean(f['Pesquisar profissional']??'');
    const list:CandidateRow[]=[];
    for(const a of this.store.applications().filter(row=>row.jobId===job.id)){
      const person=this.store.candidate(a.candidateKey,job.id);
      if(!person||(term&&!clean(person.name+' '+person.education).includes(term)))continue;
      if(CERTS.includes(f['Certificação'])&&!person.certifications.includes(f['Certificação']))continue;
      const evidence=applicationMatch(job,person,a);
      const pending=evidence.pending.length;
      if(f['Requisitos obrigatórios']==='Atendidos'&&pending)continue;
      if(f['Requisitos obrigatórios']==='Com pendências'&&!pending)continue;
      list.push({person,application:a,score:evidence.score});
    }
    if(f['Ordenar por']==='Nome')return list.sort((a,b)=>a.person.name.localeCompare(b.person.name,'pt-BR'));
    if(f['Ordenar por']==='Maior experiência')return list.sort((a,b)=>b.person.months-a.person.months);
    return list.sort((a,b)=>(b.score??-1)-(a.score??-1));
  });
  protected readonly applicationRows=computed<ApplicationRow[]>(()=>this.store.applications().flatMap(application=>{
    const job=this.store.historyJob(application);
    return job&&this.conversations.belongsToEngineer(application)?[{job,application}]:[];
  }));
  protected readonly candidateConversations=computed(()=>this.applicationRows().filter(row=>this.conversations.available(row.application)));
  protected readonly tablePages=computed(()=>{
    if(this.tableType()==='opportunities')return Math.max(1,Math.ceil(this.opportunityResults().length/3));
    if(this.tableType()==='candidates')return Math.max(1,Math.ceil(this.allCandidates().length/4));
    if(this.tableType()==='jobs')return Math.max(1,Math.ceil(this.managedRows().length/3));
    if(this.tableType()==='applications')return Math.max(1,Math.ceil(this.applicationRows().length/4));
    return 1;
  });
  protected readonly tableJobs=computed(()=>{
    const rows=this.tableType()==='jobs'?this.managedRows():this.opportunityResults();
    return rows.slice((this.currentPage()-1)*3,this.currentPage()*3);
  });
  protected readonly tableCandidates=computed(()=>this.allCandidates().slice((this.currentPage()-1)*4,this.currentPage()*4));
  protected readonly tableApplications=computed(()=>this.applicationRows().slice((this.currentPage()-1)*4,this.currentPage()*4));

  constructor(){
    effect(()=>{
      const s=this.scene(),key=this.page();
      if(!s)return;
      untracked(()=>{
        this.restoreForm(s,key);
        this.error.set('');this.errs.set({});this.passwordShown.set(false);this.creaHelp.set(false);
        this.activeFilters.set({});this.compactFilters.set(false);this.currentPage.set(1);this.tagsOpen.set(null);
        document.title=this.title()+' | EloPro';
        if(this.isModal())requestAnimationFrame(()=>this.focusDialog());
      });
    });
  }

  @HostListener('window:resize')
  resize(){this.viewport.set(window.innerWidth);}

  @HostListener('document:keydown',['$event'])
  keyboard(event:KeyboardEvent){
    if(!this.isModal())return;
    if(event.key==='Escape'){
      event.preventDefault();
      if(this.page()==='e-match'){this.closeMatch();return;}
      const back=this.modalItems().find((i):i is SceneAction=>i.kind==='button'&&['Voltar','Rever vaga','Rever perfil','Cancelar','Manter aberta','Entendi'].includes(i.label));
      this.navigate(back?.target??(this.page().startsWith('e-')?'e-detail':'c-person'));
    }else if(event.key==='Tab'){
      const dialog=document.querySelector<HTMLElement>('.active-dialog');
      const controls=[...dialog?.querySelectorAll<HTMLElement>('button:not(:disabled),select,input,textarea,a[href]')??[]].filter(x=>x.getClientRects().length);
      if(!controls.length)return;
      if(event.shiftKey&&document.activeElement===controls[0]){
        event.preventDefault();controls.at(-1)?.focus();
      }else if(!event.shiftKey&&document.activeElement===controls.at(-1)){
        event.preventDefault();controls[0].focus();
      }
    }
  }
  private focusDialog(){
    document.querySelector<HTMLElement>('.active-dialog [autofocus], .active-dialog button, .active-dialog select')?.focus();
  }
  protected closeMatch(){this.navigate('e-detail');}

  private restoreForm(scene:Scene,key:string){
    const next:Record<string,Answer>={};
    for(const item of [...scene.surface,...scene.dialog]){
      if(item.kind==='field')next[item.label]=item.placeholder?'':item.value;
      if(item.kind==='tags')next[item.label]=[...item.value];
      if(item.kind==='check')next[item.label]=true;
    }
    if(key==='e-profile'){
      const p=this.store.engineer();
      const account=this.store.accountFor('engineer');
      const newAccount=!this.store.savedEngineer();
      this.profilePhoto.set(newAccount?undefined:p.photo??undefined);
      this.resumeDraft.set(newAccount?undefined:p.resume??undefined);
      this.resumeForAnalysis.set(undefined);
      this.languageDraft.set(newAccount?[]:(p.languages??[]).map(item=>typeof item==='string'?{name:item,level:''}:item));
      Object.assign(next,{
        'Nome completo':newAccount?account?.name??'':p.name,'E-mail':newAccount?account?.email??'':p.email,
        'Formação acadêmica':newAccount?'':p.education,'Registro CREA':newAccount?'':p.crea,'Nível profissional':newAccount?'':p.level,
        'Experiência industrial em meses':newAccount?'':String(p.months),'Certificações':newAccount?[]:[...p.certifications],
        'Habilidades técnicas':newAccount?[]:[...p.skills],
        'Tipo de jornada':newAccount?'':p.schedule??'',
        [salaryLabel]:newAccount||p.salary===undefined?'':formatSalaryInput(p.salary.toLocaleString('pt-BR',{maximumFractionDigits:2})),
        'Cidade':newAccount?'':p.city,'Estado':newAccount?'':p.state,'Posso me mudar de cidade ou estado':!newAccount&&p.canMove,
      });
      for(const [label,key] of [...personalFields,...optionalPersonalFields]){
        const value=newAccount?'':p.personal?.[key]??'';
        next[label]=key==='cpf'?formatCpf(value):key==='phone'?formatPhone(value):value;
      }
      const social=restoreSocialProfiles(newAccount?undefined:p.personal);
      for(const [label,network] of socialFields)next[label]=social.profiles[network]??'';
      next['Outros links']=social.otherLinks.join('\n');
    }
    if(key==='c-profile'){
      const p=this.store.company();
      Object.assign(next,{'Razão social':p.legalName,'Nome fantasia':p.brand,CNPJ:p.cnpj,
        'E-mail corporativo':p.email||this.store.accountFor('company')?.email||'',Cidade:p.city,
        Estado:p.state==='SC'?'Santa Catarina (SC)':p.state,'Segmento industrial':p.sector,'Descrição da empresa':p.description});
    }
    if(key.startsWith('c-publish')||key.startsWith('c-edit')){
      const draft=this.store.draft();
      const target=key.startsWith('c-edit')?this.jobId():'nova';
      const prior=key.startsWith('c-edit')?this.job():undefined;
      const base={...prior,...(draft?.target===target?draft.data:{})};
      if(key.endsWith('-req')){
        next['Formação exigida']=base.education??'Engenharia Elétrica';
        next['Nível profissional']=base.level??'Júnior';
        next['Experiência industrial mínima em meses']=String(base.min??0);
        next['Certificações obrigatórias']=base.certifications??[];
        next['Habilidades técnicas desejáveis']=base.skills??[];
        next['Disponibilidade de mudança']=base.considerMove===false?'Sem preferência':'Considerar para trabalho presencial';
      }else{
        next['Título da vaga']=base.title??'';
        next['Descrição']=base.description??'';
        next['Responsabilidades']=base.duties??'';
        next['Cidade']=base.city??this.store.company().city;
        next['Estado']=base.state??this.store.company().state;
        next['Modalidade de trabalho']=base.mode??'Presencial';
        next['Salário mínimo']=base.salaryMin!==undefined?base.salaryMin.toLocaleString('pt-BR',{maximumFractionDigits:2}):'';
        next['Salário máximo']=base.salaryMax!==undefined?base.salaryMax.toLocaleString('pt-BR',{maximumFractionDigits:2}):'';
      }
    }
    if(key==='c-status')next['Novo status']=this.selectedApplication()?.status??'';
    this.answers.set(next);
  }

  protected fieldValue(label:string):string{const v=this.answers()[label];return typeof v==='string'?v:'';}
  protected boolValue(label:string):boolean{return this.answers()[label]===true;}
  protected tagValue(label:string):string[]{const v=this.answers()[label];return Array.isArray(v)?v:[];}
  protected fieldChange(label:string,value:Answer){
    this.answers.update(a=>({...a,[label]:value}));
    if(this.errs()[label])this.errs.update(e=>({...e,[label]:''}));
    this.error.set('');
  }
  protected attachResume(selection:ResumeSelection){
    this.resumeDraft.set(selection.file);
    this.resumeForAnalysis.set(selection.analyze?selection.file:undefined);
  }
  protected clearResume(){
    this.resumeDraft.set(undefined);
    this.resumeForAnalysis.set(undefined);
  }
  protected applyResumeSuggestions(patch:ResumeProfilePatch){
    for(const label of resumeFields){
      const value=patch[label];
      if(value!==undefined)this.fieldChange(label,label==='Telefone para contato'?formatPhone(value):value);
    }
  }
  protected inputChange(label:string, input:HTMLInputElement, event:Event){
    const format=inputMasks[label];
    if(format){
      let value=input.value;
      let cursor=input.selectionStart??value.length;
      let formatted=format(value);
      if((event as InputEvent).inputType==='deleteContentBackward'&&formatted===this.fieldValue(label)&&value!==formatted){
        const precedingDigit=value.slice(0,cursor).search(/\d\D*$/);
        if(precedingDigit>=0){
          value=value.slice(0,precedingDigit)+value.slice(precedingDigit+1);
          cursor=precedingDigit;
          formatted=format(value);
        }
      }
      if(formatted!==input.value){
        const significant=label===salaryLabel?/[\d,]/g:/[\d+]/g;
        const prefixLength=Array.from(value.slice(0,cursor).matchAll(significant)).length;
        const positions=Array.from(formatted.matchAll(significant));
        const previous=positions[prefixLength-1]?.index;
        const newCursor=cursor===value.length||prefixLength>positions.length?formatted.length:(previous??-1)+1;
        input.value=formatted;
        input.setSelectionRange(newCursor,newCursor);
      }
    }
    this.fieldChange(label,input.value);
    if(label==='CPF'&&digits(input.value).length===11)this.checkCpf();
  }

  protected checkCpf(){
    const cpf=this.fieldValue('CPF');
    if(cpf)this.errs.update(errors=>({...errors,CPF:cpfError(cpf)}));
  }
  protected pickCity(city:Municipality){
    this.fieldChange('Cidade',city.name);
    this.fieldChange('Estado',city.state);
  }
  protected readonly selectedState=computed(()=>apiFormat(this.fieldValue('Estado')));
  protected profileFields(labels:readonly string[]){
    const fields=this.engineerFields();
    return labels.flatMap(label=>{const field=fields.get(label);return field?[field]:[];});
  }
  protected updateTags(field:Tags,value:string,remove=false){
    const current=this.tagValue(field.label);
    this.fieldChange(field.label,remove?current.filter(t=>t!==value):[...new Set([...current,value])]);
    this.tagsOpen.set(null);
  }
  protected tagOptions(field:Tags){return (field.options==='certs'?CERTS:SKILLS).filter(x=>!this.tagValue(field.label).includes(x));}
  protected toggleTags(label:string){this.tagsOpen.update(current=>current===label?null:label);}
  protected profileRequired(label:string){return this.page()==='e-profile'&&requiredProfileFields.includes(label);}
  protected profileOptionalSelect(label:string){return this.page()==='e-profile'&&optionalPersonalFields.some(([field])=>field===label);}
  protected updateLanguageNames(names:string[]){
    this.languageDraft.update(entries=>names.map(name=>entries.find(item=>item.name===name)??{name,level:''}));
    this.clearLanguageError();
  }
  protected setLanguageLevel(name:string,value:string){
    const level=languageLevels.find(option=>option===value)??'';
    this.languageDraft.update(entries=>entries.map(item=>item.name===name?{name,level}:item));
    this.clearLanguageError();
  }
  protected removeLanguage(name:string){this.updateLanguageNames(this.languageNames().filter(item=>item!==name));}
  private clearLanguageError(){
    if(this.errs()['Idiomas']&&this.languageDraft().length&&this.languageDraft().every(item=>item.level)){
      this.errs.update(errors=>({...errors,Idiomas:''}));
    }
  }
  protected downloadCandidateResume(){
    const application=this.selectedApplication();
    return this.downloadAttachment(application?.applicant?.resume,application?.id);
  }
  protected downloadProfileResume(){
    const resume=this.resumeDraft();
    if(resume&&!(resume instanceof File))return this.downloadAttachment(resume);
  }
  private async downloadAttachment(resume:ResumeAttachment|null|undefined,applicationId?:string){
    if(!resume||this.resumeDownloading())return;
    this.resumeDownloading.set(true);
    this.error.set('');
    try {
      if(applicationId)downloadResumeBlob(await this.store.readSubmittedResume(applicationId),resume.name);
      else await downloadResume(resume);
    }
    catch {this.error.set('Não foi possível baixar o currículo. Tente novamente.');}
    finally {this.resumeDownloading.set(false);}
  }
  protected options(field:Field):string[]{
    const label=field.label,current=this.fieldValue(label)||field.value;
    const choices:Record<string,readonly string[]>={
      'Estado':this.page()==='e-opps'?['Todos',...STATES]:STATES,
      'Nível profissional':this.page()==='e-opps'?['Todos',...LEVELS]:LEVELS,
      'Formação acadêmica':ENGINEERING_DEGREES,
      'Formação exigida':ENGINEERING_DEGREES,
      'Exp. industrial':['Qualquer','Até 12 meses','13 a 24 meses','Mais de 24 meses'],
      'Certificações':['Todas',...CERTS], 'Certificação':['Todas',...CERTS],
      'Faixa salarial':['Todas','Até R$ 7.000','A partir de R$ 7.000','A combinar'],
      'Modalidade':['Todas',...JOB_MODES],'Modalidade de trabalho':JOB_MODES,
      'Situação':['Todas','Aberta','Encerrada'],
      'Segmento industrial':['Alimentos e bebidas','Energia','Metalmecânico','Mineração','Automação industrial','Outro'],
      'Requisitos obrigatórios':['Todos','Atendidos','Com pendências'],
      'Ordenar por':['Maior compatibilidade','Maior experiência','Nome'],
      'Novo status':STATUSES,
      'Disponibilidade de mudança':['Considerar para trabalho presencial','Sem preferência'],
    };
    const available=profileChoices[label]??choices[label]??[];
    return available.includes(current)?[...available]:[current,...available].filter(Boolean);
  }
  protected inputMode(label:string):'numeric'|'decimal'|'text'{
    return label==='CNPJ'||label==='CPF'||label.includes('meses')?'numeric':label.includes('salarial')||label.includes('Salário')?'decimal':'text';
  }
  protected submitFromField(event:Event){
    if(this.page()==='login'||this.mobileSignup()||(event.target as HTMLElement).tagName==='TEXTAREA')return;
    if(this.page()==='e-profile'){
      event.preventDefault();
      if(!this.busy())void this.persistEngineer();
      return;
    }
    const button=this.footerActions().find(a=>/^(Entrar|Criar minha conta|Enviar link|Salvar e ver|Salvar perfil|Aplicar filtros|Filtrar|Buscar vagas|Publicar oportunidade|Continuar)$/.test(a.label));
    if(button){event.preventDefault();void this.act(button);}
  }

  private require(labels:string[],extra:Record<string,string>={}):boolean{
    const errors={...extra};
    for(const label of labels)if(!this.fieldValue(label).trim()&&!errors[label])errors[label]='Preencha este campo.';
    this.errs.set(errors);
    if(!Object.keys(errors).length)return true;
    this.error.set('Revise os campos indicados.');
    requestAnimationFrame(()=>{
      const invalid=document.querySelector<HTMLElement>('[aria-invalid="true"]');
      invalid?.closest('details')?.setAttribute('open','');
      invalid?.focus();
    });
    return false;
  }
  private verifyEmail(label:string):Record<string,string>{
    return emailFormat.test(this.fieldValue(label).trim())?{}:{[label]:'Informe um e-mail válido, como nome@exemplo.com.'};
  }
  private captureFilters(){
    const entries=Object.entries(this.answers()).filter((x):x is [string,string]=>typeof x[1]==='string');
    this.activeFilters.set(Object.fromEntries(entries));this.currentPage.set(1);
  }
  private clearFilters(){
    const s=this.scene();
    if(s)this.restoreForm(s,this.page());
    this.activeFilters.set({});this.currentPage.set(1);
  }
  protected sent(id:string){
    return !!this.store.accountFor('engineer')&&this.store.applications().some(a=>a.jobId===id&&a.id);
  }

  protected async persistEngineer(){
    if(this.busy()||this.readingPhoto())return;
    const v=(l:string)=>this.fieldValue(l).trim();
    const months=Number(v('Experiência industrial em meses'));
    const salary=numberInput(v(salaryLabel));
    const phone=normalizePhone(v('Telefone para contato'));
    const cpf=digits(v('CPF'));
    const birthDate=v('Data de nascimento');
    const socialLinks=parseSocialLinks(v('Outros links'));
    const socialProfiles:Partial<Record<SocialNetwork,string>>={};
    const languages=this.languageDraft().filter((item):item is ProfileLanguage=>Boolean(item.level));
    const skills=this.tagValue('Habilidades técnicas');
    const validation=this.verifyEmail('E-mail');
    if(!/^\d+$/.test(v('Experiência industrial em meses'))||!Number.isSafeInteger(months))validation['Experiência industrial em meses']='Informe um número inteiro de meses.';
    if(salary!==undefined&&!Number.isFinite(salary))validation[salaryLabel]='Informe o valor mensal em reais.';
    if(!LEVELS.includes(v('Nível profissional') as Level))validation['Nível profissional']='Selecione um nível profissional.';
    if(!UF.test(apiFormat(v('Estado'))))validation['Estado']='Selecione uma unidade federativa.';
    if(!/^(?:\d{10,11}|\+\d{10,15})$/.test(phone))validation['Telefone para contato']='Informe o telefone com DDD ou código internacional.';
    const cpfIssue=cpf&&cpfError(cpf);
    if(cpfIssue)validation['CPF']=cpfIssue;
    if(!validBirthDate(birthDate))validation['Data de nascimento']='Informe uma data de nascimento válida.';
    if(!socialLinks)validation['Outros links']='Informe um link válido por linha.';
    for(const [label,network] of socialFields){
      if(!v(label))continue;
      const url=parseSocialLink(v(label));
      if(url&&socialNetwork(url)===network)socialProfiles[network]=url.href;
      else validation[label]='Informe um link válido do '+label+'.';
    }
    if(!skills.length)validation['Habilidades técnicas']='Adicione pelo menos uma habilidade.';
    if(!this.languageDraft().length)validation['Idiomas']='Adicione pelo menos um idioma.';
    else if(languages.length!==this.languageDraft().length)validation['Idiomas']='Selecione o nível de cada idioma.';
    for(const [label,choices] of Object.entries(profileChoices)){
      const value=v(label);
      if((value||requiredProfileFields.includes(label))&&!choices.includes(value))validation[label]='Selecione uma opção.';
    }
    if(!this.require(requiredProfileFields,validation))return;
    this.busy.set(true);
    const resume=this.resumeDraft();
    const file=resume instanceof File?resume:undefined;
    const person:Engineer={
      photo:this.profilePhoto(),resume:resume instanceof File?undefined:resume,
      name:v('Nome completo'),email:v('E-mail').toLowerCase(),education:v('Formação acadêmica'),crea:v('Registro CREA'),
      level:v('Nível profissional') as Level,months,salary,city:v('Cidade'),state:apiFormat(v('Estado')),
      certifications:this.tagValue('Certificações'),skills,languages,schedule:v('Tipo de jornada'),
      personal:{phone,cpf,birthDate,nationality:v('Nacionalidade'),maritalStatus:v('Estado civil'),sex:v('Sexo'),socialLinks,socialProfiles,
        genderIdentity:v('Identidade de gênero')||undefined, sexualOrientation:v('Orientação sexual')||undefined, raceColor:v('Cor ou raça')||undefined},
      canMove:this.boolValue('Posso me mudar de cidade ou estado'),
    };
    try {
      await this.store.saveEngineer(person,file);
      const jobId=this.query().get('vaga');
      if(jobId&&this.store.job(jobId)?.open)this.navigate('e-detail',{feedback:'perfil-salvo'},jobId);
      else this.navigate('e-opps',{feedback:'perfil-salvo'});
    }catch(e){this.error.set(e instanceof Error?e.message:'Não foi possível salvar.');}
    finally{this.busy.set(false);}
  }
  private async persistCompany(){
    if(this.busy())return;
    const v=(l:string)=>this.fieldValue(l).trim();
    const validation=this.verifyEmail('E-mail corporativo');
    if(digits(v('CNPJ')).length!==14)validation['CNPJ']='Informe os 14 dígitos do CNPJ.';
    if(!UF.test(apiFormat(v('Estado'))))validation['Estado']='Selecione uma unidade federativa.';
    if(!this.require(['Razão social','Nome fantasia','Cidade','Segmento industrial','Descrição da empresa'],validation))return;
    const company:Company={
      legalName:v('Razão social'),brand:v('Nome fantasia'),cnpj:v('CNPJ'),email:v('E-mail corporativo'),
      city:v('Cidade'),state:apiFormat(v('Estado')),sector:v('Segmento industrial'),description:v('Descrição da empresa'),
    };
    this.busy.set(true);
    try {
      await this.store.saveCompany(company);
      this.navigate('c-profile',{feedback:'salvo'});
    } catch(error) {
      this.error.set(error instanceof Error?error.message:'Não foi possível salvar o perfil.');
    } finally {
      this.busy.set(false);
    }
  }
  private saveDraft(edit:boolean) {
    const v=(l:string)=>this.fieldValue(l).trim();
    const minimum=numberInput(v('Salário mínimo')),maximum=numberInput(v('Salário máximo'));
    const validation:Record<string,string>={};
    if(minimum!==undefined&&!Number.isFinite(minimum))validation['Salário mínimo']='Informe um valor em reais.';
    if(maximum!==undefined&&!Number.isFinite(maximum))validation['Salário máximo']='Informe um valor em reais.';
    if(minimum!==undefined&&maximum!==undefined&&minimum>maximum)validation['Salário máximo']='O máximo deve ser igual ou maior que o mínimo.';
    if(!this.require(['Título da vaga','Descrição','Responsabilidades','Cidade','Estado','Modalidade de trabalho'],validation))return;
    const target=edit?this.jobId():'nova';
    const draft=this.store.draft();
    this.store.draft.set({
      target, id:edit?target:draft?.target===target?draft.id:crypto.randomUUID(),
      data:{title:v('Título da vaga'),description:v('Descrição'),duties:v('Responsabilidades'),city:v('Cidade'),
        state:apiFormat(v('Estado')),mode:v('Modalidade de trabalho') as Mode,salaryMin:minimum,salaryMax:maximum},
    });
    this.navigate(edit?'c-edit-req':'c-publish-req');
  }
  private async publish(edit:boolean){
    const v=(l:string)=>this.fieldValue(l).trim();
    const months=Number(v('Experiência industrial mínima em meses'));
    if(!/^\d+$/.test(v('Experiência industrial mínima em meses'))||!Number.isSafeInteger(months)){
      this.require([],{ 'Experiência industrial mínima em meses':'Informe a experiência em meses inteiros.' });return;
    }
    const draft=this.store.draft();
    const target=edit?this.jobId():'nova';
    const d=draft?.target===target?draft.data:null;
    if(!draft||!d?.title||!d.description||!d.duties||!d.city||!d.state||!d.mode){
      this.error.set('Conclua a primeira etapa antes de publicar.');return;
    }
    if(!this.require(['Formação exigida','Nível profissional']))return;
    this.busy.set(true);
    try {
      const job=await this.store.saveJob(draft.id,{
        title:d.title,description:d.description,duties:d.duties,city:d.city,state:d.state,mode:d.mode,
        education:v('Formação exigida'),level:v('Nível profissional') as Level,min:months,
        salaryMin:d.salaryMin,salaryMax:d.salaryMax,certifications:this.tagValue('Certificações obrigatórias'),
        skills:this.tagValue('Habilidades técnicas desejáveis'),considerMove:v('Disponibilidade de mudança')!=='Sem preferência',
      },edit);
      this.navigate(edit?'c-view':'c-jobs',{feedback:edit?'editada':'publicada'},job.id);
    } catch(error) {
      this.error.set(describeApiError(error,'Não foi possível salvar a vaga.'));
    } finally {
      this.busy.set(false);
    }
  }
  protected async submitLogin(event:Event){
    event.preventDefault();
    if(this.busy()||!this.require(['Senha'],this.verifyEmail('E-mail')))return;
    this.busy.set(true);
    try {
      const account=await this.session.login(this.fieldValue('E-mail'),this.fieldValue('Senha'));
      this.store.clearProfile();
      this.opening.play();
      await this.router.navigateByUrl(accountReturn(account.role,this.query().get('continuar')));
    } catch(error) {
      this.error.set(describeApiError(error,'Não foi possível entrar. Confira seus dados e tente novamente.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async submitSignup(event?:Event){
    event?.preventDefault();
    if(this.busy())return;
    const company=this.page()==='signup-c';
    const emailLabel=company?'E-mail corporativo':'E-mail';
    const nameLabel=company?'Nome de quem representa a empresa':'Nome completo';
    const validation=this.verifyEmail(emailLabel),password=this.fieldValue('Senha');
    if(password.length<8||password.length>128)validation['Senha']='Use entre 8 e 128 caracteres.';
    if(this.fieldValue(nameLabel).trim().length>120)validation[nameLabel]='Use até 120 caracteres.';
    if(!this.require([nameLabel],validation))return;
    const name=this.fieldValue(nameLabel).trim(),email=this.fieldValue(emailLabel).trim();
    const jobId=this.query().get('vaga');
    const profile=company?'/empresa/perfil':'/engenheiro/perfil';
    this.busy.set(true);
    try {
      await this.session.register(name,email,password,company?'company':'engineer');
      try {
        await this.session.login(email,password);
      } catch {
        await this.router.navigate(['/entrar'],{queryParams:{continuar:profile,feedback:'conta-criada'}});
        return;
      }
      this.store.clearProfile();
      this.opening.play();
      await this.router.navigate([profile],{queryParams:!company&&jobId?{vaga:jobId}:{}});
    } catch(error) {
      this.error.set(describeApiError(error,'Não foi possível criar a conta. Revise os dados e tente novamente.'));
    } finally {
      this.busy.set(false);
    }
  }
  protected async act(action:SceneAction){
    if(action.disabled||this.busy())return;
    const label=action.label,key=this.page();
    if(key.startsWith('signup')&&label==='Criar minha conta'){
      await this.submitSignup();
      return;
    }
    if(key==='e-profile'&&label==='Salvar e ver oportunidades'){await this.persistEngineer();return;}
    if(key==='c-profile'&&label==='Salvar perfil empresarial'){await this.persistCompany();return;}
    if((key==='c-publish'||key==='c-edit')&&label==='Continuar'){this.saveDraft(key==='c-edit');return;}
    if((key==='c-publish-req'||key==='c-edit-req')&&['Publicar oportunidade','Salvar alterações'].includes(label)){
      await this.publish(key==='c-edit-req');return;
    }
    if(['Aplicar filtros','Buscar vagas','Filtrar'].includes(label)){this.captureFilters();return;}
    if(label==='Limpar'||label==='Limpar filtros'){this.clearFilters();return;}
    if(label==='Confirmar envio'){
      this.busy.set(true);
      try {
        const result=await this.store.apply(this.jobId());
        if(result==='closed'){this.error.set('Esta vaga está encerrada.');return;}
        if(result==='email-required'){
          void this.router.navigate([verificationPath],{queryParams:{continuar:this.router.url}});
          return;
        }
        if(result==='profile-required'){this.navigate('e-profile',{feedback:'complete-perfil',vaga:this.jobId()});return;}
        this.navigate('e-apps',{feedback:result==='already'?'ja-enviada':'enviada'});
      } catch(error) {
        this.error.set(error instanceof Error&&!(error instanceof HttpErrorResponse)
          ?error.message:describeApiError(error,'Não foi possível enviar a candidatura. Tente novamente.'));
      } finally {
        this.busy.set(false);
      }
      return;
    }
    if(key==='c-close'&&label==='Encerrar vaga'){
      this.busy.set(true);
      try {
        await this.store.closeJob(this.jobId());
        this.navigate('c-jobs',{feedback:'encerrada'});
      } catch(error) {
        this.error.set(describeApiError(error,'Não foi possível encerrar a vaga.'));
      } finally {
        this.busy.set(false);
      }
      return;
    }
    if(key==='c-close'&&label==='Manter aberta'){this.navigate('c-view');return;}
    if((key==='e-match'&&label==='Entendi')||(key==='e-apply'&&label==='Revisar vaga')){this.navigate('e-detail');return;}
    if((key==='c-interview'&&label==='Confirmar seleção')||(key==='c-status'&&label==='Salvar status')){
      const status=key==='c-interview'?'Selecionada para entrevista':this.fieldValue('Novo status') as Status;
      const application=this.selectedApplication();
      if(!application||!STATUSES.includes(status)){this.error.set('Selecione um status válido.');return;}
      this.busy.set(true);
      this.error.set('');
      try {
        await this.store.changeStatus(application,status);
        this.navigate('c-person',{feedback:'status'});
      } catch(error) {
        this.error.set(describeApiError(error,'Não foi possível alterar o status da candidatura.'));
      } finally {
        this.busy.set(false);
      }
      return;
    }
    if(label==='Publicar vaga')this.store.draft.set(null);
    if(label==='Editar vaga')this.store.draft.set(null);
    if(label==='Entenda o EloPro Match'){this.navigate('e-match');return;}
    if(label==='Candidatar-me'){this.navigate('e-apply');return;}
    if(label==='Acompanhar candidaturas'){this.navigate('e-apps');return;}
    if(action.target)this.navigate(action.target);
  }
  protected tableAction(a:TableAction){
    if(a.action==='page'){this.currentPage.set(Math.max(1,Math.min(this.tablePages(),a.page??1)));return;}
    if(!a.id)return;
    switch(a.action){
      case 'view-opportunity':this.navigate('e-detail',{},a.id);break;
      case 'view-job':this.navigate('c-view',{},a.id);break;
      case 'edit-job':this.store.draft.set(null);this.navigate('c-edit',{},a.id);break;
      case 'screen-job':this.navigate('c-screen',{},a.id);break;
      case 'view-candidate':this.navigate('c-person',{},this.jobId(),a.id);break;
    }
  }

  private navigate(key:string,queryParams:Record<string,string>={},job=this.jobId(),person=this.personKey()){
    const exact:Record<string,string>={
      landing:'/',login:'/entrar','signup-e':'/cadastro/engenheiro','signup-c':'/cadastro/empresa',
      'e-dashboard':'/engenheiro',
      'e-profile':'/engenheiro/perfil','e-opps':'/engenheiro/oportunidades','e-opps-filter':'/engenheiro/oportunidades',
      'e-apps':'/engenheiro/candidaturas','e-apps-sent':'/engenheiro/candidaturas',
      'c-dashboard':'/empresa','c-profile':'/empresa/perfil','c-profile-saved':'/empresa/perfil',
      'c-jobs':'/empresa/vagas','c-jobs-new':'/empresa/vagas','c-publish':'/empresa/vagas/nova',
      'c-publish-req':'/empresa/vagas/nova/requisitos',
    };
    if(exact[key]){void this.router.navigate([exact[key]],{queryParams});return;}
    if(key==='c-screen'&&!job){void this.router.navigate(['/empresa/vagas']);return;}
    const e='/engenheiro/oportunidades/',c='/empresa/vagas/';
    let url='';
    if(key.startsWith('e-detail-'))url=e+key.slice('e-detail-'.length);
    else if(key.startsWith('c-view-')&&!['c-view-edited'].includes(key))url=c+key.slice('c-view-'.length);
    else if(key==='c-screen-empty')url=c+job+'/triagem';
    else if(key.startsWith('c-person-'))url=c+job+'/triagem/'+key.slice('c-person-'.length);
    else if(key.startsWith('c-interview-'))url=c+job+'/triagem/'+person+'/entrevista';
    else if(key.startsWith('c-status-'))url=c+job+'/triagem/'+person+'/status';
    else{
      const contextual:Record<string,string>={
        'e-detail':e+job,'e-applied':e+job,'e-apply':e+job+'/candidatura','e-match':e+job+'/match',
        'c-view':c+job,'c-edit':c+job+'/editar','c-edit-req':c+job+'/editar/requisitos','c-close':c+job+'/encerrar',
        'c-screen':c+job+'/triagem','c-person':c+job+'/triagem/'+person,
        'c-interview':c+job+'/triagem/'+person+'/entrevista','c-status':c+job+'/triagem/'+person+'/status',
      };
      url=contextual[key]??'';
    }
    if(url)void this.router.navigate([url],{queryParams});
  }


  protected inkText(n:Ink):string{
    const s=n.str??'',x=n.x??0,y=n.y??0,key=this.page(),job=this.job(),person=this.person();
    if(key.startsWith('e-')&&x<100&&y>=973){
      const pending=this.store.needsEngineerProfile();
      const name=pending?(this.store.accountFor('engineer')?.name??''):this.store.engineer().name;
      if(s==='MC')return initials(name)||'–';
      if(s==='Mariana Costa')return name||'Perfil incompleto';
      if(s==='Engenharia Elétrica')return pending?'Complete seus dados':this.store.engineer().education;
    }
    if(s==='Vale do Cedro'&&x<100)return topTextFormat((this.store.company().brand||this.store.accountFor('company')?.name||'Perfil da empresa').replace(/^Indústria\s+/,''),19);
    if(['e-opps','e-match','e-apply','e-apps','c-jobs','c-publish','c-publish-req','c-edit','c-edit-req','c-close','c-screen','c-person','c-interview','c-status'].includes(key)
      && s==='Dados de demonstração')return key.startsWith('c-')?'Área da empresa':'Área do engenheiro';
    if(key==='e-opps'&&s==='Vagas, empresas e compatibilidades de demonstração.')return this.catalogMatchNote();
    if(key==='e-opps'&&s==='Ordenação · Maior compatibilidade')return 'Ordenação · '+this.matchOrder();
    if(key==='c-jobs'&&s.startsWith('A vaga de automação'))return 'A vaga já aparece no catálogo de oportunidades.';
    if(key==='c-jobs'&&s.startsWith('A vaga de manutenção'))return 'A vaga saiu do catálogo de oportunidades.';
    if(key==='e-opps'&&s==='3 oportunidades'){
      const count=this.opportunityResults().length;return count===1?'1 oportunidade':count+' oportunidades';
    }
    if(key==='c-screen'&&job){
      if(y===182&&x===328)return job.context+' · '+job.title+' · '+job.city+', '+job.state;
      if(y===387&&x===328)return this.allCandidates().length+' candidaturas';
      if(y===394&&x===1400)return this.allCandidates().filter(r=>!applicationMatch(job,r.person,r.application).pending.length).length+' perfis atendem a todos os obrigatórios';
      if(s.startsWith('Pontuações ilustrativas.'))return 'Compatibilidade calculada no envio de cada candidatura.';
    }
    if(job&&['e-detail','e-apply','e-match','c-view','c-close'].includes(key)){
      const isEngineer=key.startsWith('e-');
      if(x===328&&y>=150&&y<=159&&n.size===43||x===328&&y===158&&n.size===41)return job.title;
      if(key==='e-apply'&&s.endsWith('receberá seu perfil profissional'))return 'A empresa receberá seu perfil profissional';
      if(x===328&&y===216)return job.company+' · '+job.context+' · '+job.city+', '+job.state;
      if(x===328&&y===213)return job.context+' · '+job.city+', '+job.state+' · '+job.mode;
      if(s.startsWith('Publicada em '))return 'Publicada em '+dateLabel(job.published);
      if(x===1440&&y===253)return salaryRange(job)+(job.salaryMin!==undefined?' / mês':'');
      if(s.startsWith('Faixa salarial · ')&&x>1250)return 'Faixa salarial · '+salaryRange(job);
      if(x===1305&&y===399)return this.store.applications().filter(a=>a.jobId===job.id).length+' candidaturas recebidas';
      if(x===1305&&y===435)return this.store.applications().filter(a=>{
        const candidate=a.jobId===job.id?this.store.candidate(a.candidateKey,job.id):undefined;
        return candidate&&!applicationMatch(job,candidate,a).pending.length;
      }).length+' perfis atendem aos requisitos obrigatórios.';
      if(!isEngineer&&x===352&&(y===389||y===412))return wordwrap(job.description,105)[(y-389)/23]??'';
      if(!isEngineer&&x===352&&y===545)return 'Formação em '+job.education+'.';
      if(!isEngineer&&x===352&&y===568)return 'Nível '+job.level+', experiência mínima de '+job.min+' meses'+(job.certifications.length?' · '+job.certifications.join(', ')+'.':'.');
      if(!isEngineer&&x===352&&y===694)return job.skills.join(', ')||'Nenhuma competência desejável informada.';
      if(isEngineer&&x===352&&[370,393].includes(y))return wordwrap(job.description,105)[(y-370)/23]??'';
      if(isEngineer&&x===352&&(y===459||y===480))return wordwrap(job.duties,110)[(y-459)/21]??'';
      if(isEngineer&&x===1320&&[604,629,654].includes(y))return [job.company,topTextFormat(job.companyDescription.replaceAll('\n',' '),64),job.city+', '+job.state+' · '+job.mode][(y-604)/25]??'';
    }
    if(person&&['c-person','c-interview','c-status'].includes(key)){
      if(x===411&&y===152)return person.name;
      if(x===328&&y===174)return initials(person.name);
      if(x===411&&y===215)return person.education+' · '+person.level+' · '+person.city+', '+person.state;
      if(x===352&&y===454)return person.months+' meses de experiência industrial';
      if(x===800&&y===453)return (person.canMove?'Aceita mudança':'Sem mudança')+' · '+person.city+', '+person.state;
      if(x===802&&y===614)return (person.crea||'Registro não informado')+' · Autodeclarado';
      if(s==='Enviada'||s==='Em análise'||s==='Selecionada para entrevista'||s==='Processo encerrado'){
        if(x===1310)return this.selectedApplication()?.status??s;
      }
      if(s.startsWith('A candidatura de ')&&this.selectedApplication()?.applicant)return 'A candidatura de '+person.name+' passará a “Selecionada para entrevista”.';
      if(key==='c-status'&&s.startsWith('Atualize a situação de '))return 'Atualize a situação desta candidatura.';
      if(s.startsWith('A candidatura passou para '))return 'A candidatura passou para '+(this.selectedApplication()?.status??'o status escolhido')+'.';
      if(s==='Resultado demonstrativo')return 'Compatibilidade no envio';
    }
    const data=this.matchData();
    if(x>=1294&&['e-detail','e-apply','e-match','c-person','c-interview','c-status'].includes(key)){
      if(/^\d+%$/.test(s)&&n.size===43)return data?.score===undefined?'—':data.score+'%';
      if(s.startsWith('Pretensão salarial · ')){
        const compensation=key.startsWith('c-')&&person?.salary!==undefined?money(person.salary)+' · ':'';
        return 'Pretensão salarial · '+compensation+(data?.salary??'Sem comparação');
      }
      if(s.startsWith('Obrigatório pendente:')||s==='Requisitos obrigatórios atendidos'){
        return data?this.pendingMatchLabel(data.pending.length):'Compatibilidade indisponível';
      }
    }
    return s;
  }
  protected fullProfileComparison(){
    return this.page().startsWith('c-')&&Boolean(this.person())&&['c-person','c-interview','c-status'].includes(this.page());
  }
  protected engineerComparison(){return ['e-detail','e-apply','e-match'].includes(this.page());}
  protected ownDynamic(n:Item):boolean{
    if(!('x' in n)||!('y' in n)||n.x===undefined||n.y===undefined)return false;
    if(this.scene()?.role&&n.x<264)return true;
    if(n.kind==='path')return false;
    if(this.page()==='c-screen'&&n.kind==='button'&&n.label==='Abrir triagem de manutenção')return true;
    if(this.page()==='e-opps'&&n.kind==='text'&&n.str==='Página 1 de 1')return true;
    if(this.engineerComparison()&&n.x>=328&&n.x<1273&&n.y>=554&&n.y<969&&n.kind!=='button')return true;
    if(this.fullProfileComparison()&&n.x>=1270&&n.x<1857&&n.y>=516&&n.y<943&&n.kind!=='button')return true;
    if(this.fullProfileComparison()&&this.selectedApplication()?.applicant&&n.x===1322&&n.y===417&&n.kind==='text')return true;
    if(this.fullProfileComparison()&&this.selectedApplication()?.applicant&&n.x>=328&&n.x<1249&&n.y>=276&&n.y<932&&n.kind!=='button')return true;
    return false;
  }
  protected isInk(n:Item):n is Ink{return ['rect','ellipse','path','text','asset'].includes(n.kind);}
}
