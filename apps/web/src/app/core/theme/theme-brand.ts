/**
 * The brand layer sits on top of the light and dark mode (ENG-NG-055). `standard` is the
 * professional default. `themed` is the RPG-inspired variant. It changes the primary palette
 * only: no layout, spacing, type or contrast rule depends on the brand, and every pair of
 * colors in both brands meets the contrast limits (ENG-A11Y-007). RPG vocabulary belongs in the
 * interface text, never in these names.
 */
export const THEME_BRANDS = ['standard', 'themed'] as const;
export type ThemeBrand = (typeof THEME_BRANDS)[number];
export const DEFAULT_THEME_BRAND: ThemeBrand = 'standard';
export function isThemeBrand(value: unknown): value is ThemeBrand {
  return THEME_BRANDS.some((brand) => brand === value);
}
