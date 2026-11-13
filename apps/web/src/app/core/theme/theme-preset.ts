import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';

/**
 * Cascade layer order shared by Tailwind CSS 4 and PrimeNG (ENG-NG-054).
 * Keep it identical to the first statement in src/styles.css. `tools/css-check` fails the build
 * check when they differ.
 */
export const LAYER_ORDER = 'theme, base, primeui, components, utilities';

/** Class on the document element that selects the dark theme. Tailwind's `dark` variant uses it too. */
export const DARK_MODE_CLASS = 'app-dark';

/**
 * The application preset: Aura with the product palette. All colors are design tokens (ENG-NG-052).
 * The RPG-inspired branding is a later theme layer and must not change layout or contrast (ENG-NG-055).
 */
export const studioQuestPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{indigo.50}',
      100: '{indigo.100}',
      200: '{indigo.200}',
      300: '{indigo.300}',
      400: '{indigo.400}',
      500: '{indigo.500}',
      600: '{indigo.600}',
      700: '{indigo.700}',
      800: '{indigo.800}',
      900: '{indigo.900}',
      950: '{indigo.950}',
    },
  },
});

/** Theme options for `providePrimeNG`. */
export function createThemeOptions(): {
  readonly preset: typeof studioQuestPreset;
  readonly options: {
    readonly darkModeSelector: string;
    readonly cssLayer: { readonly name: string; readonly order: string };
  };
} {
  return {
    preset: studioQuestPreset,
    options: {
      darkModeSelector: `.${DARK_MODE_CLASS}`,
      cssLayer: { name: 'primeui', order: LAYER_ORDER },
    },
  };
}
