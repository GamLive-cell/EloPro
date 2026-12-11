import { Component, input } from '@angular/core';

@Component({
  selector: 'elo-brand',
  template: `
    <span class="brand-lockup" [class.brand-on-dark]="inverse()">
      <span class="brand-mask"><img src="assets/elopro-oficial.png" width="1320" height="440" alt="EloPro"></span>
    </span>
  `,
  styles: `
    :host, .brand-lockup { display: flex; align-items: center; width: 100%; height: 100%; }
    /* Show the artwork inside the original PNG's transparent margins. */
    .brand-mask { position: relative; display: block; width: 100%; aspect-ratio: 1020 / 253; overflow: hidden; }
    .brand-mask img, .brand-on-dark .brand-mask::after { position: absolute; display: block; width: 129.411765%; left: -6.372549%; top: -35.968379%; }
    .brand-mask img { max-width: none; height: auto; }
    .brand-on-dark .brand-mask img { clip-path: polygon(0 0, 29% 0, 29% 100%, 55.5% 100%, 55.5% 0, 100% 0, 100% 100%, 0 100%); }
    .brand-on-dark .brand-mask::after {
      content: '';
      aspect-ratio: 3 / 1;
      background: url('/assets/elopro-oficial.png') center / 100% 100% no-repeat;
      clip-path: inset(0 44.5% 0 29%);
      filter: brightness(0) invert(1);
    }
  `,
})
export class SiteBrand {
  readonly inverse = input(false);
}
