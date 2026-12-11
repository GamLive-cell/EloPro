import { Routes } from '@angular/router';
import { ScenePage } from './scene-page';
import { LandingPage } from './landing-page';
import { OverviewPage } from './overview-page';
import { ConversationPage } from './conversation-page';
import { applicationProfile, signedInAccount, verificationAccount } from './account-access';
import { EmailVerificationPage } from './email-verification-page';

const work=(path:string,key:string)=>({path,component:ScenePage,data:{key}});
export const routes:Routes=[
  {path:'',component:LandingPage,title:'EloPro | Vagas em engenharia elétrica'},
  work('entrar','login'), work('entrar/perfil','login-role'),
  work('cadastro/engenheiro','signup-e'),work('cadastro/empresa','signup-c'),
  work('recuperar-senha','recover'),work('recuperar-senha/confirmacao','recover-sent'),
  {path:'engenheiro',component:OverviewPage,data:{role:'engineer'},title:'Visão geral | EloPro'},
  {...work('engenheiro/perfil','e-profile'),canActivate:[signedInAccount('engineer')]},
  {path:'engenheiro/verificar-email',component:EmailVerificationPage,canActivate:[verificationAccount],title:'Verificar e-mail | EloPro'},
  work('engenheiro/oportunidades','e-opps'),
  {...work('engenheiro/oportunidades/:job/candidatura','e-apply'),canActivate:[signedInAccount('engineer'),applicationProfile]},
  work('engenheiro/oportunidades/:job/match','e-match'),
  work('engenheiro/oportunidades/:job','e-detail'),
  work('engenheiro/candidaturas','e-apps'),
  {path:'engenheiro/candidaturas/:job/:person/mensagens',component:ConversationPage,data:{role:'engineer'},title:'Mensagens | EloPro'},
  {path:'empresa',component:OverviewPage,data:{role:'company'},title:'Visão geral da empresa | EloPro'},
  {...work('empresa/perfil','c-profile'),canActivate:[signedInAccount('company')]},
  {path:'empresa/verificar-email',redirectTo:'empresa'},
  work('empresa/vagas','c-jobs'),work('empresa/vagas/nova','c-publish'),
  work('empresa/vagas/nova/requisitos','c-publish-req'),
  work('empresa/vagas/:job/editar/requisitos','c-edit-req'),
  work('empresa/vagas/:job/editar','c-edit'),
  work('empresa/vagas/:job/encerrar','c-close'),
  work('empresa/vagas/:job/triagem/:person/entrevista','c-interview'),
  work('empresa/vagas/:job/triagem/:person/status','c-status'),
  {path:'empresa/vagas/:job/triagem/:person/mensagens',component:ConversationPage,data:{role:'company'},title:'Mensagens | EloPro'},
  work('empresa/vagas/:job/triagem/:person','c-person'),
  work('empresa/vagas/:job/triagem','c-screen'),
  work('empresa/vagas/:job','c-view'),
  {path:'**',redirectTo:''},
];
