import { describe, expect, it } from 'vitest';
import { durationMs, monotonicMs, utcFromEpochMs, utcTimestamp } from './time';

describe('ENG-TS-019: time types', () => {
  it('accepts UTC timestamps with and without milliseconds', () => {
    expect(utcTimestamp('2026-11-12T10:00:00Z').ok).toBe(true);
    expect(utcTimestamp('2026-11-12T10:00:00.123Z').ok).toBe(true);
  });

  it.each(['', 'yesterday', '2026-11-12', '2026-11-12T10:00:00', '2026-11-12T10:00:00+01:00'])(
    'rejects %j as a UTC timestamp',
    (raw) => {
      expect(utcTimestamp(raw)).toEqual({ ok: false, error: 'INVALID_TIMESTAMP' });
    },
  );

  it('rejects a well-formed but impossible date', () => {
    expect(utcTimestamp('2026-13-45T25:61:61Z')).toEqual({ ok: false, error: 'INVALID_TIMESTAMP' });
  });

  it('accepts zero and positive monotonic readings and durations', () => {
    expect(monotonicMs(0).ok).toBe(true);
    expect(durationMs(1500).ok).toBe(true);
  });

  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])('rejects %s as a duration', (raw) => {
    expect(durationMs(raw)).toEqual({ ok: false, error: 'INVALID_NUMBER' });
    expect(monotonicMs(raw)).toEqual({ ok: false, error: 'INVALID_NUMBER' });
  });

  it('builds a valid UTC timestamp from epoch milliseconds', () => {
    const timestamp = utcFromEpochMs(Date.UTC(2026, 10, 12, 10, 0, 0));
    expect(timestamp).toBe('2026-11-12T10:00:00.000Z');
    expect(utcTimestamp(timestamp).ok).toBe(true);
  });
});
