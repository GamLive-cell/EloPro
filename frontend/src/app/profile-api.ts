
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import type { PersonalProfile, ProfileLanguage } from './profile-details';
import { type Company, type Engineer, LEVELS } from './recruitment';
import { profileFileUrl } from './resume-files';

const levelValues = ['INICIANTE', 'JUNIOR', 'PLENO', 'SENIOR'] as const;

interface EngineerRecord {
  _id: string;
  nome: string;
  email: string;
  emailContato?: string;
  formacao: string;
  crea?: string;
  nivelProfissional: typeof levelValues[number];
  experienciaIndustrialMeses: number;
  certificacoes: string[];
  habilidades: string[];
  pretensaoSalarial?: number;
  cidade: string;
  estado: string;
  disponibilidadeMudanca: boolean;
  jornada?: string;
  idiomas?: {nome: string; nivel: ProfileLanguage['level']}[];
  foto?: {id: string} | null;
  curriculo?: {id: string; nome: string; tamanho: number} | null;
  dadosPessoais?: {
    telefone: string;
    cpf: string;
    nascimento: string;
    nacionalidade: string;
    estadoCivil: string;
    sexo: string;
    redesSociais?: PersonalProfile['socialProfiles'];
    links?: string[];
    identidadeGenero?: string;
    orientacaoSexual?: string;
    corRaca?: string;
  };
}

interface CompanyRecord {
  razaoSocial: string;
  nomeFantasia: string;
  cnpj: string;
  emailContato: string;
  cidade: string;
  estado: string;
  segmento: string;
  descricao: string;
}

const engineerUrl = '/api/engenheiros/me';
const companyUrl = '/api/empresas/me';

interface ProfileFileChanges {
  photo?: Blob | null;
  resume?: File | null;
}

function engineerFromRecord(record: EngineerRecord): Engineer {
  const personal = record.dadosPessoais;
  return {
    id: record._id, name: record.nome, email: record.emailContato ?? record.email,
    photo: record.foto ? profileFileUrl('foto', record.foto.id) : record.foto,
    resume: record.curriculo ? {
      id: record.curriculo.id, name: record.curriculo.nome, size: record.curriculo.tamanho, server: true,
    } : record.curriculo,
    education: record.formacao, crea: record.crea ?? '',
    level: LEVELS[levelValues.indexOf(record.nivelProfissional)],
    months: record.experienciaIndustrialMeses, certifications: record.certificacoes,
    skills: record.habilidades, salary: record.pretensaoSalarial ?? undefined,
    city: record.cidade, state: record.estado, canMove: record.disponibilidadeMudanca,
    schedule: record.jornada, languages: record.idiomas?.map(item => ({name: item.nome, level: item.nivel})),
    personal: personal && {
      phone: personal.telefone, cpf: personal.cpf, birthDate: personal.nascimento,
      nationality: personal.nacionalidade, maritalStatus: personal.estadoCivil, sex: personal.sexo,
      socialProfiles: personal.redesSociais, socialLinks: personal.links,
      genderIdentity: personal.identidadeGenero, sexualOrientation: personal.orientacaoSexual, raceColor: personal.corRaca,
    },
  };
}

function companyFromRecord(record: CompanyRecord): Company {
  return {
    legalName: record.razaoSocial, brand: record.nomeFantasia, cnpj: record.cnpj, email: record.emailContato,
    city: record.cidade, state: record.estado, sector: record.segmento, description: record.descricao,
  };
}

@Injectable({providedIn: 'root'})
export class ProfileApi {
  private readonly http = inject(HttpClient);

  async readEngineer(): Promise<Engineer | null> {
    const {perfil} = await firstValueFrom(this.http.get<{perfil: EngineerRecord | null}>(engineerUrl).pipe(timeout(8000)));
    return perfil ? engineerFromRecord(perfil) : null;
  }

  async readCompany(): Promise<Company | null> {
    const {perfil} = await firstValueFrom(this.http.get<{perfil: CompanyRecord | null}>(companyUrl).pipe(timeout(8000)));
    return perfil ? companyFromRecord(perfil) : null;
  }

  async saveEngineer(person: Engineer, accountId: string, changes: ProfileFileChanges): Promise<Engineer> {
    const personal = person.personal;
    const profile = {
      nome: person.name, emailContato: person.email, formacao: person.education,
      crea: person.crea, nivelProfissional: levelValues[LEVELS.indexOf(person.level)],
      experienciaIndustrialMeses: person.months, certificacoes: person.certifications,
      habilidades: person.skills, pretensaoSalarial: person.salary,
      cidade: person.city, estado: person.state, disponibilidadeMudanca: person.canMove,
      jornada: person.schedule,
      idiomas: person.languages?.filter(item => typeof item !== 'string').map(item => ({nome: item.name, nivel: item.level})),
      dadosPessoais: personal && {
        telefone: personal.phone, cpf: personal.cpf, nascimento: personal.birthDate,
        nacionalidade: personal.nationality, estadoCivil: personal.maritalStatus, sexo: personal.sex,
        redesSociais: personal.socialProfiles, links: personal.socialLinks,
        identidadeGenero: personal.genderIdentity, orientacaoSexual: personal.sexualOrientation, corRaca: personal.raceColor,
      },
    };
    if (changes.photo === undefined && changes.resume === undefined) {
      const response = await firstValueFrom(this.http.put<EngineerRecord>(engineerUrl, profile).pipe(timeout(8000)));
      return engineerFromRecord(response);
    }

    const body = new FormData();
    body.set('perfil', JSON.stringify(profile));
    body.set('contaId', accountId);
    if (changes.photo) body.set('foto', changes.photo, 'foto.jpg');
    else if (changes.photo === null) body.set('removerFoto', 'true');
    if (changes.resume) body.set('curriculo', changes.resume);
    else if (changes.resume === null) body.set('removerCurriculo', 'true');
    const response = await firstValueFrom(this.http.put<EngineerRecord>(engineerUrl + '/anexos', body).pipe(timeout(300_000)));
    return engineerFromRecord(response);
  }

  async saveCompany(company: Company): Promise<Company> {
    const body: CompanyRecord = {
      razaoSocial: company.legalName, nomeFantasia: company.brand, cnpj: company.cnpj.replace(/\D/g, ''),
      emailContato: company.email, cidade: company.city, estado: company.state,
      segmento: company.sector, descricao: company.description,
    };
    const response = await firstValueFrom(this.http.put<CompanyRecord>(companyUrl, body).pipe(timeout(8000)));
    return companyFromRecord(response);
  }
}
