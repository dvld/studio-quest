import { describe, expect, it } from 'vitest';
import { ERROR_CODES, isErrorCode } from './errors';

describe('ENG-BE-010: typed error codes', () => {
  it('lists the eight codes of the API contract', () => {
    expect([...ERROR_CODES].sort()).toEqual(
      [
        'ACTIVE_TIMER_EXISTS',
        'CAPABILITY_NOT_ALLOWED',
        'DUPLICATE_OPERATION',
        'ENTITLEMENT_EXCEEDED',
        'FORBIDDEN',
        'NOT_FOUND',
        'STALE_VERSION',
        'VALIDATION_FAILED',
      ].sort(),
    );
  });

  it('recognises codes and rejects anything else', () => {
    expect(isErrorCode('STALE_VERSION')).toBe(true);
    expect(isErrorCode('stale_version')).toBe(false);
    expect(isErrorCode(42)).toBe(false);
  });
});
