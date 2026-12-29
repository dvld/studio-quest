/**
 * The pairs of colors the product relies on, each with the contrast limit it must meet
 * (ENG-A11Y-007). The catalog renders every pair as a sample, and the end-to-end tests read the
 * resolved colors from the page, in light and dark mode and in both brands. Class names are
 * written out in full so Tailwind generates them.
 */
export type PairKind = 'text' | 'border' | 'outline';

export interface ColorPair {
  readonly id: string;
  readonly label: string;
  readonly kind: PairKind;
  /** Classes that set the foreground (text, border or outline color) and the background. */
  readonly classes: string;
  /** 4.5 for text, 3 for interface components and focus indicators. */
  readonly minRatio: number;
}

export const COLOR_PAIRS: readonly ColorPair[] = [
  {
    id: 'text-on-page',
    label: 'Text on the page background',
    kind: 'text',
    classes: 'text-fg bg-page',
    minRatio: 4.5,
  },
  {
    id: 'muted-on-page',
    label: 'Muted text on the page background',
    kind: 'text',
    classes: 'text-fg-muted bg-page',
    minRatio: 4.5,
  },
  {
    id: 'text-on-content',
    label: 'Text on a content surface',
    kind: 'text',
    classes: 'text-fg bg-content',
    minRatio: 4.5,
  },
  {
    id: 'muted-on-content',
    label: 'Muted text on a content surface',
    kind: 'text',
    classes: 'text-fg-muted bg-content',
    minRatio: 4.5,
  },
  {
    id: 'primary-on-page',
    label: 'Primary color text (links) on the page background',
    kind: 'text',
    classes: 'text-primary bg-page',
    minRatio: 4.5,
  },
  {
    id: 'primary-on-content',
    label: 'Primary color text (links) on a content surface',
    kind: 'text',
    classes: 'text-primary bg-content',
    minRatio: 4.5,
  },
  {
    id: 'on-primary',
    label: 'Text on a primary button',
    kind: 'text',
    classes: 'text-primary-contrast bg-primary',
    minRatio: 4.5,
  },
  {
    id: 'on-primary-hover',
    label: 'Text on a primary button while hovered',
    kind: 'text',
    classes: 'text-primary-contrast bg-primary-emphasis',
    minRatio: 4.5,
  },
  {
    id: 'field-border',
    label: 'Form field border on a content surface',
    kind: 'border',
    classes: 'border-field-border bg-content border-2',
    minRatio: 3,
  },
  {
    id: 'focus-on-page',
    label: 'Focus indicator on the page background',
    kind: 'outline',
    classes: 'outline-primary bg-page outline-2',
    minRatio: 3,
  },
  {
    id: 'focus-on-content',
    label: 'Focus indicator on a content surface',
    kind: 'outline',
    classes: 'outline-primary bg-content outline-2',
    minRatio: 3,
  },
];
