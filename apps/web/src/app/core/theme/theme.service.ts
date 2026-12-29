import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { PrimeNG } from 'primeng/config';
import { DEFAULT_THEME_BRAND, type ThemeBrand } from './theme-brand';
import { DEFAULT_THEME_MODE, type ThemeMode } from './theme-mode';
import { THEME_PREFERENCE_STORE } from './theme-preference-store';
import { DARK_MODE_CLASS, createThemeOptions } from './theme-preset';

/** Attribute on the document element that names the brand, for styles and tests. */
export const BRAND_ATTRIBUTE = 'data-brand';

/**
 * Holds the color theme and the brand, applies them to the document and remembers the choices on
 * this device. Dark is the default mode (decision D-09, ADR-0034). The brand changes the primary
 * palette only (ENG-NG-055).
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly store = inject(THEME_PREFERENCE_STORE);
  private readonly primeng = inject(PrimeNG);
  private readonly currentMode = signal<ThemeMode>(this.store.read() ?? DEFAULT_THEME_MODE);
  private readonly currentBrand = signal<ThemeBrand>(this.store.readBrand() ?? DEFAULT_THEME_BRAND);

  public readonly mode = this.currentMode.asReadonly();
  public readonly isDark = computed(() => this.currentMode() === 'dark');
  public readonly brand = this.currentBrand.asReadonly();

  public constructor() {
    this.apply(this.currentMode());
    this.applyBrand(this.currentBrand(), false);
  }

  public setMode(mode: ThemeMode): void {
    this.currentMode.set(mode);
    this.apply(mode);
    this.store.write(mode);
  }

  public toggle(): void {
    this.setMode(this.currentMode() === 'dark' ? 'light' : 'dark');
  }

  public setBrand(brand: ThemeBrand): void {
    this.currentBrand.set(brand);
    this.applyBrand(brand, true);
    this.store.writeBrand(brand);
  }

  private apply(mode: ThemeMode): void {
    this.document.documentElement.classList.toggle(DARK_MODE_CLASS, mode === 'dark');
  }

  /**
   * The application starts with the standard preset, so starting in `standard` changes nothing.
   * Any other start, and every later change, gives PrimeNG the preset of the brand.
   */
  private applyBrand(brand: ThemeBrand, isChange: boolean): void {
    this.document.documentElement.setAttribute(BRAND_ATTRIBUTE, brand);
    if (isChange || brand !== DEFAULT_THEME_BRAND) {
      this.primeng.setConfig({ theme: createThemeOptions(brand) });
    }
  }
}
