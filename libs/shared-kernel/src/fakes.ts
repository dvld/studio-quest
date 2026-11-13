import type { Clock, IdGenerator, LogContext, LogLevel, Logger } from './ports';
import { utcFromEpochMs, type MonotonicMs, type UtcTimestamp } from './time';

function assertNonNegative(value: number, name: string): void {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(name + ' needs a non-negative number');
  }
}

/** In-memory Clock for tests (ENG-ARC-007, ENG-TST-004). */
export class FakeClock implements Clock {
  #wallEpochMs: number;
  #monotonic: number;

  constructor(startEpochMs: number = Date.UTC(2026, 0, 1), startMonotonicMs = 0) {
    assertNonNegative(startMonotonicMs, 'startMonotonicMs');
    this.#wallEpochMs = startEpochMs;
    this.#monotonic = startMonotonicMs;
  }

  nowUtc(): UtcTimestamp {
    return utcFromEpochMs(this.#wallEpochMs);
  }

  monotonicNow(): MonotonicMs {
    // Valid by construction: the value is checked in the constructor and in advance().
    return this.#monotonic as MonotonicMs;
  }

  /** Moves both clocks forward, as in an uninterrupted runtime. */
  advance(ms: number): void {
    assertNonNegative(ms, 'advance()');
    this.#wallEpochMs += ms;
    this.#monotonic += ms;
  }

  /** Changes only the wall clock, as when the user or the operating system sets the time. */
  jumpWallClockTo(epochMs: number): void {
    this.#wallEpochMs = epochMs;
  }

  /** Starts a new runtime: the monotonic reading restarts from zero (BR-TMR-004). */
  restartRuntime(): void {
    this.#monotonic = 0;
  }
}

/** In-memory IdGenerator that returns prefix-1, prefix-2 and so on. */
export class SequentialIdGenerator implements IdGenerator {
  readonly #prefix: string;
  #count = 0;

  constructor(prefix = 'id') {
    this.#prefix = prefix;
  }

  next(): string {
    this.#count += 1;
    return this.#prefix + '-' + String(this.#count);
  }
}

export interface LogEntry {
  readonly level: LogLevel;
  readonly message: string;
  readonly context?: LogContext;
}

/** In-memory Logger that records entries for assertions. */
export class MemoryLogger implements Logger {
  readonly #entries: LogEntry[] = [];

  log(level: LogLevel, message: string, context?: LogContext): void {
    this.#entries.push(context === undefined ? { level, message } : { level, message, context });
  }

  get entries(): readonly LogEntry[] {
    return [...this.#entries];
  }
}
