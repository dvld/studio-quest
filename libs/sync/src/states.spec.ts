import { describe, expect, it } from 'vitest';
import { OPERATION_STATES, SYNC_STATUSES, isOperationState, isSyncStatus } from './states';

describe('BR-SYN-005: sync status', () => {
  it('has the five statuses', () => {
    expect(SYNC_STATUSES).toEqual(['synced', 'pending', 'syncing', 'failed', 'conflict']);
  });

  it('recognises statuses and rejects anything else', () => {
    expect(isSyncStatus('conflict')).toBe(true);
    expect(isSyncStatus('offline')).toBe(false);
  });
});

describe('BR-SYN-004: operation states', () => {
  it('has the eight states of the operation lifecycle', () => {
    expect(OPERATION_STATES).toEqual([
      'queued',
      'sending',
      'retry_wait',
      'applied',
      'conflicted',
      'rejected',
      'failed',
      'closed',
    ]);
  });

  it('recognises states and rejects anything else', () => {
    expect(isOperationState('retry_wait')).toBe(true);
    expect(isOperationState('dropped')).toBe(false);
  });
});
