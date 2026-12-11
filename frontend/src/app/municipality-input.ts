import { HttpClient } from '@angular/common/http';
import { Component, Injectable, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, map, of, shareReplay } from 'rxjs';
import { clean } from './recruitment';

export interface Municipality {name:string; state:string; search:string}

@Injectable({providedIn:'root'})
class Municipalities {
  readonly entries=inject(HttpClient).get<[string,string][]>('assets/municipios-br.json').pipe(
    map(rows=>rows.map(([name,state])=>({name,state,search:clean(name)}))),
    catchError(()=>of([] as Municipality[])),
    shareReplay(1),
  );
}

@Component({
  selector:'elo-municipality-input',
  template: `
    <input type="text" [id]="inputId()" [value]="value()" [required]="required()" [attr.aria-invalid]="invalid()?true:null"
      [attr.aria-describedby]="description()" role="combobox" aria-autocomplete="list" [attr.aria-expanded]="open()"
      [attr.aria-controls]="open()?inputId()+'-results':null" [attr.aria-activedescendant]="open()&&active()>=0?inputId()+'-match-'+active():null"
      autocomplete="off" (input)="change($any($event.target).value)" (focus)="expanded.set(true)" (blur)="close()" (keydown)="key($event)">
    @if(open()) {
      <ul class="municipality-list" role="listbox" aria-label="Sugestões de cidade" [id]="inputId()+'-results'">
        @for(city of matches(); track city.name+city.state; let i=$index) {
          <li role="option" [id]="inputId()+'-match-'+i" [attr.aria-selected]="active()===i"
              (mousedown)="$event.preventDefault()" (click)="select(city)"><span>{{city.name}}</span><span>{{city.state}}</span></li>
        }
      </ul>
    }
  `,
  styles:`
    :host { display: block; position: relative; min-width: 0; }
    input { display: block; width: 100%; min-height: 48px; padding: 0 14px; border: 1px solid var(--border); border-radius: 7px; background: white; color: var(--ink); font-size: 15px; }
    input[aria-invalid="true"] { border-color: var(--error); }
    .municipality-list { position: absolute; z-index: 7; inset: calc(100% + 4px) 0 auto; margin: 0; padding: 4px; list-style: none; background: white; color: var(--ink); border: 1px solid var(--border); border-radius: 7px; box-shadow: 0 7px 18px #0b24481c; }
    li { min-height: 40px; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 7px 9px; border-radius: 4px; cursor: pointer; font-size: 14px; }
    li:hover, li[aria-selected="true"] { background: var(--tint); }
    li span:first-child { overflow-wrap: anywhere; }
    li span:last-child { color: var(--muted); font-size: 12px; font-weight: 650; }
    @media(max-width:700px) { input { font-size: 16px; } }
  `,
})
export class MunicipalityInput {
  readonly inputId=input.required<string>();
  readonly value=input('');
  readonly state=input('');
  readonly required=input(false);
  readonly invalid=input(false);
  readonly description=input<string|null>(null);
  readonly valueChange=output<string>();
  readonly picked=output<Municipality>();
  private readonly cities=toSignal(inject(Municipalities).entries,{initialValue:[]});
  protected readonly expanded=signal(false);
  protected readonly active=signal(-1);
  protected readonly matches=computed(()=>{
    const text=clean(this.value());
    if(text.length<2)return [];
    const state=this.state();
    return this.cities().filter(city=>city.search.includes(text)).sort((a,b)=>
      Number(b.search===text)-Number(a.search===text)||Number(b.search.startsWith(text))-Number(a.search.startsWith(text))||
      Number(b.state===state)-Number(a.state===state),
    ).slice(0,7);
  });
  protected readonly open=computed(()=>this.expanded()&&this.matches().length>0);

  protected change(value:string){this.valueChange.emit(value);this.active.set(-1);this.expanded.set(true);}
  protected close(){this.expanded.set(false);this.active.set(-1);}
  protected select(city:Municipality){this.picked.emit(city);this.close();}

  protected key(event:KeyboardEvent){
    const matches=this.matches();
    if(event.key==='Escape'&&this.open()){event.preventDefault();this.close();return;}
    if((event.key==='ArrowDown'||event.key==='ArrowUp')&&matches.length){
      event.preventDefault();
      const next=this.active()+(event.key==='ArrowDown'?1:-1);
      this.active.set(this.active()===-1&&event.key==='ArrowUp'?matches.length-1:Math.max(0,Math.min(matches.length-1,next)));
      this.expanded.set(true);
    }else if(event.key==='Enter'&&this.open()){
      event.preventDefault();
      this.select(matches[Math.max(0,this.active())]);
    }
  }
}
