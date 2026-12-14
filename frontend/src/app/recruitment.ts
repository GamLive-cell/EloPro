import type { ResumeAttachment } from './resume-files';
import type { PersonalProfile, SavedLanguage } from './profile-details';
import type { MatchResult } from './elopro-match';

export const LEVELS = ['Iniciante', 'Júnior', 'Pleno', 'Sênior'] as const;
export type Level = typeof LEVELS[number];
export const STATES = ['AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'];
export const ENGINEERING_DEGREES = ['Engenharia Elétrica', 'Engenharia de Energia', 'Engenharia de Controle e Automação'];
export const CERTS = ['NR-10', 'NR-12', 'NR-33', 'NR-35'];
export const SKILLS = ['Manutenção elétrica', 'Comandos elétricos', 'Sistemas elétricos', 'Automação industrial', 'Instrumentação industrial', 'Projetos elétricos'];
export const STATUSES = ['Enviada', 'Em análise', 'Selecionada para entrevista', 'Processo encerrado'] as const;
export type Status = typeof STATUSES[number];
export const JOB_MODES = ['Presencial', 'Híbrido', 'Remoto'] as const;
export type Mode = typeof JOB_MODES[number];

export interface Engineer {
  id?: string;
  profileKey?: string;
  photo?: string | null;
  resume?: ResumeAttachment | null;
  schedule?: string;
  languages?: SavedLanguage[];
  personal?: PersonalProfile;
  name: string;
  email: string;
  education: string;
  crea: string;
  level: Level;
  months: number;
  certifications: string[];
  skills: string[];
  salary?: number;
  city: string;
  state: string;
  canMove: boolean;
}

export interface Candidate extends Engineer {
  key: string;
  sampleScore?: number;
  summary?: string[];
}

export interface Company {
  legalName: string;
  brand: string;
  cnpj: string;
  email: string;
  city: string;
  state: string;
  sector: string;
  description: string;
}

export interface Job {
  id: string;
  title: string;
  context: string;
  company: string;
  companyDescription: string;
  description: string;
  duties: string;
  education: string;
  city: string;
  state: string;
  level: Level;
  min: number;
  salaryMin?: number;
  salaryMax?: number;
  certifications: string[];
  skills: string[];
  mode: Mode;
  published: string;
  open: boolean;
  managed: boolean;
  considerMove: boolean;
  sampleScore?: number;
}

export interface Application {
  id?: string;
  conversaIniciada?: boolean;
  jobId: string;
  job?: Job;
  candidateKey: string;
  date: string;
  status: Status;
  applicant?: Omit<Engineer, 'photo'|'id'|'profileKey'|'personal'|'email'>;
  match?: MatchResult;
}

export const DEFAULT_ENGINEER: Engineer = {
  name: 'Mariana Costa', email: 'mariana@example.com', education: 'Engenharia Elétrica',
  crea: 'CREA-SC •••• 0428', level: 'Júnior', months: 18, certifications: ['NR-10','NR-35'],
  skills: SKILLS.slice(0,3), salary: 6200, city: 'Joinville', state: 'SC', canMove: true,
};
export const DEFAULT_COMPANY: Company = {
  legalName: 'Indústria Vale do Cedro Ltda.', brand: 'Indústria Vale do Cedro', cnpj: '00.000.000/0000-00',
  email: 'rh@example.com', city: 'Chapecó', state: 'SC', sector: 'Alimentos e bebidas',
  description: 'Indústria de alimentos com operação em Santa Catarina.\nA equipe de engenharia apoia a manutenção elétrica\ne as rotinas de utilidades da unidade.',
};
export const DEFAULT_DUTIES = 'Acompanhar inspeções e intervenções em equipamentos elétricos.\nRegistrar testes, ocorrências e ajustes nos sistemas industriais.\nApoiar rotinas de segurança na operação e na manutenção.';
export const DEFAULT_DESCRIPTION = 'Atue na instrumentação e na automação de uma unidade industrial.\nApoie o comissionamento e a documentação dos sistemas instalados.';
export const DEMO_JOBS: Job[] = [
  {
    id: 'utilities', title:'Engenheiro eletricista júnior', context:'Manutenção e utilidades',
    company: DEFAULT_COMPANY.brand, companyDescription:'Segmento de alimentos e operação de utilidades.',
    description:'Atue na manutenção elétrica de uma unidade industrial de alimentos. Apoie a equipe de utilidades na continuidade de operação e na identificação de falhas em campo.',
    duties:DEFAULT_DUTIES, education:'Engenharia Elétrica', city:'Chapecó', state:'SC', level:'Júnior', min:12,
    salaryMin:5500, salaryMax:7000, certifications:['NR-10'], skills:['Automação industrial'], mode:'Presencial',
    published:'2026-12-07', open:true, managed:true, considerMove:true, sampleScore:80,
  },
  {
    id:'auto', title:'Engenheiro eletricista júnior', context:'Automação e painéis', company:'Nexo Sistemas Industriais',
    companyDescription:'Engenharia e serviços do setor industrial.',
    description:'Apoie a implantação e o comissionamento de painéis de automação em linhas industriais. Interprete diagramas e documente testes.',
    duties:DEFAULT_DUTIES, education:'Engenharia Elétrica', city:'Sorocaba', state:'SP', level:'Júnior', min:18,
    salaryMin:6000, salaryMax:8000, certifications:['NR-10','NR-35'], skills:['Automação industrial'], mode:'Híbrido',
    published:'2026-12-05', open:true, managed:false, considerMove:false, sampleScore:76,
  },
  {
    id:'power', title:'Engenheiro eletricista pleno', context:'Sistemas de energia', company:'Candeia Equipamentos',
    companyDescription:'Engenharia e serviços do setor industrial.',
    description:'Acompanhe sistemas elétricos de potência em uma fábrica de equipamentos industriais. Planeje inspeções e analise falhas.',
    duties:DEFAULT_DUTIES, education:'Engenharia Elétrica', city:'Camaçari', state:'BA', level:'Pleno', min:36,
    certifications:['NR-10'], skills:['Sistemas elétricos'], mode:'Presencial',
    published:'2026-12-03', open:true, managed:false, considerMove:true, sampleScore:58,
  },
];
const utilities=DEMO_JOBS[0];
DEMO_JOBS.push(
  {...utilities,id:'controls',context:'Comandos elétricos',city:'Concórdia',published:'2026-12-04',sampleScore:undefined},
  {...utilities,id:'night',title:'Engenheiro eletricista pleno',context:'Turno noturno',level:'Pleno',min:36,published:'2026-11-28',open:false,sampleScore:undefined},
  {...DEMO_JOBS[2],id:'previous-power',title:'Engenheiro eletricista júnior',level:'Júnior',open:false,sampleScore:undefined},
  {...utilities,id:'previous-start',title:'Engenheiro eletricista iniciante',company:'Riacho Equipamentos',city:'Betim',state:'MG',open:false,managed:false,sampleScore:undefined},
);
export const DEMO_CANDIDATES: Candidate[] = [
  {...DEFAULT_ENGINEER,key:'rafael',name:'Rafael Nunes',email:'',crea:'CREA-SP •••• 0781',months:20,certifications:['NR-35'],salary:6000,city:'Campinas',state:'SP',skills:['Automação industrial','Comandos elétricos','Sistemas elétricos'],sampleScore:88},
  {...DEFAULT_ENGINEER,key:'mariana',email:'',sampleScore:80},
  {...DEFAULT_ENGINEER,key:'bruno',name:'Bruno Martins',email:'',crea:'CREA-GO •••• 0650',months:6,certifications:['NR-10'],salary:5700,city:'Goiânia',state:'GO',skills:['Manutenção elétrica','Sistemas elétricos'],sampleScore:72},
  {...DEFAULT_ENGINEER,key:'elisa',name:'Elisa Rocha',email:'',crea:'CREA-PR •••• 0217',months:14,salary:7700,city:'Londrina',state:'PR',canMove:false,skills:['Manutenção elétrica'],sampleScore:68},
];
export const DEMO_APPLICATIONS: Application[] = [
  {jobId:'utilities',candidateKey:'rafael',date:'2026-12-07',status:'Enviada'},
  {jobId:'utilities',candidateKey:'mariana',date:'2026-12-07',status:'Em análise'},
  {jobId:'utilities',candidateKey:'bruno',date:'2026-12-07',status:'Em análise'},
  {jobId:'utilities',candidateKey:'elisa',date:'2026-12-07',status:'Enviada'},
  {jobId:'auto',candidateKey:'self',date:'2026-12-06',status:'Em análise'},
  {jobId:'previous-power',candidateKey:'self',date:'2026-12-03',status:'Selecionada para entrevista'},
  {jobId:'previous-start',candidateKey:'self',date:'2026-11-28',status:'Processo encerrado'},
];

export const clean = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
export const initials = (name: string) => name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
const real = new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0});
export const money = (value?: number) => value===undefined?'A combinar':'R$ '+real.format(value);
export function salaryRange(job: Job): string {
  if(job.salaryMin!==undefined&&job.salaryMax!==undefined)return money(job.salaryMin)+' – '+real.format(job.salaryMax);
  if(job.salaryMin!==undefined)return 'A partir de '+money(job.salaryMin);
  if(job.salaryMax!==undefined)return 'Até '+money(job.salaryMax);
  return 'A combinar';
}
export function dateLabel(date: string): string {
  const [year,month,day]=date.split('-');
  const short=['jan.','fev.','mar.','abr.','mai.','jun.','jul.','ago.','set.','out.','nov.','dez.'][Number(month)-1];
  return short?day+' '+short+' '+year:date;
}
export function match(job: Job, person: Engineer, score?: number) {
  const required=[
    {label:'Formação',expected:job.education,ok:clean(person.education)===clean(job.education)},
    {label:'Nível profissional',expected:job.level,ok:person.level===job.level},
    {label:'Experiência industrial',expected:job.min+' meses ou mais',ok:person.months>=job.min},
    ...job.certifications.map(label=>({label,expected:'Certificação informada',ok:person.certifications.includes(label)})),
  ];
  const desirable=job.skills.map(label=>({label,expected:'Competência desejável',ok:person.skills.includes(label)}));
  const pending=required.filter(r=>!r.ok);
  let salary='Não informada';
  if(person.salary!==undefined){
    if(job.salaryMin===undefined&&job.salaryMax===undefined)salary='Faixa não divulgada';
    else if(job.salaryMin!==undefined&&person.salary<job.salaryMin)salary='Abaixo da faixa';
    else if(job.salaryMax!==undefined&&person.salary>job.salaryMax)salary='Acima da faixa';
    else salary='Dentro da faixa';
  }
  return {score,required,desirable,pending,salary};
}

export function applicationMatch(job: Job, person: Candidate, application?: Application) {
  return application?.match??match(job,person,job.id==='utilities'?person.sampleScore:undefined);
}
