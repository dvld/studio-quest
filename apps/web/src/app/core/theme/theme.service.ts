import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';

import { DARK_MODE_CLASS } from './theme-preset';

export type ThemeMode = 'dark' | 'light';

/**
 * Holds the color theme and applies it to the document. Dark is the default (decision D-09).
 * Persisting the preference is added with the application shell.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly currentMode = signal<ThemeMode>('dark');

  public readonly mode = this.currentMode.asReadonly();
  public readonly isDark = computed(() => this.currentMode() === 'dark');

  public constructor() {
    this.apply('dark');
  }

  public setMode(mode: ThemeMode): void {
    this.currentMode.set(mode);
    this.apply(mode);
  }

  public toggle(): void {
    this.setMode(this.currentMode() === 'dark' ? 'light' : 'dark');
  }

  private apply(mode: ThemeMode): void {
    this.document.documentElement.classList.toggle(DARK_MODE_CLASS, mode === 'dark');
  }
}
