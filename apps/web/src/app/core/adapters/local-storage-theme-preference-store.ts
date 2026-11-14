import { isThemeMode, type ThemeMode } from '../theme/theme-mode';
import type { ThemePreferenceStore } from '../theme/theme-preference-store';

/** The one device-level key for the theme preference (ADR-0034). It holds `dark` or `light`. */
export const THEME_STORAGE_KEY = 'studioquest.theme';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

/**
 * Keeps the theme preference in localStorage. The preference is a device setting, not user data,
 * so it is not namespaced by user and is never synchronized. Storage can be missing or throw
 * (blocked storage, private modes), so every access is guarded.
 */
export class LocalStorageThemePreferenceStore implements ThemePreferenceStore {
  private readonly storage: StorageLike | undefined;

  public constructor(storage: StorageLike | undefined) {
    this.storage = storage;
  }

  public read(): ThemeMode | undefined {
    try {
      const value = this.storage?.getItem(THEME_STORAGE_KEY);
      return isThemeMode(value) ? value : undefined;
    } catch {
      return undefined;
    }
  }

  public write(mode: ThemeMode): void {
    try {
      this.storage?.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Storing the preference is best effort. The theme still applies for this session.
    }
  }
}

/** The browser's localStorage, or undefined when access is blocked. */
export function browserLocalStorage(): StorageLike | undefined {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
}
