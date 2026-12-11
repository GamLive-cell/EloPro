import { provideHttpClient } from '@angular/common/http';
import { Component } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { RouterOutlet, provideRouter, withInMemoryScrolling } from '@angular/router';
import { HelpChat } from './app/help-chat';
import { BrandOpening } from './app/brand-opening';
import { routes } from './app/routes';

@Component({
  selector: 'elo-root',
  imports: [RouterOutlet, HelpChat, BrandOpening],
  template: `
    <router-outlet />
    <elo-help-chat />
    <elo-brand-opening />
  `,
})
class App {}

bootstrapApplication(App, {
  providers: [
    provideHttpClient(),
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' })),
  ],
}).catch((error: unknown) => console.error('Falha ao iniciar o EloPro', error));
