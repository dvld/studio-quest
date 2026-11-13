import type { TemplateVersionId, UserId } from '@studioquest/shared-kernel';
import type { Brand } from '@studioquest/shared-kernel';

export type WorkflowId = Brand<string, 'WorkflowId'>;

/** Task states (BR-TSK-002). The documents write "not started" and "in progress". */
export const TASK_STATES = ['not_started', 'in_progress', 'complete', 'skipped'] as const;

export type TaskState = (typeof TASK_STATES)[number];

export function isTaskState(value: unknown): value is TaskState {
  return TASK_STATES.some((state) => state === value);
}

/** A workflow records the template versions it was created from (BR-TPL-003). */
export interface WorkflowRecord {
  readonly id: WorkflowId;
  readonly ownerId: UserId;
  readonly version: number;
  readonly sources: readonly TemplateVersionId[];
}

export function newWorkflow(
  id: WorkflowId,
  ownerId: UserId,
  sources: readonly TemplateVersionId[],
): WorkflowRecord {
  return { id, ownerId, version: 1, sources };
}

export interface TemplateSource {
  exists(templateVersion: TemplateVersionId): Promise<boolean>;
}

export interface WorkflowStore {
  get(id: WorkflowId): Promise<WorkflowRecord | undefined>;
}
