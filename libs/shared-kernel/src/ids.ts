import type { Brand } from './brand';
import { err, ok, type Result } from './result';

export type UserId = Brand<string, 'UserId'>;
export type ProjectId = Brand<string, 'ProjectId'>;
export type TaskId = Brand<string, 'TaskId'>;
export type OperationId = Brand<string, 'OperationId'>;
export type TemplateVersionId = Brand<string, 'TemplateVersionId'>;

export type IdError = 'EMPTY_ID';

function nonEmptyId<TId extends string>(raw: string): Result<TId, IdError> {
  if (raw.trim().length === 0) {
    return err('EMPTY_ID');
  }
  // The brand is applied here, after validation, and nowhere else (ENG-TS-011).
  return ok(raw as TId);
}

export function userId(raw: string): Result<UserId, IdError> {
  return nonEmptyId<UserId>(raw);
}

export function projectId(raw: string): Result<ProjectId, IdError> {
  return nonEmptyId<ProjectId>(raw);
}

export function taskId(raw: string): Result<TaskId, IdError> {
  return nonEmptyId<TaskId>(raw);
}

export function operationId(raw: string): Result<OperationId, IdError> {
  return nonEmptyId<OperationId>(raw);
}

export function templateVersionId(raw: string): Result<TemplateVersionId, IdError> {
  return nonEmptyId<TemplateVersionId>(raw);
}
