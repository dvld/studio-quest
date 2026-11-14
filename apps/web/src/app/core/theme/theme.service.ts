import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

import { DEFAULT_THEME_MODE, type ThemeMode } from './theme-mode';
import { THEME_PREFERENCE_STORE } from './theme-preference-store';
import { DARK_MODE_CLASS } from './theme-preset';

/**
 * Holds the color theme, applies it to the document and remembers the choice on this device.
 * Dark is the default (decision D-09, ADR-0034).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly store = inject(THEME_PREFERENCE_STORE);
  private readonly currentMode = signal<ThemeMode>(this.store.read() ?? DEFAULT_THEME_MODE);

  public readonly mode = this.currentMode.asReadonly();
  public readonly isDark = computed(() => this.currentMode() === 'dark');

  public constructor() {
    this.apply(this.currentMode());
  }

  public setMode(mode: ThemeMode): void {
    this.currentMode.set(mode);
    this.apply(mode);
    this.store.write(mode);
  }

  public toggle(): void {
    this.setMode(this.currentMode() === 'dark' ? 'light' : 'dark');
  }

  private apply(mode: ThemeMode): void {
    this.document.documentElement.classList.toggle(DARK_MODE_CLASS, mode === 'dark');
  }
}
