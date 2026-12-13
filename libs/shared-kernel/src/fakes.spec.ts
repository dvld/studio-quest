import { describe, expect, it } from 'vitest';
import { FakeClock, MemoryLogger, SequentialIdGenerator } from './fakes';

describe('ENG-ARC-007: in-memory ports', () => {
  it('FakeClock advances wall and monotonic time together', () => {
    const clock = new FakeClock(Date.UTC(2026, 10, 12, 10, 0, 0), 100);
    clock.advance(1500);
    expect(clock.nowUtc()).toBe('2026-11-12T10:00:01.500Z');
    expect(clock.monotonicNow()).toBe(1600);
  });

  it('BR-TMR-004: a wall clock jump does not move the monotonic clock', () => {
    const clock = new FakeClock(Date.UTC(2026, 10, 12, 10, 0, 0), 0);
    clock.advance(1000);
    clock.jumpWallClockTo(Date.UTC(2026, 10, 12, 8, 0, 0));
    expect(clock.nowUtc()).toBe('2026-11-12T08:00:00.000Z');
    expect(clock.monotonicNow()).toBe(1000);
  });

  it('BR-TMR-004: a new runtime restarts the monotonic clock', () => {
    const clock = new FakeClock();
    clock.advance(5000);
    clock.restartRuntime();
    expect(clock.monotonicNow()).toBe(0);
  });

  it('FakeClock has a default start time', () => {
    expect(new FakeClock().nowUtc()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('FakeClock rejects negative or non-finite input', () => {
    expect(() => new FakeClock(0, -1)).toThrow(RangeError);
    expect(() => {
      new FakeClock().advance(-1);
    }).toThrow(RangeError);
    expect(() => {
      new FakeClock().advance(Number.NaN);
    }).toThrow(RangeError);
  });

  it('SequentialIdGenerator returns predictable identifiers', () => {
    const ids = new SequentialIdGenerator('op');
    expect([ids.next(), ids.next()]).toEqual(['op-1', 'op-2']);
    expect(new SequentialIdGenerator().next()).toBe('id-1');
  });

  it('MemoryLogger records entries with and without context', () => {
    const logger = new MemoryLogger();
    logger.log('info', 'started');
    logger.log('warn', 'slow', { durationMs: 1200 });
    expect(logger.entries).toEqual([
      { level: 'info', message: 'started' },
      { level: 'warn', message: 'slow', context: { durationMs: 1200 } },
    ]);
  });

  it('MemoryLogger returns a copy of its entries', () => {
    const logger = new MemoryLogger();
    logger.log('debug', 'one');
    const snapshot = logger.entries;
    logger.log('debug', 'two');
    expect(snapshot).toHaveLength(1);
    expect(logger.entries).toHaveLength(2);
  });
});
