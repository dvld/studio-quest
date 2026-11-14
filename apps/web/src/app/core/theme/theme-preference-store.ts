import { InjectionToken } from '@angular/core';

import type { ThemeMode } from './theme-mode';

/**
 * Where the color theme preference lives on this device. The browser implementation is in
 * core/adapters and is bound in app.config.ts.
 */
export interface ThemePreferenceStore {
  /** The stored preference, or undefined when none is stored or it cannot be read. */
  read(): ThemeMode | undefined;
  /** Stores the preference. A failure to store is not an error: the theme still applies. */
  write(mode: ThemeMode): void;
}

export const THEME_PREFERENCE_STORE = new InjectionToken<ThemePreferenceStore>(
  'THEME_PREFERENCE_STORE',
);
