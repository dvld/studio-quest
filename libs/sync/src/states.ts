/** Delivery state of one outbox operation (docs/architecture/offline-and-sync.md, section 8). */
export const OPERATION_STATES = [
  'queued',
  'sending',
  'retry_wait',
  'applied',
  'conflicted',
  'rejected',
  'failed',
  'closed',
] as const;

export type OperationState = (typeof OPERATION_STATES)[number];

/** The aggregate status shown to the engineer (BR-SYN-005). */
export const SYNC_STATUSES = ['synced', 'pending', 'syncing', 'failed', 'conflict'] as const;

export type SyncStatus = (typeof SYNC_STATUSES)[number];

export function isOperationState(value: unknown): value is OperationState {
  return OPERATION_STATES.some((state) => state === value);
}

export function isSyncStatus(value: unknown): value is SyncStatus {
  return SYNC_STATUSES.some((status) => status === value);
}
