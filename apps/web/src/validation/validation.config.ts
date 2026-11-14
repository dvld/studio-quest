import {
  type ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { providePrimeNG } from 'primeng/config';

import {
  LocalStorageThemePreferenceStore,
  browserLocalStorage,
} from '../app/core/adapters/local-storage-theme-preference-store';
import { runtimeConfig } from '../app/core/config/runtime-config.generated';
import { THEME_PREFERENCE_STORE } from '../app/core/theme/theme-preference-store';
import { createThemeOptions } from '../app/core/theme/theme-preset';
import { validationRoutes } from './validation.routes';

/** The same zoneless, theme and PrimeNG setup as the application, plus the services the cases use. */
export const validationConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(validationRoutes),
    {
      provide: THEME_PREFERENCE_STORE,
      useFactory: () => new LocalStorageThemePreferenceStore(browserLocalStorage()),
    },
    MessageService,
    ConfirmationService,
    providePrimeNG({ license: runtimeConfig.primeLicenseKey, theme: createThemeOptions() }),
  ],
};
