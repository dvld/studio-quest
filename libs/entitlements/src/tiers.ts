/** Subscription tiers (docs/product/tiers.md). */
export const TIERS = ['free', 'pro', 'studio'] as const;

export type Tier = (typeof TIERS)[number];

export function isTier(value: unknown): value is Tier {
  return TIERS.some((tier) => tier === value);
}
