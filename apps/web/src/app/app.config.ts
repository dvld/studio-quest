import {
  type ApplicationConfig,
  ErrorHandler,
  isDevMode,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { TitleStrategy, provideRouter, withComponentInputBinding } from '@angular/router';
import { providePrimeNG } from 'primeng/config';

import { routes } from './app.routes';
import { ConsoleLogger } from './core/adapters/console-logger';
import { CryptoIdGenerator } from './core/adapters/crypto-id-generator';
import {
  LocalStorageThemePreferenceStore,
  browserLocalStorage,
} from './core/adapters/local-storage-theme-preference-store';
import { runtimeConfig } from './core/config/runtime-config.generated';
import { AppErrorHandler } from './core/errors/app-error-handler';
import { ID_GENERATOR, LOGGER, RELOAD_PAGE } from './core/ports/app-ports';
import { PageTitleStrategy } from './core/shell/page-title-strategy';
import { THEME_PREFERENCE_STORE } from './core/theme/theme-preference-store';
import { createThemeOptions } from './core/theme/theme-preset';

/** The composition root: the only place that binds ports to browser adapters (ENG-ARC-009). */
export const appConfig: ApplicationConfig = {
  providers: [
    // Zoneless change detection (ADR-0004). Angular 22 is zoneless by default; the explicit
    // provider keeps the intent visible and guards against a changed default.
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding()),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    { provide: ErrorHandler, useClass: AppErrorHandler },
    { provide: LOGGER, useFactory: () => new ConsoleLogger() },
    { provide: ID_GENERATOR, useFactory: () => new CryptoIdGenerator() },
    {
      provide: RELOAD_PAGE,
      useFactory: () => (): void => {
        globalThis.location.reload();
      },
    },
    // The service worker caches the application shell and static assets only (ADR-0026,
    // ENG-NG-063). It is off in development so it never serves stale files while coding.
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerImmediately',
    }),
    {
      provide: THEME_PREFERENCE_STORE,
      useFactory: () => new LocalStorageThemePreferenceStore(browserLocalStorage()),
    },
    // PrimeNG 22 under the PrimeUI Community License (ADR-0032). The key is generated into
    // runtime-config.generated.ts by tools/write-runtime-config.mjs and is never committed.
    providePrimeNG({
      license: runtimeConfig.primeLicenseKey,
      theme: createThemeOptions(),
    }),
  ],
};
