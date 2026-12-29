import type { Provider } from '@angular/core';
import {
  MemoryLogger,
  SequentialIdGenerator,
  type IdGenerator,
  type Logger,
} from '@studioquest/shared-kernel';

import { SwUpdate, type UnrecoverableStateEvent, type VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';

import { ID_GENERATOR, LOGGER, RELOAD_PAGE } from '../ports/app-ports';
import type { ThemeBrand } from '../theme/theme-brand';
import type { ThemeMode } from '../theme/theme-mode';
import { THEME_PREFERENCE_STORE, type ThemePreferenceStore } from '../theme/theme-preference-store';

/** An in-memory theme preference store for tests (ENG-ARC-007). */
export class MemoryThemePreferenceStore implements ThemePreferenceStore {
  public stored: ThemeMode | undefined;
  public writes = 0;
  public storedBrand: ThemeBrand | undefined;
  public brandWrites = 0;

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
  public readBrand(): ThemeBrand | undefined {
    return this.storedBrand;
  }
  public writeBrand(brand: ThemeBrand): void {
    this.storedBrand = brand;
    this.brandWrites += 1;
  }
}

/** A stand-in for the service worker update API. Tests push events through the subjects. */
export class FakeSwUpdate {
  public isEnabled = true;
  public readonly versionUpdates = new Subject<VersionEvent>();
  public readonly unrecoverable = new Subject<UnrecoverableStateEvent>();
  public activations = 0;

  public activateUpdate(): Promise<boolean> {
    this.activations += 1;
    return Promise.resolve(true);
  }
}

export interface TestPorts {
  readonly logger: MemoryLogger;
  readonly ids: SequentialIdGenerator;
  readonly themeStore: MemoryThemePreferenceStore;
  readonly swUpdate: FakeSwUpdate;
  /** How many times the page was asked to reload. */
  readonly reloads: { count: number };
  readonly providers: Provider[];
}

/** Deterministic fakes for the app ports, so component tests need no browser APIs. */
export function createTestPorts(initialTheme?: ThemeMode): TestPorts {
  const logger = new MemoryLogger();
  const ids = new SequentialIdGenerator('test');
  const themeStore = new MemoryThemePreferenceStore(initialTheme);
  const swUpdate = new FakeSwUpdate();
  const reloads = { count: 0 };
  const providers: Provider[] = [
    { provide: LOGGER, useValue: logger satisfies Logger },
    { provide: ID_GENERATOR, useValue: ids satisfies IdGenerator },
    { provide: THEME_PREFERENCE_STORE, useValue: themeStore },
    { provide: SwUpdate, useValue: swUpdate },
    {
      provide: RELOAD_PAGE,
      useValue: (): void => {
        reloads.count += 1;
      },
    },
  ];
  return { logger, ids, themeStore, swUpdate, reloads, providers };
}
