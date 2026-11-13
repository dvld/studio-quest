import type { MonotonicMs, TaskId, UserId, UtcTimestamp } from '@studioquest/shared-kernel';

/** Timer event types (BR-TMR-002, BR-REC-008, BR-TMR-013). */
export const TIMER_EVENT_TYPES = [
  'start',
  'pause',
  'resume',
  'stop',
  'recover',
  'adopt',
  'adjust',
] as const;

export type TimerEventType = (typeof TIMER_EVENT_TYPES)[number];

export function isTimerEventType(value: unknown): value is TimerEventType {
  return TIMER_EVENT_TYPES.some((type) => type === value);
}

/** Timer events are append-only and idempotent by event id (BR-TMR-002, BR-CNF-008). */
export interface TimerEvent {
  readonly eventId: string;
  readonly type: TimerEventType;
  readonly ownerId: UserId;
  readonly sessionId: string;
  readonly taskId: TaskId;
  readonly deviceId: string;
  readonly runtimeId: string;
  readonly sequence: number;
  readonly occurredAt: UtcTimestamp;
  readonly monotonic: MonotonicMs;
}

export interface TimerStore {
  append(event: TimerEvent): Promise<void>;
  listBySession(sessionId: string): Promise<readonly TimerEvent[]>;
}

/** The local "last known alive" record written while a timer runs (BR-TMR-007). */
export interface HeartbeatStore {
  write(sessionId: string, at: UtcTimestamp): Promise<void>;
  read(sessionId: string): Promise<UtcTimestamp | undefined>;
}
