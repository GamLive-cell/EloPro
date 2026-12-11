import { Component, ElementRef, Injector, afterNextRender, effect, inject, signal, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { findHelpTopic, helpTopics, type HelpReply, type HelpTopic } from './help-topics';
import { clean } from './recruitment';

type Message = { author: 'visitor'; text: string } | { author: 'help'; reply: HelpReply };

const welcome: HelpReply = { answer: 'Olá! Posso ajudar com dúvidas sobre vagas, perfil, currículo e processos seletivos no EloPro.' };
const unknown: HelpReply = {
  answer: 'Não encontrei essa informação na ajuda do EloPro. Experimente perguntar sobre seu perfil, uma candidatura ou a publicação de vagas.',
  link: { path: '/', fragment: 'perguntas-frequentes', label: 'Ver perguntas frequentes' },
};

@Component({
  selector: 'elo-help-chat',
  imports: [RouterLink],
  templateUrl: './help-chat.html',
  styleUrl: './help-chat.css',
  host: { '(keydown.escape)': 'dismiss($event)' },
})
export class HelpChat {
  private readonly injector = inject(Injector);
  private readonly router = inject(Router);
  private readonly launcher = viewChild<ElementRef<HTMLButtonElement>>('launcher');
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  private readonly composer = viewChild<ElementRef<HTMLInputElement>>('composer');
  private readonly history = viewChild<ElementRef<HTMLElement>>('history');
  private lastTopic: HelpTopic | undefined;

  protected readonly opened = signal(false);
  protected readonly draft = signal('');
  protected readonly messages = signal<Message[]>([{ author: 'help', reply: welcome }]);
  protected readonly suggestions = signal<HelpTopic[]>([]);
  protected readonly keyboardInset = signal(0);
  protected readonly visualHeight = signal<number | null>(null);

  constructor() {
    effect(onCleanup => {
      const viewport = window.visualViewport;
      if (!this.opened() || !viewport) return;
      const fitViewport = () => {
        this.keyboardInset.set(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
        this.visualHeight.set(Math.round(viewport.height));
      };
      fitViewport();
      viewport.addEventListener('resize', fitViewport);
      viewport.addEventListener('scroll', fitViewport);
      onCleanup(() => {
        viewport.removeEventListener('resize', fitViewport);
        viewport.removeEventListener('scroll', fitViewport);
      });
    });
  }

  protected toggle(): void {
    if (this.opened()) {
      this.close();
      return;
    }
    this.suggestions.set(this.router.url.startsWith('/empresa')
      ? [helpTopics.hiring, helpTopics.screening, helpTopics.messages]
      : [helpTopics.application, helpTopics.resumeAnalysis, helpTopics.tracking]);
    this.opened.set(true);
    afterNextRender(() => {
      this.closeButton()?.nativeElement.focus({ preventScroll: true });
      this.scrollToLatest();
    }, { injector: this.injector });
  }

  protected dismiss(event: Event): void {
    if (!this.opened()) return;
    event.stopPropagation();
    this.close();
  }

  protected close(restoreFocus = true): void {
    this.opened.set(false);
    this.keyboardInset.set(0);
    this.visualHeight.set(null);
    if (restoreFocus) afterNextRender(() => {
      if (!this.opened()) this.launcher()?.nativeElement.focus({ preventScroll: true });
    }, { injector: this.injector });
  }

  protected send(event: Event): void {
    event.preventDefault();
    const question = this.draft().trim();
    if (!question) return;

    const topic = findHelpTopic(question, this.lastTopic);
    const normalized = clean(question).replace(/[!?.]+$/g, '');
    if (topic) this.answer(question, topic, topic);
    else if (/^(?:oi|ola|opa|bom dia|boa tarde|boa noite)$/.test(normalized)) this.answer(question, welcome);
    else if (/^(?:obrigad[oa]|muito obrigad[oa]|valeu|agradeco)$/.test(normalized)) {
      this.answer(question, { answer: 'De nada! Se tiver outra dúvida sobre o EloPro, pode perguntar.' });
    } else this.answer(question, unknown);
  }

  protected choose(topic: HelpTopic): void {
    this.answer(topic.question, topic, topic);
    if (window.matchMedia('(pointer: fine)').matches) this.composer()?.nativeElement.focus({ preventScroll: true });
  }

  private answer(question: string, reply: HelpReply, topic?: HelpTopic): void {
    this.messages.update(messages => [...messages, { author: 'visitor', text: question }, { author: 'help', reply }]);
    this.draft.set('');
    const input = this.composer()?.nativeElement;
    if (input) input.value = '';
    if (topic) this.lastTopic = topic;
    afterNextRender(() => this.scrollToLatest(), { injector: this.injector });
  }

  private scrollToLatest(): void {
    const history = this.history()?.nativeElement;
    if (history) history.scrollTop = history.scrollHeight;
  }
}
