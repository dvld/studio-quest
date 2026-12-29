import Aura from '@primeuix/themes/aura';
import { definePreset } from '@primeuix/themes';
import type { ThemeBrand } from './theme-brand';

/**
 * Cascade layer order shared by Tailwind CSS 4 and PrimeNG (ENG-NG-054).
 * Keep it identical to the first statement in src/styles.css. `tools/css-check` fails the build
 * check when they differ.
 */
export const LAYER_ORDER = 'theme, base, primeui, components, utilities';

/** Class on the document element that selects the dark theme. Tailwind's `dark` variant uses it too. */
export const DARK_MODE_CLASS = 'app-dark';

/** The primary palette of the `standard` brand: the indigo ramp. */
export const STANDARD_PRIMARY_PALETTE = {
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
} as const;

/**
 * The primary palette of the `themed` brand: a gold and bronze ramp (ENG-NG-055). Step 600 is the
 * primary color in light mode (white text on it) and step 400 in dark mode (dark text on it). The
 * catalog tests every pair against the contrast limits (ENG-A11Y-007).
 */
export const THEMED_PRIMARY_PALETTE = {
  50: '#fffbeb',
  100: '#fef3c7',
  200: '#fde68a',
  300: '#fcd34d',
  400: '#fbbf24',
  500: '#d97706',
  600: '#b45309',
  700: '#92400e',
  800: '#78350f',
  900: '#5f2c0c',
  950: '#451a03',
} as const;

/**
 * Token adjustments shared by every brand. They exist because the catalog measured Aura's
 * defaults against ENG-A11Y-007 and two failed:
 * - In light mode the primary color is step 500, which is 4.47 to 1 against white for the
 *   indigo ramp. Step 600 is used instead, with the hover and active steps moved down one.
 * - The form field border is 1.48 to 1 (light) and 2.29 to 1 (dark) against its surface, under
 *   the 3 to 1 that WCAG 1.4.11 asks for. Surface 500 meets it in both modes.
 */
const SHARED_TOKENS = {
  semantic: {
    colorScheme: {
      light: {
        primary: {
          color: '{primary.600}',
          contrastColor: '#ffffff',
          hoverColor: '{primary.700}',
          activeColor: '{primary.800}',
        },
        formField: {
          borderColor: '{surface.500}',
          hoverBorderColor: '{surface.600}',
        },
      },
      dark: {
        primary: {
          color: '{primary.400}',
          contrastColor: '{surface.900}',
          hoverColor: '{primary.300}',
          activeColor: '{primary.200}',
        },
        formField: {
          borderColor: '{surface.500}',
          hoverBorderColor: '{surface.400}',
        },
      },
    },
  },
} as const;

/** The application preset for a brand: Aura, the shared token fixes and the brand's palette. */
export function createPreset(brand: ThemeBrand) {
  const palette = brand === 'themed' ? THEMED_PRIMARY_PALETTE : STANDARD_PRIMARY_PALETTE;
  return definePreset(Aura, SHARED_TOKENS, { semantic: { primary: palette } });
}

/** The preset the application starts with. */
export const studioQuestPreset = createPreset('standard');

/** Theme options for `providePrimeNG`. */
export function createThemeOptions(brand: ThemeBrand = 'standard'): {
  readonly preset: typeof studioQuestPreset;
  readonly options: {
    readonly darkModeSelector: string;
    readonly cssLayer: { readonly name: string; readonly order: string };
  };
} {
  return {
    preset: brand === 'standard' ? studioQuestPreset : createPreset(brand),
    options: {
      darkModeSelector: `.${DARK_MODE_CLASS}`,
      cssLayer: { name: 'primeui', order: LAYER_ORDER },
    },
  };
}
