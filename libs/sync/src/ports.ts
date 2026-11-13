import type {
  ErrorCode,
  OperationId,
  Result,
  UserId,
  UtcTimestamp,
} from '@studioquest/shared-kernel';
import type { OperationState } from './states';

/** One change waiting in the outbox. The operation id is the idempotency key (BR-SYN-003). */
export interface OperationEnvelope {
  readonly operationId: OperationId;
  readonly ownerId: UserId;
  readonly deviceId: string;
  readonly entityType: string;
  readonly entityId: string;
  readonly operationType: string;
  readonly baseVersion?: number;
  readonly payloadSchemaVersion: number;
  readonly payload: unknown;
  readonly clientSequence: number;
  readonly createdAt: UtcTimestamp;
  readonly state: OperationState;
  readonly attemptCount: number;
  readonly nextAttemptAt?: UtcTimestamp;
  readonly lastError?: ErrorCode;
}

export interface OutboxStore {
  enqueue(operation: OperationEnvelope): Promise<void>;
  pending(): Promise<readonly OperationEnvelope[]>;
  markState(operationId: OperationId, state: OperationState): Promise<void>;
}

export interface SyncTransport {
  send(operation: OperationEnvelope): Promise<Result<{ readonly newVersion: number }, ErrorCode>>;
}

export interface ConnectivityMonitor {
  isOnline(): boolean;
  onChange(listener: (online: boolean) => void): () => void;
}

export type CoordinationRole = 'sync-leader' | 'timer-owner';

/** Tab coordination with leases and epochs, never only the Web Locks API (ADR-0022). */
export interface Coordinator {
  tryAcquire(role: CoordinationRole): Promise<{ readonly epoch: number } | undefined>;
  release(role: CoordinationRole, epoch: number): Promise<void>;
}

/** Each module supplies its own overlap and merge rules (BR-CNF-006). Mergeable sets start empty. */
export interface ConflictPolicy {
  readonly entityType: string;
  isMergeable(changedFields: readonly string[]): boolean;
}
