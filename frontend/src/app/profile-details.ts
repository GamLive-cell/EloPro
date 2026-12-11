import type { Field } from './scene.model';

export interface PersonalProfile {
  phone: string;
  cpf: string;
  birthDate: string;
  nationality: string;
  maritalStatus: string;
  sex: string;
  socialProfiles?: Partial<Record<SocialNetwork,string>>;
  /** Generic links from previous profiles and the Outros links field. */
  socialLinks?: string[];
  genderIdentity?: string;
  sexualOrientation?: string;
  raceColor?: string;
}

const optionalAnswer = 'Prefiro não informar';

export const profileChoices: Record<string, readonly string[]> = {
  'Tipo de jornada': ['Integral', 'Meio período', 'Turnos', 'Escala', 'Flexível', 'Sem preferência'],
  'Estado civil': ['Solteiro(a)', 'Casado(a)', 'União estável', 'Separado(a)', 'Divorciado(a)', 'Viúvo(a)', optionalAnswer],
  'Sexo': ['Feminino', 'Masculino', 'Intersexo', optionalAnswer],
  'Identidade de gênero': ['Mulher cis', 'Homem cis', 'Mulher trans', 'Homem trans', 'Pessoa não binária', 'Travesti', 'Outra', optionalAnswer],
  'Orientação sexual': ['Heterossexual', 'Homossexual', 'Bissexual', 'Pansexual', 'Assexual', 'Outra', optionalAnswer],
  'Cor ou raça': ['Branca', 'Preta', 'Parda', 'Amarela', 'Indígena', optionalAnswer],
};

export const personalFields = [
  ['Telefone para contato', 'phone', 'tel', '(11) 99999-9999'],
  ['CPF', 'cpf', 'text', '000.000.000-00'],
  ['Data de nascimento', 'birthDate', 'date', ''],
  ['Nacionalidade', 'nationality', 'text', 'Ex. brasileira'],
  ['Estado civil', 'maritalStatus', 'select', ''],
  ['Sexo', 'sex', 'select', ''],
] as const satisfies ReadonlyArray<[string, keyof PersonalProfile, Field['fieldType'], string]>;

export const optionalPersonalFields = [
  ['Identidade de gênero', 'genderIdentity', 'select', ''],
  ['Orientação sexual', 'sexualOrientation', 'select', ''],
  ['Cor ou raça', 'raceColor', 'select', ''],
] as const satisfies ReadonlyArray<[string, keyof PersonalProfile, Field['fieldType'], string]>;

export const personalProfileLabels = [...personalFields, ...optionalPersonalFields].map(([label])=>label);
export const optionalProfileLabels = optionalPersonalFields.map(([label])=>label);
export const socialFields = [
  ['LinkedIn', 'linkedin', ['linkedin.com'], 'Ex. linkedin.com/in/seu-perfil'],
  ['Facebook', 'facebook', ['facebook.com', 'fb.com', 'fb.me'], 'Ex. facebook.com/seu-perfil'],
  ['Instagram', 'instagram', ['instagram.com'], 'Ex. instagram.com/seu-perfil'],
  ['GitHub', 'github', ['github.com'], 'Ex. github.com/seu-perfil'],
] as const;
export type SocialNetwork = typeof socialFields[number][1];
export const socialProfileLabels = [...socialFields.map(([label])=>label), 'Outros links'];

export const additionalProfileFields: Field[] = [
  ...personalFields, ...optionalPersonalFields, ['Tipo de jornada', '', 'select', ''] as const,
  ...socialFields.map(([label,key,,placeholder])=>[label,key,'text',placeholder] as const),
  ['Outros links', '', 'textarea', 'Um link por linha'] as const,
].map(([label,,fieldType,value], index)=>({
  kind:'field',label,fieldType,value,placeholder:!!value,x:0,y:index+1,w:0,h:0,offset:28,
}));

export const languageSuggestions = ['Português', 'Inglês', 'Espanhol', 'Libras', 'Francês', 'Alemão', 'Italiano', 'Japonês', 'Mandarim', 'Árabe'];
export const languageLevels = ['Nativo','Fluente','Avançado','Intermediário','Básico'] as const;
export type LanguageLevel = typeof languageLevels[number];
export interface ProfileLanguage {name:string;level:LanguageLevel}
export type SavedLanguage = string|ProfileLanguage;
export const describeLanguage=(entry:SavedLanguage)=>typeof entry==='string'?entry:`${entry.name} (${entry.level})`;
export const behavioralSkills = ['Comunicação', 'Trabalho em equipe', 'Resolução de problemas', 'Organização', 'Gestão do tempo', 'Liderança', 'Pensamento crítico', 'Atenção a detalhes'];

export function normalizePhone(value:string):string {
  const number=value.replace(/\D/g,'');
  return value.trimStart().startsWith('+')?'+'+number:number;
}

export function formatPhone(value:string):string {
  const number=normalizePhone(value);
  const country=number.startsWith('+55')?'+55':'';
  if(!country&&number.startsWith('+'))return number;

  const national=number.slice(country.length);
  if(!national)return country;
  const area=national.length===1?'('+national:'('+national.slice(0,2)+')';
  const local=national.slice(2);
  const prefixLength=local.startsWith('9')||local.length>8?5:4;
  const suffix=local.slice(prefixLength);
  const formatted=local?area+' '+local.slice(0,prefixLength)+(suffix?'-'+suffix:''):area;
  return country?country+' '+formatted:formatted;
}

export function formatCpf(value:string):string {
  return value.replace(/\D/g,'').slice(0,11)
    .replace(/^(\d{3})(\d)/,'$1.$2').replace(/^(\d{3}\.\d{3})(\d)/,'$1.$2').replace(/(\.\d{3})(\d)/,'$1-$2');
}

export function cpfError(value:string):string {
  const number=value.replace(/\D/g,'');
  if(number.length!==11)return 'Informe os 11 dígitos do CPF.';
  return validCpf(number)?'':'CPF inválido. Confira os dígitos e tente novamente.';
}

function validCpf(value:string):boolean {
  if(!/^\d{11}$/.test(value)||/^(\d)\1{10}$/.test(value))return false;
  for(const size of [9,10]){
    const sum=Array.from(value.slice(0,size), (digit,index)=>Number(digit)*(size+1-index)).reduce((a,b)=>a+b,0);
    if((sum*10%11)%10!==Number(value[size]))return false;
  }
  return true;
}

export function todayForInput():string {
  const date=new Date();
  return [date.getFullYear(),date.getMonth()+1,date.getDate()].map(value=>String(value).padStart(2,'0')).join('-');
}

export function validBirthDate(value:string):boolean {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||value.startsWith('0000')||value>todayForInput())return false;
  const date=new Date(value+'T00:00:00Z');
  return Number.isFinite(date.valueOf())&&date.toISOString().slice(0,10)===value;
}

export function parseSocialLink(value:string):URL|undefined {
  try {
    const url=new URL(value.includes('://')?value:'https://'+value);
    if(['http:','https:'].includes(url.protocol)&&url.hostname.includes('.')&&!url.username&&!url.password)return url;
  } catch { /* The field will report an invalid link. */ }
  return undefined;
}

export function socialNetwork(url:URL):SocialNetwork|undefined {
  return socialFields.find(([, ,domains])=>domains.some(domain=>url.hostname===domain||url.hostname.endsWith('.'+domain)))?.[1];
}

export function restoreSocialProfiles(profile:PersonalProfile|undefined) {
  const profiles={...profile?.socialProfiles};
  const otherLinks:string[]=[];
  for(const link of profile?.socialLinks??[]){
    const url=parseSocialLink(link);
    const network=!profile?.socialProfiles&&url?socialNetwork(url):undefined;
    if(network&&!profiles[network])profiles[network]=link;
    else otherLinks.push(link);
  }
  return {profiles,otherLinks};
}

export function parseSocialLinks(value:string):string[]|undefined {
  const result=[];
  for(const line of value.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)){
    const url=parseSocialLink(line);
    if(!url)return undefined;
    result.push(url.href);
  }
  return [...new Set(result)];
}
