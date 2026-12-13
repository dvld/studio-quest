import { TASK_STATES } from '@studioquest/workflow-engine';
import { TIMER_EVENT_TYPES } from '@studioquest/time-tracking';
import { describe, expect, it } from 'vitest';
import { MEASURE_KINDS, isMeasureKind } from './measures';

describe('BR-ANA-001: measures', () => {
  it('has three distinct measures', () => {
    expect(MEASURE_KINDS).toEqual([
      'time_efficiency',
      'workflow_consistency',
      'repeated_task_revisions',
    ]);
  });

  it('recognises measures and rejects anything else', () => {
    expect(isMeasureKind('time_efficiency')).toBe(true);
    expect(isMeasureKind('productivity_score')).toBe(false);
  });
});

describe('ENG-ARC-001: allowed library edges', () => {
  it('can use values from the libraries it may import', () => {
    expect(TASK_STATES).toContain('complete');
    expect(TIMER_EVENT_TYPES).toContain('stop');
  });
});
