import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { Job } from './recruitment';
import type { MatchCatalog, MatchDetail, MatchResponse } from './elopro-match';

export type JobInput = Omit<Job, 'id' | 'context' | 'company' | 'companyDescription' | 'managed' | 'open' | 'published' | 'sampleScore'>;

@Injectable({providedIn:'root'})
export class JobsApi {
  private readonly http = inject(HttpClient);

  list(owned = false) {
    return firstValueFrom(this.http.get<Job[]>(owned?'/api/vagas/minhas':'/api/vagas').pipe(timeout(8000)));
  }

  get(id: string) {
    return firstValueFrom(this.http.get<Job>('/api/vagas/'+encodeURIComponent(id)).pipe(timeout(8000)));
  }

  matches() {
    return firstValueFrom(this.http.get<MatchResponse<MatchCatalog>>('/api/vagas/match').pipe(timeout(8000)));
  }

  match(id: string) {
    return firstValueFrom(this.http.get<MatchResponse<MatchDetail>>('/api/vagas/'+encodeURIComponent(id)+'/match').pipe(timeout(8000)));
  }

  save(id: string, input: JobInput, edit: boolean) {
    const request = edit
      ? this.http.put<Job>('/api/vagas/'+encodeURIComponent(id), input)
      : this.http.post<Job>('/api/vagas', {...input,publicacaoId:id});
    return firstValueFrom(request.pipe(timeout(8000)));
  }

  close(id: string) {
    return firstValueFrom(this.http.patch<Job>('/api/vagas/'+encodeURIComponent(id)+'/encerrar', null).pipe(timeout(8000)));
  }
}
