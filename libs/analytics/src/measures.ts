import type { TaskId, UserId, UtcTimestamp } from '@studioquest/shared-kernel';
import type { Estimate } from '@studioquest/estimation-engine';
import type { TimerEvent } from '@studioquest/time-tracking';
import type { TaskState } from '@studioquest/workflow-engine';

/** The three analytics measures (BR-ANA-001). */
export const MEASURE_KINDS = [
  'time_efficiency',
  'workflow_consistency',
  'repeated_task_revisions',
] as const;

export type MeasureKind = (typeof MEASURE_KINDS)[number];

export function isMeasureKind(value: unknown): value is MeasureKind {
  return MEASURE_KINDS.some((kind) => kind === value);
}

export interface MeasureWindow {
  readonly from: UtcTimestamp;
  readonly to: UtcTimestamp;
}

/** Every query is scoped to an owner, bounded by a window and paginated (BR-ANA-004). */
export interface MeasureQuery {
  readonly ownerId: UserId;
  readonly kind: MeasureKind;
  readonly window: MeasureWindow;
  readonly pageSize: number;
  readonly cursor?: string;
}

export interface MeasurePage<TItem> {
  readonly items: readonly TItem[];
  readonly nextCursor?: string;
}

export interface TaskStateRecord {
  readonly taskId: TaskId;
  readonly state: TaskState;
}

/**
 * Where measures get their source records. The MVP reads source records. A future roll-up
 * would implement the same port, so the analytics contract does not change (ADR-0023).
 */
export interface MeasureSource {
  readTimerEvents(query: MeasureQuery): Promise<MeasurePage<TimerEvent>>;
  readTaskStates(query: MeasureQuery): Promise<MeasurePage<TaskStateRecord>>;
  readEstimates(query: MeasureQuery): Promise<MeasurePage<Estimate>>;
}
