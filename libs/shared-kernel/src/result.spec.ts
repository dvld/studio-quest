import { describe, expect, it } from 'vitest';
import { err, ok } from './result';

describe('ENG-TS-013: Result', () => {
  it('carries a value on success', () => {
    const result = ok(42);
    expect(result).toEqual({ ok: true, value: 42 });
  });

  it('carries a typed error on failure', () => {
    const result = err('NOT_FOUND');
    expect(result).toEqual({ ok: false, error: 'NOT_FOUND' });
  });

  it('narrows on the ok discriminant', () => {
    const result = Math.sign(1) > 0 ? ok('value') : err('failure');
    expect(result.ok ? result.value : result.error).toBe('value');
  });
});
