import { Routes } from '@angular/router';
import { ScenePage } from './scene-page';
import { LandingPage } from './landing-page';
import { OverviewPage } from './overview-page';
import { ConversationPage } from './conversation-page';
import { browseOpportunities, signedInAccount } from './account-access';
import { EmailVerificationPage } from './email-verification-page';
import { PasswordRecoveryPage } from './password-recovery-page';

const scene=(path:string,key:string)=>({path,component:ScenePage,data:{key}});
const engineer=signedInAccount('engineer');
const company=signedInAccount('company');

export const routes:Routes=[
  {path:'',component:LandingPage,title:'EloPro | Vagas em engenharia elétrica'},
  scene('entrar','login'), {path:'entrar/perfil',redirectTo:'entrar'},
  scene('cadastro/engenheiro','signup-e'), scene('cadastro/empresa','signup-c'),
  {path:'recuperar-senha',component:PasswordRecoveryPage,data:{step:'request'},title:'Recuperar senha | EloPro'},
  {path:'recuperar-senha/confirmacao',component:PasswordRecoveryPage,data:{step:'sent'},title:'Confira seu e-mail | EloPro'},
  {path:'recuperar-senha/nova',component:PasswordRecoveryPage,data:{step:'reset'},title:'Definir nova senha | EloPro'},
  {path:'recuperar-senha/concluida',component:PasswordRecoveryPage,data:{step:'done'},title:'Senha atualizada | EloPro'},
  {
    path:'engenheiro',
    children:[
      {path:'',component:OverviewPage,data:{role:'engineer'},canActivate:[engineer],title:'Visão geral | EloPro'},
      {...scene('perfil','e-profile'),canActivate:[engineer]},
      {path:'verificar-email',component:EmailVerificationPage,canActivate:[engineer],title:'Verificar e-mail | EloPro'},
      {...scene('oportunidades','e-opps'),canActivate:[browseOpportunities]},
      {...scene('oportunidades/:job/candidatura','e-apply'),canActivate:[signedInAccount('engineer',true)]},
      {...scene('oportunidades/:job/match','e-match'),canActivate:[browseOpportunities]},
      {...scene('oportunidades/:job','e-detail'),canActivate:[browseOpportunities]},
      {...scene('candidaturas','e-apps'),canActivate:[engineer]},
      {path:'candidaturas/:job/:person/mensagens',component:ConversationPage,canActivate:[engineer],data:{role:'engineer'},title:'Mensagens | EloPro'},
    ],
  },
  {
    path:'empresa',canActivateChild:[company],
    children:[
      {path:'',component:OverviewPage,data:{role:'company'},title:'Visão geral da empresa | EloPro'},
      scene('perfil','c-profile'),
      {path:'verificar-email',redirectTo:'/empresa'},
      scene('vagas','c-jobs'), scene('vagas/nova','c-publish'),
      scene('vagas/nova/requisitos','c-publish-req'),
      scene('vagas/:job/editar/requisitos','c-edit-req'),
      scene('vagas/:job/editar','c-edit'),
      scene('vagas/:job/encerrar','c-close'),
      scene('vagas/:job/triagem/:person/entrevista','c-interview'),
      scene('vagas/:job/triagem/:person/status','c-status'),
      {path:'vagas/:job/triagem/:person/mensagens',component:ConversationPage,data:{role:'company'},title:'Mensagens | EloPro'},
      scene('vagas/:job/triagem/:person','c-person'),
      scene('vagas/:job/triagem','c-screen'),
      scene('vagas/:job','c-view'),
    ],
  },
  {path:'**',redirectTo:''},
];
