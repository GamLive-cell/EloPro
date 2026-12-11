import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { AccountRole, EmailAccount, EmailVerification, normalizeEmail } from './account-email';
import {
  Application, Candidate, Company, DEFAULT_COMPANY, DEFAULT_ENGINEER, DEMO_APPLICATIONS,
  DEMO_CANDIDATES, DEMO_JOBS, Engineer, Job, LEVELS, Status, clean,
} from './recruitment';
import { removeResume, saveResume } from './resume-files';

interface Data {
  engineer: Engineer;
  profiles: Engineer[];
  company: Company;
  jobs: Job[];
  applications: Application[];
}

interface ProfileEntry extends EmailAccount {
  name: string;
}

interface EngineerRecord {
  _id?: string;
  id?: string;
}

const DATA_KEY = 'elopro-industrial-demo-v1';
const API_MODE_KEY = 'elopro-profile-api';
const PROFILE_ENTRY_KEY = 'elopro-profile-entry';
const LOGIN_EMAIL_KEY = 'elopro-login-email';
const SIGNED_IN_KEY = 'elopro-conta-atual';
const objectIdPattern = /^[0-9a-f]{24}$/i;
const demoEmail=DEFAULT_ENGINEER.email;
const levelValues=['INICIANTE','JUNIOR','PLENO','SENIOR'] as const;
const demoProfile=(engineer:Engineer)=>!engineer.profileKey&&!engineer.id&&normalizeEmail(engineer.email)===demoEmail&&engineer.name===DEFAULT_ENGINEER.name;

function restoreEntry(): ProfileEntry|null {
  try {return JSON.parse(sessionStorage.getItem(PROFILE_ENTRY_KEY)??'null');} catch {return null;}
}

function restoreAccount(): EmailAccount|null {
  try {
    const saved: Partial<EmailAccount>|null = JSON.parse(sessionStorage.getItem(SIGNED_IN_KEY)??'null') ?? restoreEntry();
    if ((saved?.role === 'engineer' || saved?.role === 'company') && typeof saved.email === 'string' && saved.email.trim()) {
      return { role: saved.role, email: normalizeEmail(saved.email) };
    }
  } catch { /* Start with a signed-out session if storage is unavailable. */ }
  return null;
}

function submittedProfile(person:Engineer):NonNullable<Application['applicant']> {
  const {photo,personal,id,profileKey,...applicant}=person;
  return applicant;
}

function loadData(account?: EmailAccount|null): Data {
  const seed={engineer:DEFAULT_ENGINEER, profiles:[], company:DEFAULT_COMPANY, jobs:DEMO_JOBS, applications:DEMO_APPLICATIONS};
  try {
    const item=localStorage.getItem(DATA_KEY);
    if(!item)return seed;
    const saved=JSON.parse(item) as Partial<Data>;
    const engineer=saved.engineer?{...seed.engineer,...saved.engineer,salary:saved.engineer.salary}:seed.engineer;
    const profiles=Array.isArray(saved.profiles)?saved.profiles:demoProfile(engineer)?[]:[engineer];
    return {
      engineer:account?.role==='engineer'?profiles.find(person=>normalizeEmail(person.email)===account.email)??seed.engineer:engineer,
      profiles,
      company:{...seed.company,...saved.company},
      jobs:Array.isArray(saved.jobs)?saved.jobs:seed.jobs,
      applications:Array.isArray(saved.applications)?saved.applications:seed.applications,
    };
  } catch {return seed;}
}

@Injectable({providedIn:'root'})
export class RecruitmentStore {
  private readonly http=inject(HttpClient);
  private readonly verification=inject(EmailVerification);
  private readonly signedIn=signal(restoreAccount());
  private readonly data=signal(loadData(this.signedIn()));
  readonly apiMode=signal(this.getApiMode());
  readonly engineer=computed(()=>this.data().engineer);
  readonly company=computed(()=>this.data().company);
  readonly jobs=computed(()=>this.data().jobs);
  readonly applications=computed(()=>this.data().applications);
  readonly draft=signal<Partial<Job>>({});
  private readonly entry=signal(restoreEntry());
  readonly signUp=this.entry.asReadonly();
  readonly needsEngineerProfile=computed(()=>{
    const account=this.accountFor('engineer');
    return this.entry()?.role==='engineer' || !!account && normalizeEmail(this.engineer().email)!==account.email;
  });
  readonly applicantKey=computed(()=>this.engineer().profileKey??'self');
  private loginEmail=this.getLoginEmail();

  constructor(){
    const sync=(event:StorageEvent)=>{
      if(event.storageArea!==localStorage||event.key!==DATA_KEY||!event.newValue)return;
      const {jobs,applications}=loadData();
      this.data.update(current=>({...current,jobs,applications}));
    };
    window.addEventListener('storage',sync);
    inject(DestroyRef).onDestroy(()=>window.removeEventListener('storage',sync));
  }

  private getLoginEmail(): string {
    try {return sessionStorage.getItem(LOGIN_EMAIL_KEY)??'';} catch {return '';}
  }
  setSignUp(account:ProfileEntry|null) {
    this.entry.set(account);
    try {
      if(account)sessionStorage.setItem(PROFILE_ENTRY_KEY,JSON.stringify(account));
      else sessionStorage.removeItem(PROFILE_ENTRY_KEY);
    } catch { /* The active page still works if storage is blocked. */ }
  }
  startLogin(email:string) {
    this.setSignUp(null);
    this.setAccount(null);
    this.loginEmail=normalizeEmail(email);
    try {sessionStorage.setItem(LOGIN_EMAIL_KEY,this.loginEmail);} catch { /* Keep the address in memory. */ }
  }
  enterEngineer(email=this.loginEmail,name=''): boolean {
    if(!email)return false;
    const account:EmailAccount={role:'engineer',email:normalizeEmail(email)};
    const previous=this.data().profiles.find(person=>normalizeEmail(person.email)===account.email);
    this.commit({...this.data(),engineer:previous??DEFAULT_ENGINEER});
    this.setAccount(account);
    this.setSignUp(previous?null:{...account,name});
    return true;
  }

  enterCompany(email=this.loginEmail,name?:string): boolean {
    if(!email)return false;
    const account:EmailAccount={role:'company',email:normalizeEmail(email)};
    this.setAccount(account);
    this.setSignUp(name===undefined?null:{...account,name});
    return true;
  }

  accountFor(role:AccountRole): EmailAccount|null {
    const account=this.signedIn();
    return account?.role===role?account:null;
  }

  private setAccount(account:EmailAccount|null) {
    this.signedIn.set(account);
    try {
      if(account)sessionStorage.setItem(SIGNED_IN_KEY,JSON.stringify(account));
      else sessionStorage.removeItem(SIGNED_IN_KEY);
    } catch { /* The current session still works. */ }
  }

  private getApiMode(): boolean {
    try {return sessionStorage.getItem(API_MODE_KEY)==='1';} catch {return false;}
  }
  setApiMode(enabled:boolean) {
    this.apiMode.set(enabled);
    try {sessionStorage.setItem(API_MODE_KEY,enabled?'1':'0');} catch { /* Storage can be blocked. */ }
  }
  private commit(next:Data) {
    this.data.set(next);
    try {localStorage.setItem(DATA_KEY,JSON.stringify(next));} catch { /* Current session still works. */ }
  }
  candidate(key:string, jobId:string): Candidate|undefined {
    const submitted=this.applications().find(row=>row.candidateKey===key&&row.jobId===jobId)?.applicant;
    if(submitted)return {...submitted,key};
    if(key==='self')return {...submittedProfile(this.data().profiles.find(profile=>!profile.profileKey)??DEFAULT_ENGINEER),key};
    return DEMO_CANDIDATES.find(c=>c.key===key);
  }
  job(id:string): Job|undefined {return this.jobs().find(j=>j.id===id);}
  isDemoProfile(): boolean {
    return demoProfile(this.engineer());
  }

  async saveEngineer(person:Engineer, file?:File) {
    const account=this.accountFor('engineer');
    const previous=this.engineer();
    const creating=this.needsEngineerProfile()||this.isDemoProfile()&&normalizeEmail(person.email)!==demoEmail;
    const existing=this.data().profiles.find(profile=>normalizeEmail(profile.email)===normalizeEmail(person.email));
    if(existing&&(creating||normalizeEmail(existing.email)!==normalizeEmail(previous.email)))throw new Error('Já existe um perfil com esse e-mail neste navegador. Entre com esse e-mail para editar o perfil.');
    const local={...person,id:creating?undefined:previous.id,profileKey:creating?crypto.randomUUID():previous.profileKey};
    if(file){
      try {local.resume=await saveResume(file);}
      catch {throw new Error('Não foi possível guardar o currículo. Libere espaço no navegador ou remova o anexo para salvar o perfil.');}
    }
    try {
      if(this.apiMode())local.id=await this.persistEngineerApi(local);
      const profiles=this.data().profiles.filter(profile=>normalizeEmail(profile.email)!==normalizeEmail(creating?local.email:previous.email));
      this.commit({...this.data(),engineer:local,profiles:[...profiles,local]});
      if(account&&this.signedIn()===account&&account.email!==normalizeEmail(local.email)) {
        this.setAccount({...account,email:normalizeEmail(local.email)});
      }
    } catch(error) {
      if(file&&local.resume)void removeResume(local.resume.id).catch(()=>{});
      throw error;
    }
    const oldResume=previous.resume;
    if(!creating&&oldResume&&oldResume.id!==local.resume?.id&&
        !this.data().profiles.some(profile=>profile.resume?.id===oldResume.id)&&
        !this.applications().some(row=>row.applicant?.resume?.id===oldResume.id)) {
      void removeResume(oldResume.id).catch(()=>{});
    }
  }

  private async persistEngineerApi(person:Engineer): Promise<string> {
    if(clean(person.email)===demoEmail)throw new Error('Use seus próprios dados ao salvar na API. O perfil de demonstração fica no navegador.');
    const body={
      nome:person.name,email:person.email,formacao:person.education,
      ...(person.crea?{crea:person.crea}:{}),nivelProfissional:levelValues[LEVELS.indexOf(person.level)],
      experienciaIndustrialMeses:person.months,certificacoes:person.certifications,habilidades:person.skills,
      ...(person.salary!==undefined?{pretensaoSalarial:person.salary}:{}),
      cidade:person.city,estado:person.state,disponibilidadeMudanca:person.canMove,
    };
    try {
      const response=await firstValueFrom((person.id&&objectIdPattern.test(person.id)
        ?this.http.patch<EngineerRecord>('/api/engenheiros/'+person.id,body)
        :this.http.post<EngineerRecord>('/api/engenheiros',body)).pipe(timeout(8000)));
      const persistedId=response._id??response.id;
      if(!persistedId||!objectIdPattern.test(persistedId))throw new Error('A API não devolveu um identificador de engenheiro.');
      return persistedId;
    } catch(error:unknown) {
      if(error instanceof HttpErrorResponse){
        if(error.status===409)throw new Error('Já existe um perfil com este e-mail na API.');
        const detail=error.error?.message;
        if(error.status===400&&typeof detail==='string')throw new Error(detail);
        if(error.status===422||error.status===400)throw new Error('A API não aceitou os dados. Revise os campos do perfil.');
      }
      if(error instanceof Error&&error.message.includes('identificador'))throw error;
      throw new Error('Não foi possível salvar na API local. Confira o NestJS na porta 3000 ou volte ao modo de demonstração.');
    }
  }
  saveCompany(company:Company){
    this.commit({...this.data(),company});
    const account=this.accountFor('company');
    if(account&&account.email!==normalizeEmail(company.email)) this.setAccount({...account,email:normalizeEmail(company.email)});
  }
  saveJob(job:Job){
    const existing=this.job(job.id);
    const jobs=existing?this.jobs().map(row=>row.id===job.id?job:row):[job,...this.jobs()];
    this.commit({...this.data(),jobs});
    this.draft.set({});
  }
  closeJob(id:string){
    const job=this.job(id);
    if(job?.managed&&job.open)this.saveJob({...job,open:false});
  }
  apply(jobId:string): 'sent'|'already'|'closed'|'profile-required'|'email-required' {
    if(!this.job(jobId)?.open)return 'closed';
    if(this.needsEngineerProfile())return 'profile-required';
    if(!this.verification.isVerified(this.accountFor('engineer')))return 'email-required';
    const candidateKey=this.applicantKey();
    if(this.applications().some(a=>a.candidateKey===candidateKey&&a.jobId===jobId))return 'already';
    const date=new Date().toISOString().slice(0,10);
    const row:Application={jobId,candidateKey,date,status:'Enviada',applicant:submittedProfile(this.engineer())};
    this.commit({...this.data(),applications:[row,...this.applications()]});
    return 'sent';
  }
  changeStatus(jobId:string,key:string,status:Status){
    if(!this.job(jobId)?.managed)return;
    const applications=this.applications().map(a=>a.jobId===jobId&&a.candidateKey===key?{...a,status}:a);
    this.commit({...this.data(),applications});
  }
}
