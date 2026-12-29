import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { providePrimeNG } from 'primeng/config';
import {
  LocalStorageThemePreferenceStore,
  browserLocalStorage,
} from '../app/core/adapters/local-storage-theme-preference-store';
import { runtimeConfig } from '../app/core/config/runtime-config.generated';
import { THEME_PREFERENCE_STORE } from '../app/core/theme/theme-preference-store';
import { createThemeOptions } from '../app/core/theme/theme-preset';
import { catalogRoutes } from './catalog.routes';

/** The same zoneless, theme and PrimeNG setup as the application. */
export const catalogConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(catalogRoutes),
    {
      provide: THEME_PREFERENCE_STORE,
      useFactory: () => new LocalStorageThemePreferenceStore(browserLocalStorage()),
    },
    providePrimeNG({ license: runtimeConfig.primeLicenseKey, theme: createThemeOptions() }),
  ],
};
