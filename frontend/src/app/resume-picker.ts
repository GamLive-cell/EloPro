import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { canAnalyzeResume } from './resume-analysis';
import { RESUME_EXTENSIONS, RESUME_MAX_BYTES, resumeSize } from './resume-files';

export interface ResumeSelection {
  file: File;
  analyze: boolean;
}

@Component({
  selector:'elo-resume-picker',
  template:`
    <button type="button" class="outline" [disabled]="disabled()" (click)="open(popup,picker)">{{label()}}</button>
    <dialog #popup aria-labelledby="resume-popup-title" aria-describedby="resume-popup-formats"
      (close)="reset()" (dragover)="allowDrop($event)" (drop)="drop($event)">
      <header>
        <h2 id="resume-popup-title">Anexar currículo</h2>
        <button type="button" class="close" aria-label="Fechar janela" (click)="popup.close()">×</button>
      </header>
      <p id="resume-popup-formats">PDF, Word, ODT, RTF, TXT e imagens. Até 50 MB.</p>
      <input #picker type="file" hidden [accept]="accept" (change)="select(picker.files); picker.value=''">
      <div class="drop-zone" [class.dragging]="dragging()" (dragover)="dragging.set(true)" (dragleave)="leave($event)">
        <strong>Arraste seu currículo até aqui</strong>
        <button type="button" class="outline" autofocus (click)="picker.click()">Escolher arquivo</button>
      </div>
      @if (file(); as selected) {
        <p class="picked" role="status"><strong>{{selected.name}}</strong><span>{{size(selected.size)}}</span></p>
        @if (canAnalyze(selected.name)) {
          <label class="analysis-option">
            <input #analyzeOption type="checkbox">
            <span><strong>Analisar currículo para sugerir dados no perfil</strong><small>Você revisa e escolhe quais dados usar.</small></span>
          </label>
        }
      }
      @if (error()) {<p class="error" role="alert">{{error()}}</p>}
      <footer>
        <button type="button" class="outline" (click)="popup.close()">Cancelar</button>
        <button type="button" class="primary" [disabled]="!file()" (click)="confirm(popup)">Confirmar anexo</button>
      </footer>
    </dialog>
  `,
  styles:`
    :host { display: inline-block; }
    button { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; padding: 0 14px; border: 1px solid transparent; border-radius: 7px; font-size: 14px; font-weight: 690; cursor: pointer; }
    button:disabled { opacity: .58; cursor: default; }
    .outline { background: white; color: var(--action); border-color: var(--border); }
    .primary { color: white; background: var(--action); }
    dialog { width: min(530px,calc(100vw - 26px)); max-height: calc(100dvh - 30px); margin: auto; padding: 23px; color: var(--deep); background: white; border: 1px solid var(--line); border-radius: 11px; box-shadow: 0 13px 36px #0b244847; }
    dialog::backdrop { background: #0b244893; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    h2 { font-size: 23px; margin: 0; line-height: 1.2; letter-spacing: -.025em; }
    .close { padding: 0; width: 42px; min-height: 42px; color: var(--muted); background: white; font-size: 24px; font-weight: 450; }
    p { color: var(--muted); font-size: 14px; line-height: 1.4; margin: 9px 0 13px; }
    .drop-zone { display: grid; justify-items: center; gap: 12px; padding: 24px 12px; border: 2px dashed var(--border); border-radius: 8px; background: #f7fafe; text-align: center; }
    .drop-zone.dragging { background: var(--tint); border-color: var(--action); }
    .picked { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 10px; border-radius: 6px; background: var(--mint); color: var(--green); }
    .picked strong { overflow-wrap: anywhere; }
    .picked span { flex: none; }
    .analysis-option { display: flex; align-items: start; gap: 10px; min-height: 44px; padding: 11px 12px; border: 1px solid var(--line); border-radius: 8px; cursor: pointer; }
    .analysis-option input { flex: none; width: 17px; height: 17px; margin: 2px 0 0; accent-color: var(--action); }
    .analysis-option span { display: grid; gap: 3px; font-size: 14px; line-height: 1.35; }
    .analysis-option small { color: var(--muted); font-size: 13px; }
    .analysis-option:has(input:checked) { background: var(--tint); border-color: var(--action); }
    .error { color: var(--error); }
    footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 8px; margin-top: 17px; }
    @media(max-width:480px) { dialog { padding: 17px; } }
  `,
})
export class ResumePicker {
  readonly label=input('Anexar currículo');
  readonly disabled=input(false);
  readonly selected=output<ResumeSelection>();
  protected readonly file=signal<File|undefined>(undefined);
  protected readonly error=signal('');
  protected readonly dragging=signal(false);
  private readonly analysisOption=viewChild<ElementRef<HTMLInputElement>>('analyzeOption');
  protected readonly accept=RESUME_EXTENSIONS.join(',');
  protected readonly size=resumeSize;
  protected readonly canAnalyze=canAnalyzeResume;

  protected open(popup:HTMLDialogElement,picker:HTMLInputElement){
    this.reset();
    picker.value='';
    popup.showModal();
  }
  protected reset(){this.clearAnalysis();this.file.set(undefined);this.error.set('');this.dragging.set(false);}
  protected allowDrop(event:DragEvent){event.preventDefault();if(event.dataTransfer)event.dataTransfer.dropEffect='copy';}
  protected drop(event:DragEvent){event.preventDefault();this.dragging.set(false);this.select(event.dataTransfer?.files??null);}
  protected leave(event:DragEvent){
    if(!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node|null))this.dragging.set(false);
  }

  protected select(files:FileList|null){
    if(!files?.length)return;
    this.clearAnalysis();
    this.file.set(undefined);
    if(files.length>1){this.error.set('Escolha um currículo por vez.');return;}
    const file=files[0];
    const extension=file.name.toLowerCase().match(/\.[^.]+$/)?.[0]??'';
    if(!RESUME_EXTENSIONS.includes(extension)){
      this.error.set('Escolha um PDF, documento de texto ou imagem em um dos formatos indicados.');return;
    }
    if(!file.size){this.error.set('O arquivo está vazio. Escolha outro currículo.');return;}
    if(file.size>RESUME_MAX_BYTES){this.error.set('O arquivo excede 50 MB. Escolha uma versão menor do currículo.');return;}
    this.error.set('');
    this.file.set(file);
  }

  protected confirm(popup:HTMLDialogElement){
    const file=this.file();
    if(!file)return;
    this.selected.emit({file,analyze:this.canAnalyze(file.name)&&!!this.analysisOption()?.nativeElement.checked});
    popup.close();
  }

  private clearAnalysis(){
    const option=this.analysisOption()?.nativeElement;
    if(option)option.checked=false;
  }
}
