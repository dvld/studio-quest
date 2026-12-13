import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { parseUnknown } from './validation';

const payloadSchema = v.object({
  eventId: v.pipe(v.string(), v.minLength(1)),
  sequence: v.pipe(v.number(), v.integer(), v.minValue(0)),
  tags: v.array(v.string()),
});

describe('ENG-TS-012: boundary validation', () => {
  it('returns the typed value for valid input', () => {
    const result = parseUnknown(payloadSchema, { eventId: 'e1', sequence: 3, tags: ['a'] });
    expect(result).toEqual({ ok: true, value: { eventId: 'e1', sequence: 3, tags: ['a'] } });
  });

  it('returns issues with their paths for invalid input', () => {
    const result = parseUnknown(payloadSchema, { eventId: '', sequence: -1, tags: [1] });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      const paths = result.error.map((issue) => issue.path).sort();
      expect(paths).toEqual(['eventId', 'sequence', 'tags.0']);
      expect(result.error.every((issue) => issue.message.length > 0)).toBe(true);
    }
  });

  it('rejects input that is not an object at the root', () => {
    const result = parseUnknown(payloadSchema, 'not an object');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error[0]?.path).toBe('');
    }
  });

  it('rejects a missing value instead of passing undefined through', () => {
    expect(parseUnknown(payloadSchema, undefined).ok).toBe(false);
  });
});
