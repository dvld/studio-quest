import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { runtimeConfig } from './core/config/runtime-config.generated';
import { createThemeOptions } from './core/theme/theme-preset';

export const appConfig: ApplicationConfig = {
  providers: [
    // Zoneless change detection (ADR-0004). Angular 22 is zoneless by default; the explicit
    // provider keeps the intent visible and guards against a changed default.
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    // PrimeNG 22 under the PrimeUI Community License (ADR-0032). The key is generated into
    // runtime-config.generated.ts by tools/write-runtime-config.mjs and is never committed.
    providePrimeNG({
      license: runtimeConfig.primeLicenseKey,
      theme: createThemeOptions(),
    }),
  ],
};
