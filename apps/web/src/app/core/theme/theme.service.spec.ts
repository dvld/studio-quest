import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { createTestPorts } from '../testing/provide-test-ports';
import { DARK_MODE_CLASS, LAYER_ORDER, createThemeOptions } from './theme-preset';
import { ThemeService } from './theme.service';
import type { ThemeMode } from './theme-mode';

function configure(stored?: ThemeMode) {
  const ports = createTestPorts(stored);
  TestBed.configureTestingModule({ providers: ports.providers });
  return ports;
}

describe('ENG-NG-055: theme service', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.classList.remove(DARK_MODE_CLASS);
  });

  it('D-09: starts in dark mode when nothing is stored, and marks the document', () => {
    configure();
    const theme = TestBed.inject(ThemeService);
    expect(theme.mode()).toBe('dark');
    expect(theme.isDark()).toBe(true);
    expect(TestBed.inject(DOCUMENT).documentElement.classList.contains(DARK_MODE_CLASS)).toBe(true);
  });

  it('D-09: restores a stored light preference before the first render', () => {
    configure('light');
    const theme = TestBed.inject(ThemeService);
    expect(theme.mode()).toBe('light');
    expect(document.documentElement.classList.contains(DARK_MODE_CLASS)).toBe(false);
  });

  it('D-09: switches theme and remembers the choice on this device', () => {
    const ports = configure();
    const theme = TestBed.inject(ThemeService);
    theme.setMode('light');
    expect(ports.themeStore.stored).toBe('light');
    expect(document.documentElement.classList.contains(DARK_MODE_CLASS)).toBe(false);
    theme.toggle();
    expect(theme.mode()).toBe('dark');
    expect(ports.themeStore.stored).toBe('dark');
    expect(ports.themeStore.writes).toBe(2);
    expect(document.documentElement.classList.contains(DARK_MODE_CLASS)).toBe(true);
  });

  it('does not write to storage just by starting', () => {
    const ports = configure();
    TestBed.inject(ThemeService);
    expect(ports.themeStore.writes).toBe(0);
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

describe('ENG-NG-055: theme brand', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    document.documentElement.removeAttribute('data-brand');
  });

  it('starts in the standard brand and marks the document', () => {
    const ports = configure();
    const theme = TestBed.inject(ThemeService);
    expect(theme.brand()).toBe('standard');
    expect(document.documentElement.getAttribute('data-brand')).toBe('standard');
    expect(ports.themeStore.brandWrites).toBe(0);
  });

  it('switches brand, marks the document and remembers the choice', () => {
    const ports = configure();
    const theme = TestBed.inject(ThemeService);
    theme.setBrand('themed');
    expect(theme.brand()).toBe('themed');
    expect(document.documentElement.getAttribute('data-brand')).toBe('themed');
    expect(ports.themeStore.storedBrand).toBe('themed');
    theme.setBrand('standard');
    expect(document.documentElement.getAttribute('data-brand')).toBe('standard');
    expect(ports.themeStore.brandWrites).toBe(2);
  });

  it('restores a stored brand and keeps the mode independent of it', () => {
    const ports = configure('light');
    ports.themeStore.storedBrand = 'themed';
    const theme = TestBed.inject(ThemeService);
    expect(theme.brand()).toBe('themed');
    expect(theme.mode()).toBe('light');
    theme.toggle();
    expect(theme.brand()).toBe('themed');
  });
});
