import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { AccountSession, describeApiError, type AccountRole, type SessionAccount } from './account-session';
import { ProfileApi } from './profile-api';
import { JobsApi, type JobInput } from './jobs-api';
import {
  Application, Candidate, Company, DEFAULT_COMPANY, DEFAULT_ENGINEER, DEMO_APPLICATIONS,
  DEMO_CANDIDATES, DEMO_JOBS, Engineer, Job, Status,
} from './recruitment';
import { removeResume, saveResume } from './resume-files';

interface Data {
  jobs: Job[];
  applications: Application[];
}

interface LoadedProfile {
  accountId: string;
  engineer?: Engineer;
  company?: Company;
}

type Attachments = Pick<Engineer, 'photo' | 'resume'>;

const DATA_KEY = 'elopro-industrial-demo-v1';
const attachmentsKey = (id: string) => 'elopro-attachments:' + id;

function readDemoStorage(): Partial<Data> {
  try {return JSON.parse(localStorage.getItem(DATA_KEY)??'{}')??{};} catch {return {};}
}

function loadData(): Data {
  const saved=readDemoStorage();
  return {
    jobs:Array.isArray(saved.jobs)?saved.jobs:DEMO_JOBS,
    applications:Array.isArray(saved.applications)?saved.applications:DEMO_APPLICATIONS,
  };
}

function loadAttachments(id:string):Attachments {
  try {return JSON.parse(localStorage.getItem(attachmentsKey(id))??'{}')??{};} catch {return {};}
}

function submittedProfile(person:Engineer):NonNullable<Application['applicant']> {
  const {photo,personal,id,profileKey,...applicant}=person;
  return applicant;
}

@Injectable({providedIn:'root'})
export class RecruitmentStore {
  private readonly session=inject(AccountSession);
  private readonly api=inject(ProfileApi);
  private readonly vacanciesApi=inject(JobsApi);
  private readonly publicJobs=signal<Job[]>([]);
  private readonly inspected=signal<Job|null>(null);
  private readonly owned=signal<{accountId:string;jobs:Job[]}|null>(null);
  readonly publicJobsError=signal('');
  readonly jobsLoading=signal(false);
  readonly ownedJobsError=signal('');
  private readonly data=signal(loadData());
  private readonly loaded=signal<LoadedProfile|null>(null);
  private readonly profile=computed(()=>{
    const loaded=this.loaded();
    return loaded?.accountId===this.session.account()?.id?loaded:null;
  });
  readonly savedEngineer=computed(()=>this.profile()?.engineer);
  readonly savedCompany=computed(()=>this.profile()?.company);
  readonly engineer=computed(()=>this.savedEngineer()??DEFAULT_ENGINEER);
  readonly company=computed(()=>this.savedCompany()??(this.accountFor('company')?{
    legalName:'',brand:'',cnpj:'',email:'',city:'',state:'',sector:'',description:'',
  }:DEFAULT_COMPANY));
  readonly jobs=this.publicJobs.asReadonly();
  readonly managedJobs=computed(()=>{
    const owned=this.owned();
    return owned&&owned.accountId===this.accountFor('company')?.id?owned.jobs:[];
  });
  readonly applications=computed(()=>this.data().applications);
  readonly draft=signal<{target:string;id:string;data:Partial<JobInput>}|null>(null);
  readonly needsEngineerProfile=computed(()=>{
    const person=this.savedEngineer();
    return !!this.accountFor('engineer')&&!(person?.personal&&person.schedule&&person.languages?.length&&person.skills.length);
  });
  readonly applicantKey=computed(()=>this.accountFor('engineer')?.id??'self');

  constructor(){
    const sync=(event:StorageEvent)=>{
      if(event.storageArea!==localStorage||event.key!==DATA_KEY)return;
      this.data.set(loadData());
    };
    window.addEventListener('storage',sync);
    inject(DestroyRef).onDestroy(()=>window.removeEventListener('storage',sync));
  }

  accountFor(role:AccountRole): SessionAccount|null {
    const account=this.session.account();
    return account?.role===role?account:null;
  }

  async loadProfile(account:SessionAccount):Promise<void> {
    if(this.loaded()?.accountId===account.id)return;
    if(account.role==='engineer'){
      const person=await this.api.readEngineer();
      if(this.accountFor('engineer')?.id===account.id){
        this.loaded.set({
          accountId:account.id,
          engineer:person?{...person,...loadAttachments(account.id),profileKey:account.id}:undefined,
        });
      }
    }else{
      const company=await this.api.readCompany();
      if(this.accountFor('company')?.id===account.id){
        this.loaded.set({accountId:account.id,company:company??undefined});
      }
    }
  }

  clearProfile() {
    this.loaded.set(null);
    this.owned.set(null);
    this.draft.set(null);
  }

  private commit(next:Data) {
    this.data.set(next);
    try {localStorage.setItem(DATA_KEY,JSON.stringify({...readDemoStorage(),...next}));}
    catch { /* The current session can still use the demonstration. */ }
  }

  candidate(key:string, jobId:string): Candidate|undefined {
    const submitted=this.applications().find(row=>row.candidateKey===key&&row.jobId===jobId)?.applicant;
    if(submitted)return {...submitted,key};
    if(key==='self')return {...submittedProfile(DEFAULT_ENGINEER),key};
    return DEMO_CANDIDATES.find(c=>c.key===key);
  }

  job(id:string): Job|undefined {
    const inspected=this.inspected();
    return this.managedJobs().find(row=>row.id===id)??this.jobs().find(row=>row.id===id)??
      (inspected?.id===id?inspected:undefined);
  }

  historyJob(application:Application):Job|undefined {
    return this.job(application.jobId)??application.job??this.data().jobs.find(row=>row.id===application.jobId);
  }

  async loadJobs(id?:string):Promise<boolean> {
    this.jobsLoading.set(true);
    try {
      const rows=await this.vacanciesApi.list();
      this.publicJobs.set(rows);
      if(id){
        const selected=rows.find(row=>row.id===id)??await this.vacanciesApi.get(id);
        this.inspected.set(selected);
      }
      this.publicJobsError.set('');
      return true;
    } catch(error) {
      if(error instanceof HttpErrorResponse&&[400,404].includes(error.status))return false;
      this.publicJobsError.set(describeApiError(error,'Não foi possível consultar as vagas.'));
      return false;
    } finally {
      this.jobsLoading.set(false);
    }
  }

  async loadCompanyJobs(account:SessionAccount) {
    try {
      const jobs=await this.vacanciesApi.list(true);
      if(this.accountFor('company')?.id===account.id){
        this.owned.set({accountId:account.id,jobs});
        this.ownedJobsError.set('');
      }
    } catch(error) {
      if(this.accountFor('company')?.id===account.id){
        this.owned.set(null);
        this.ownedJobsError.set(describeApiError(error,'Não foi possível consultar as vagas da empresa.'));
      }
    }
  }

  private rememberJob(job:Job, accountId:string) {
    if(this.accountFor('company')?.id!==accountId)return;
    this.owned.update(owned=>({accountId,jobs:[job,...(owned?.jobs??[]).filter(row=>row.id!==job.id)]}));
    this.publicJobs.update(rows=>job.open?[{...job,managed:false},...rows.filter(row=>row.id!==job.id)]:rows.filter(row=>row.id!==job.id));
  }

  isDemoProfile(): boolean {return !this.savedEngineer();}

  async saveEngineer(person:Engineer, file?:File) {
    const account=this.accountFor('engineer');
    if(!account)throw new Error('Entre novamente para salvar o perfil.');
    const oldAttachments=loadAttachments(account.id);
    const attachments:Attachments={photo:person.photo,resume:person.resume};
    if(file){
      try {attachments.resume=await saveResume(file);}
      catch {throw new Error('Não foi possível guardar o currículo. Libere espaço no navegador ou remova o anexo para salvar o perfil.');}
    }

    let saved:Engineer;
    try {
      saved=await this.api.saveEngineer(person);
    } catch(error) {
      if(file&&attachments.resume)void removeResume(attachments.resume.id).catch(()=>{});
      throw new Error(describeApiError(error,'Revise os campos do perfil e tente novamente.'));
    }
    try {
      const key=attachmentsKey(account.id);
      if(attachments.photo||attachments.resume)localStorage.setItem(key,JSON.stringify(attachments));
      else if(oldAttachments.photo||oldAttachments.resume)localStorage.removeItem(key);
    } catch {
      if(file&&attachments.resume)void removeResume(attachments.resume.id).catch(()=>{});
      if(this.accountFor('engineer')?.id===account.id){
        this.loaded.set({accountId:account.id,engineer:{...saved,...oldAttachments,profileKey:account.id}});
      }
      throw new Error('Os dados do perfil foram salvos. Libere espaço no navegador para guardar a foto ou o currículo.');
    }
    if(this.accountFor('engineer')?.id===account.id){
      this.loaded.set({accountId:account.id,engineer:{...saved,...attachments,profileKey:account.id}});
    }
    const oldResume=oldAttachments.resume;
    if(oldResume&&oldResume.id!==attachments.resume?.id&&
        !this.applications().some(row=>row.applicant?.resume?.id===oldResume.id)) {
      void removeResume(oldResume.id).catch(()=>{});
    }
  }

  async saveCompany(company:Company){
    const account=this.accountFor('company');
    if(!account)throw new Error('Entre novamente para salvar o perfil.');
    try {
      const saved=await this.api.saveCompany(company);
      if(this.accountFor('company')?.id===account.id)this.loaded.set({accountId:account.id,company:saved});
    } catch(error) {
      throw new Error(describeApiError(error,'Revise os dados da empresa e tente novamente.'));
    }
  }

  async saveJob(id:string, input:JobInput, edit:boolean) {
    const account=this.accountFor('company');
    if(!account)throw new Error('Entre novamente para salvar a vaga.');
    const job=await this.vacanciesApi.save(id,input,edit);
    this.rememberJob(job,account.id);
    this.draft.set(null);
    return job;
  }

  async closeJob(id:string) {
    const account=this.accountFor('company');
    if(!account)throw new Error('Entre novamente para encerrar a vaga.');
    this.rememberJob(await this.vacanciesApi.close(id),account.id);
  }

  async apply(jobId:string): Promise<'sent'|'already'|'closed'|'profile-required'|'email-required'> {
    const account=this.accountFor('engineer');
    if(!account||this.needsEngineerProfile())return 'profile-required';
    if(!account.emailVerified)return 'email-required';
    const job=await this.vacanciesApi.get(jobId);
    if(!job.open)return 'closed';
    const candidateKey=account.id;
    if(this.applications().some(a=>a.candidateKey===candidateKey&&a.jobId===jobId))return 'already';
    const date=new Date().toISOString().slice(0,10);
    const row:Application={jobId,job,candidateKey,date,status:'Enviada',applicant:submittedProfile(this.engineer())};
    this.commit({...this.data(),applications:[row,...this.applications()]});
    return 'sent';
  }
  changeStatus(jobId:string,key:string,status:Status){
    if(!this.job(jobId)?.managed)return;
    const applications=this.applications().map(a=>a.jobId===jobId&&a.candidateKey===key?{...a,status}:a);
    this.commit({...this.data(),applications});
  }
}
