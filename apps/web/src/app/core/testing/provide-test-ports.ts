import type { Provider } from '@angular/core';
import {
  MemoryLogger,
  SequentialIdGenerator,
  type IdGenerator,
  type Logger,
} from '@studioquest/shared-kernel';

import { ID_GENERATOR, LOGGER } from '../ports/app-ports';
import type { ThemeMode } from '../theme/theme-mode';
import { THEME_PREFERENCE_STORE, type ThemePreferenceStore } from '../theme/theme-preference-store';

/** An in-memory theme preference store for tests (ENG-ARC-007). */
export class MemoryThemePreferenceStore implements ThemePreferenceStore {
  public stored: ThemeMode | undefined;
  public writes = 0;

  public constructor(initial?: ThemeMode) {
    this.stored = initial;
  }

  public read(): ThemeMode | undefined {
    return this.stored;
  }

  public write(mode: ThemeMode): void {
    this.stored = mode;
    this.writes += 1;
  }
}

export interface TestPorts {
  readonly logger: MemoryLogger;
  readonly ids: SequentialIdGenerator;
  readonly themeStore: MemoryThemePreferenceStore;
  readonly providers: Provider[];
}

/** Deterministic fakes for the app ports, so component tests need no browser APIs. */
export function createTestPorts(initialTheme?: ThemeMode): TestPorts {
  const logger = new MemoryLogger();
  const ids = new SequentialIdGenerator('test');
  const themeStore = new MemoryThemePreferenceStore(initialTheme);
  const providers: Provider[] = [
    { provide: LOGGER, useValue: logger satisfies Logger },
    { provide: ID_GENERATOR, useValue: ids satisfies IdGenerator },
    { provide: THEME_PREFERENCE_STORE, useValue: themeStore },
  ];
  return { logger, ids, themeStore, providers };
}
