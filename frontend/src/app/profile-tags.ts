import { Component, computed, input, output, signal } from '@angular/core';
import { clean } from './recruitment';

@Component({
  selector:'elo-profile-tags',
  template:`
    <label [attr.for]="inputId()">{{label()}} <span aria-hidden="true">*</span></label>
    @if(showSelected()&&values().length){
      <ul class="selected" [attr.aria-label]="label()+' adicionados'">
        @for(value of values();track value){<li><button type="button" [attr.aria-label]="'Remover '+value" (click)="remove(value)">{{value}} <span aria-hidden="true">×</span></button></li>}
      </ul>
    }
    <div class="entry">
      <input type="text" [id]="inputId()" [value]="text()" [placeholder]="placeholder()" [attr.aria-invalid]="error()?true:null"
        [attr.aria-required]="values().length?null:'true'" [attr.aria-describedby]="error()?inputId()+'-error':null" maxlength="80" autocomplete="off"
        (input)="text.set($any($event.target).value)" (keydown.enter)="submit($event)">
      <button type="button" [disabled]="!text().trim()" (click)="add(text())">Adicionar</button>
    </div>
    @if(matches().length){
      <div class="suggestions" role="group" [attr.aria-label]="'Sugestões para '+label()">
        @for(value of matches();track value){<button type="button" (click)="add(value)">{{value}}</button>}
      </div>
    }
    @if(error()){<p [id]="inputId()+'-error'">{{error()}}</p>}
  `,
  styles:`
    :host { display: block; min-width: 0; }
    label { display: block; color: var(--ink); font-size: 15px; font-weight: 600; margin-bottom: 7px; }
    label span, p { color: var(--error); }
    ul { list-style: none; padding: 0; margin: 0 0 7px; }
    .entry, .selected, .suggestions { display: flex; align-items: center; gap: 6px; }
    .selected, .suggestions { flex-wrap: wrap; }
    .entry input { min-width: 0; flex: 1; padding: 0 12px; height: 46px; border: 1px solid var(--border); border-radius: 6px; color: var(--ink); background: white; font-size: 15px; }
    .entry input[aria-invalid="true"] { border-color: var(--error); }
    button { min-height: 34px; padding: 4px 9px; border: 1px solid var(--line); border-radius: 5px; color: var(--action); background: var(--tint); font-size: 13px; font-weight: 650; cursor: pointer; }
    button:disabled { color: var(--muted); background: var(--bg); }
    .entry button { min-height: 43px; border-color: var(--border); background: white; }
    .suggestions { margin-top: 6px; }
    .suggestions button { background: white; }
    p { font-size: 13px; margin: 5px 0 0; }
  `,
})
export class ProfileTags {
  readonly inputId=input.required<string>();
  readonly label=input.required<string>();
  readonly values=input<string[]>([]);
  readonly suggestions=input<readonly string[]>([]);
  readonly placeholder=input('');
  readonly error=input('');
  readonly showSelected=input(true);
  readonly valuesChange=output<string[]>();
  protected readonly text=signal('');
  protected readonly matches=computed(()=>{
    const query=clean(this.text());
    if(!query)return [];
    const selected=this.values().map(clean);
    return this.suggestions().filter(value=>clean(value).includes(query)&&!selected.includes(clean(value))).slice(0,5);
  });

  protected submit(event:Event){event.preventDefault();this.add(this.text());}
  protected add(inputValue:string){
    const text=inputValue.trim();
    if(!text)return;
    const variant=this.suggestions().find(value=>clean(value)===clean(text))??text;
    if(!this.values().some(value=>clean(value)===clean(variant)))this.valuesChange.emit([...this.values(),variant]);
    this.text.set('');
  }
  protected remove(value:string){this.valuesChange.emit(this.values().filter(option=>option!==value));}
}
