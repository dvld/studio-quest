import { InjectionToken } from '@angular/core';
import type { ThemeBrand } from './theme-brand';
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
  /** The stored brand, or undefined when none is stored or it cannot be read. */
  readBrand(): ThemeBrand | undefined;
  /** Stores the brand. A failure to store is not an error: the brand still applies. */
  writeBrand(brand: ThemeBrand): void;
}

export const THEME_PREFERENCE_STORE = new InjectionToken<ThemePreferenceStore>(
  'THEME_PREFERENCE_STORE',
);
