import { Component, Injectable, inject, signal } from '@angular/core';
import { SiteBrand } from './site-brand';

@Injectable({ providedIn: 'root' })
export class OpeningAnimation {
  private sequence = 0;
  private readonly runs = signal<readonly number[]>([]);
  readonly active = this.runs.asReadonly();

  play(oncePerSession = false): void {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (oncePerSession) {
      try {
        if (sessionStorage.getItem('elopro-opening')) return;
        sessionStorage.setItem('elopro-opening', 'seen');
      } catch { return; }
    }
    this.runs.set([++this.sequence]);
  }

  finish(run: number, event: Event): void {
    if (event.target === event.currentTarget && this.runs()[0] === run) this.runs.set([]);
  }
}

@Component({
  selector: 'elo-brand-opening',
  imports: [SiteBrand],
  template: `
    @for (run of animation.active(); track run) {
      <div class="opening" aria-hidden="true" (animationend)="animation.finish(run, $event)" (animationcancel)="animation.finish(run, $event)">
        <div class="opening-mark"><elo-brand /></div>
        <span class="opening-line"></span>
      </div>
    }
  `,
  styles: `
    .opening { position: fixed; inset: 0; z-index: 30; display: grid; place-content: center; justify-items: center; gap: 22px; background: #f5f8fc; pointer-events: none; animation: fade-opening 740ms ease-in both; }
    .opening-mark { width: min(235px, 60vw); animation: settle-mark 530ms ease-out both; }
    .opening-line { width: 52px; height: 2px; background: #0c9386; transform-origin: left; animation: draw-line 470ms ease-out both; }
    @keyframes settle-mark { from { opacity: .25; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
    @keyframes draw-line { from { transform: scaleX(.1); } to { transform: scaleX(1); } }
    @keyframes fade-opening { 0%, 58% { opacity: 1; } 100% { opacity: 0; visibility: hidden; } }
    @media (prefers-reduced-motion: reduce) { .opening { display: none; } }
  `,
})
export class BrandOpening {
  protected readonly animation = inject(OpeningAnimation);
}
