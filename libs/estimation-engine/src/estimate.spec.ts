import { describe, expect, it } from 'vitest';
import { ESTIMATE_DETAILS, isEstimateDetail } from './estimate';

describe('BR-EST-006: estimate detail', () => {
  it('has basic and full', () => {
    expect(ESTIMATE_DETAILS).toEqual(['basic', 'full']);
  });

  it('recognises details and rejects anything else', () => {
    expect(isEstimateDetail('full')).toBe(true);
    expect(isEstimateDetail('partial')).toBe(false);
  });
});
