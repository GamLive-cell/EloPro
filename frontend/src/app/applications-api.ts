import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { Application, Status } from './recruitment';

type ApplicationRecord = Omit<Application, 'candidateKey'> & {id: string};

const base = '/api/candidaturas';
const fromRecord = (record: ApplicationRecord): Application => ({...record,candidateKey:record.id});

@Injectable({providedIn:'root'})
export class ApplicationsApi {
  private readonly http = inject(HttpClient);

  async list(): Promise<Application[]> {
    const rows=await firstValueFrom(this.http.get<ApplicationRecord[]>(base).pipe(timeout(8000)));
    return rows.map(fromRecord);
  }

  async submit(jobId:string, contaId:string) {
    const reply=await firstValueFrom(this.http.post<{criada:boolean;candidatura:ApplicationRecord}>(
      base+'/vagas/'+encodeURIComponent(jobId),{contaId},
    ).pipe(timeout(120_000)));
    return {created:reply.criada,application:fromRecord(reply.candidatura)};
  }

  async updateStatus(id:string, statusAnterior:Status, status:Status) {
    const row=await firstValueFrom(this.http.patch<ApplicationRecord>(
      base+'/'+encodeURIComponent(id)+'/status',{statusAnterior,status},
    ).pipe(timeout(8000)));
    return fromRecord(row);
  }

  readResume(id:string) {
    return firstValueFrom(this.http.get(
      base+'/'+encodeURIComponent(id)+'/curriculo',{responseType:'blob'},
    ).pipe(timeout(300_000)));
  }
}
