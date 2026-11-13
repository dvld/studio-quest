import type { Brand } from './brand';
import { err, ok, type Result } from './result';

/** A wall-clock instant in UTC, as an ISO 8601 string ending in Z (BR-TMR-003). */
export type UtcTimestamp = Brand<string, 'UtcTimestamp'>;
/** A reading of a monotonic clock. Only comparable inside one runtime (BR-TMR-004). */
export type MonotonicMs = Brand<number, 'MonotonicMs'>;
/** A length of time in milliseconds. */
export type DurationMs = Brand<number, 'DurationMs'>;

export type TimeError = 'INVALID_TIMESTAMP' | 'INVALID_NUMBER';

const UTC_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;

export function utcTimestamp(raw: string): Result<UtcTimestamp, TimeError> {
  if (!UTC_PATTERN.test(raw) || Number.isNaN(Date.parse(raw))) {
    return err('INVALID_TIMESTAMP');
  }
  return ok(raw as UtcTimestamp);
}

function nonNegative<TNumber extends number>(raw: number): Result<TNumber, TimeError> {
  if (!Number.isFinite(raw) || raw < 0) {
    return err('INVALID_NUMBER');
  }
  return ok(raw as TNumber);
}

export function monotonicMs(raw: number): Result<MonotonicMs, TimeError> {
  return nonNegative<MonotonicMs>(raw);
}

export function durationMs(raw: number): Result<DurationMs, TimeError> {
  return nonNegative<DurationMs>(raw);
}

/** Builds a timestamp from epoch milliseconds. Valid by construction. */
export function utcFromEpochMs(epochMs: number): UtcTimestamp {
  return new Date(epochMs).toISOString() as UtcTimestamp;
}
