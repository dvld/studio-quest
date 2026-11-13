import { describe, expect, it } from 'vitest';
import { TIERS, isTier } from './tiers';

describe('BR-ENT-002: tiers', () => {
  it('has Free, Pro and Studio', () => {
    expect(TIERS).toEqual(['free', 'pro', 'studio']);
  });

  it('recognises tiers and rejects anything else', () => {
    expect(isTier('pro')).toBe(true);
    expect(isTier('enterprise')).toBe(false);
    expect(isTier(null)).toBe(false);
  });
});
