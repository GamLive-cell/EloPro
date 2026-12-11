import { Component, computed, input, output } from '@angular/core';

@Component({
  selector:'elo-mobile-navigation',
  template:`
    <nav [attr.aria-label]="role()==='company'?'Área da empresa':'Área do engenheiro'">
      @for(label of labels(); track label; let i=$index){
        <button type="button" [attr.aria-current]="active()===i?'page':null" (click)="choose.emit(i)">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            @switch(i){
              @case(0){<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>}
              @case(1){<path d="M3 8h18v12H3z M8 8V4h8v4 M3 12h18 M10 12v2h4v-2"/>}
              @case(2){
                @if(role()==='company'){<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>}
                @else {<path d="m12 3 9 5-9 5-9-5 9-5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>}
              }
              @case(3){<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>}
            }
          </svg>
          {{label}}
        </button>
      }
    </nav>
  `,
  styles:`
    :host { display: none; }
    @media(max-width:1023px) {
      :host { display:block; }
      nav { position:fixed; z-index:5; inset:auto 0 0; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:3px; padding:5px max(6px,calc((100% - 780px) / 2)) max(6px,env(safe-area-inset-bottom)); border-top:1px solid var(--line); background:white; }
      button { display:grid; place-content:center; justify-items:center; gap:7px; height:65px; min-width:0; border:0; border-radius:8px; padding:1px; background:white; color:var(--muted); font-size:12px; font-weight:650; cursor:pointer; }
      button[aria-current="page"] { background:var(--tint); color:var(--action); }
      svg { width:23px; height:23px; fill:none; stroke:currentColor; stroke-width:1.8; stroke-linecap:round; stroke-linejoin:round; }
    }
    @media(max-width:360px) { button { font-size:11px; } }
  `,
})
export class MobileNavigation {
  readonly role=input.required<'engineer'|'company'>();
  readonly active=input(0);
  readonly choose=output<number>();
  protected readonly labels=computed(()=>this.role()==='company'?
    ['Início','Vagas','Triagem','Perfil']:['Início','Vagas','Candidaturas','Perfil']);
}
