import { describe, expect, it } from 'vitest';
import { TIMER_EVENT_TYPES, isTimerEventType } from './events';

describe('BR-TMR-002: timer event types', () => {
  it('includes start, pause, resume and stop', () => {
    expect(TIMER_EVENT_TYPES.slice(0, 4)).toEqual(['start', 'pause', 'resume', 'stop']);
  });

  it('BR-REC-008, BR-TMR-013: includes recovery, adoption and adjustment events', () => {
    expect(TIMER_EVENT_TYPES.slice(4)).toEqual(['recover', 'adopt', 'adjust']);
  });

  it('recognises types and rejects anything else', () => {
    expect(isTimerEventType('adjust')).toBe(true);
    expect(isTimerEventType('delete')).toBe(false);
    expect(isTimerEventType(undefined)).toBe(false);
  });
});
