import { Component, HostListener, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { initials } from './recruitment';
import { SiteBrand } from './site-brand';
import { RecruitmentStore } from './store';

@Component({
  selector:'elo-desktop-navigation',
  imports:[RouterLink, SiteBrand],
  template:`
    <aside class="rail" [class.scaled]="fitViewport()" [style.zoom]="zoom()">
      <a class="rail-brand" routerLink="/" aria-label="EloPro, página inicial"><elo-brand [inverse]="true" /></a>
      <nav [attr.aria-label]="area()">
        <p>{{area()}}</p>
        @for(link of links(); track link.key){
          <a [routerLink]="link.url" [attr.aria-current]="link.key===active()?'page':null">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              @switch(link.icon){
                @case('home'){<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>}
                @case('job'){<path d="M3 8h18v12H3z M8 8V4h8v4 M3 12h18 M10 12v2h4v-2"/>}
                @case('layers'){<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>}
                @case('target'){<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>}
                @case('profile'){<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>}
              }
            </svg>
            {{link.label}}
          </a>
        }
      </nav>
      <div class="rail-account">
        <span class="rail-avatar" aria-hidden="true">{{account().initials}}</span>
        <span class="rail-account-label"><strong>{{account().name}}</strong><small>{{account().detail}}</small></span>
      </div>
    </aside>
  `,
  styles:`
    :host { display: block; min-width: 0; background: #0d2444; color: #c6d9ef; }
    .rail { position: relative; width: 264px; height: 1080px; background: #0d2444; }
    .rail.scaled { position: sticky; top: 0; }
    .rail-brand { position: absolute; inset: 30px auto auto 32px; width: 158px; height: 46px; }
    nav { position: absolute; inset: 104px 16px auto; }
    nav::before { content: ''; display: block; margin-inline: 12px; border-top: 1px solid #315579; }
    nav p { margin: 20px 16px 24px; color: #b2cef4; font-size: 13px; font-weight: 730; line-height: 22px; letter-spacing: .09em; text-transform: uppercase; }
    nav a { position: relative; display: flex; align-items: center; gap: 14px; height: 48px; padding: 0 14px 0 17px; border-radius: 7px; text-decoration: none; color: #b0cdf5; font-size: 16px; font-weight: 650; margin-bottom: 12px; white-space: nowrap; }
    nav a:hover, nav a[aria-current="page"] { color: #fff; background: #122d52; }
    nav a[aria-current="page"]::before { content:''; position:absolute; inset:10px auto 10px 0; width:3px; border-radius:2px; background:#31c99c; }
    nav a[aria-current="page"] svg { color: #2cd5a0; }
    svg { width: 23px; height: 23px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; }
    a:focus-visible { outline-color: #a8d6fd; outline-offset: 2px; }
    .rail-account { position: absolute; inset: auto 28px 64px; border-top: 1px solid #315579; padding: 27px 2px 0; display: flex; align-items: center; gap: 12px; }
    .rail-avatar { display:grid; place-items:center; flex:none; width:42px; height:42px; border-radius:50%; background:#315579; color:white; font-size: 14px; font-weight: 720; }
    .rail-account-label { min-width:0; display:grid; gap:6px; }
    .rail-account strong,.rail-account small { display:block; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .rail-account strong { color:white; font-size:15px; font-weight:680; }
    .rail-account small { color:#b2cef4; font-size:13px; }
  `,
})
export class DesktopNavigation {
  readonly role=input.required<'engineer'|'company'>();
  readonly active=input.required<string>();
  readonly fitViewport=input(false);
  readonly jobId=input<string>();
  private readonly store=inject(RecruitmentStore);
  private readonly viewport=signal(window.innerWidth);
  protected readonly zoom=computed(()=>this.fitViewport()?Math.min(1,this.viewport()/1920):1);
  protected readonly area=computed(()=>this.role()==='company'?'Área da empresa':'Área do engenheiro');
  protected readonly account=computed(()=>{
    if(this.role()==='company'){
      const name=(this.store.company().brand||this.store.accountFor('company')?.name||'Perfil da empresa').replace(/^Indústria\s+/,'');
      return {name,initials:initials(name),detail:'Conta empresarial'};
    }
    if(this.store.needsEngineerProfile()){
      const name=this.store.accountFor('engineer')?.name||'Perfil incompleto';
      return {name,initials:initials(this.store.accountFor('engineer')?.name??'')||'–',detail:'Complete seus dados'};
    }
    const person=this.store.engineer();
    return {name:person.name,initials:initials(person.name),detail:person.education};
  });
  protected readonly links=computed(()=>{
    if(this.role()==='company'){
      const selected=this.store.job(this.jobId()??'');
      const job=selected?.managed?selected:this.store.jobs().find(job=>job.managed&&job.open);
      return [
        {key:'c-dashboard', label:'Visão geral', url:'/empresa', icon:'home'},
        {key:'c-jobs', label:'Gerenciar vagas', url:'/empresa/vagas', icon:'job'},
        {key:'c-screen', label:'Triagem', url:job?`/empresa/vagas/${job.id}/triagem`:'/empresa/vagas', icon:'target'},
        {key:'c-profile', label:'Perfil da empresa', url:'/empresa/perfil', icon:'profile'},
      ];
    }
    return [
      {key:'e-dashboard', label:'Visão geral', url:'/engenheiro', icon:'home'},
      {key:'e-opps', label:'Oportunidades', url:'/engenheiro/oportunidades', icon:'job'},
      {key:'e-apps', label:'Minhas candidaturas', url:'/engenheiro/candidaturas', icon:'layers'},
      {key:'e-profile', label:'Meu perfil', url:'/engenheiro/perfil', icon:'profile'},
    ];
  });

  @HostListener('window:resize')
  resize(){this.viewport.set(window.innerWidth);}
}
