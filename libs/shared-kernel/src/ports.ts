import type { UserId } from './ids';
import type { MonotonicMs, UtcTimestamp } from './time';

/** Source of time. Domain code never reads the clock directly (ENG-TS-020). */
export interface Clock {
  /** Wall clock in UTC. Evidence of when something happened. */
  nowUtc(): UtcTimestamp;
  /** Monotonic clock. Only valid inside one runtime (BR-TMR-004). */
  monotonicNow(): MonotonicMs;
}

/** Source of unique identifiers. Domain code never generates identifiers directly. */
export interface IdGenerator {
  next(): string;
}

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/** Log context holds identifiers and counts only, never personal data or note content (ENG-SEC-040). */
export type LogContext = Readonly<Record<string, string | number | boolean>>;

export interface Logger {
  log(level: LogLevel, message: string, context?: LogContext): void;
}

export interface PortableRecord {
  readonly type: string;
  readonly id: string;
  readonly data: unknown;
}

/** Implemented by every module so identity can export and delete an owner's data (BR-DAT-003). */
export interface DataPortability {
  exportOwnerData(ownerId: UserId): Promise<readonly PortableRecord[]>;
  deleteOwnerData(ownerId: UserId): Promise<void>;
}
