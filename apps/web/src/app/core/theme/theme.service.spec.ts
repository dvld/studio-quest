import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { DARK_MODE_CLASS, LAYER_ORDER, createThemeOptions } from './theme-preset';
import { ThemeService } from './theme.service';

describe('ENG-NG-055: theme service', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.classList.remove(DARK_MODE_CLASS);
  });

  it('starts in dark mode and marks the document (decision D-09)', () => {
    const theme = TestBed.inject(ThemeService);
    expect(theme.mode()).toBe('dark');
    expect(theme.isDark()).toBe(true);
    expect(TestBed.inject(DOCUMENT).documentElement.classList.contains(DARK_MODE_CLASS)).toBe(true);
  });

  it('switches to light and back without a reload', () => {
    const theme = TestBed.inject(ThemeService);
    const root = TestBed.inject(DOCUMENT).documentElement;
    theme.setMode('light');
    expect(theme.mode()).toBe('light');
    expect(root.classList.contains(DARK_MODE_CLASS)).toBe(false);
    theme.toggle();
    expect(theme.mode()).toBe('dark');
    expect(root.classList.contains(DARK_MODE_CLASS)).toBe(true);
  });
});

describe('ENG-NG-054: theme options', () => {
  it('uses the shared dark selector and the cascade layer order', () => {
    const { options } = createThemeOptions();
    expect(options.darkModeSelector).toBe(`.${DARK_MODE_CLASS}`);
    expect(options.cssLayer.order).toBe(LAYER_ORDER);
    expect(LAYER_ORDER.split(', ').slice(-1)[0]).toBe('utilities');
  });

  it('orders the PrimeNG layer before the Tailwind utilities layer', () => {
    const layers = LAYER_ORDER.split(', ');
    expect(layers.indexOf('primeui')).toBeGreaterThan(layers.indexOf('base'));
    expect(layers.indexOf('primeui')).toBeLessThan(layers.indexOf('utilities'));
  });
});
