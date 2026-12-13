import { describe, expect, it } from 'vitest';
import { operationId, projectId, taskId, templateVersionId, userId } from './ids';

describe('ENG-TS-017: branded identifiers', () => {
  it.each([
    ['userId', userId],
    ['projectId', projectId],
    ['taskId', taskId],
    ['operationId', operationId],
    ['templateVersionId', templateVersionId],
  ])('%s accepts a non-empty value', (_name, create) => {
    expect(create('abc-123')).toEqual({ ok: true, value: 'abc-123' });
  });

  it.each([
    ['userId', userId],
    ['projectId', projectId],
    ['taskId', taskId],
    ['operationId', operationId],
    ['templateVersionId', templateVersionId],
  ])('%s rejects an empty or blank value', (_name, create) => {
    expect(create('')).toEqual({ ok: false, error: 'EMPTY_ID' });
    expect(create('   ')).toEqual({ ok: false, error: 'EMPTY_ID' });
  });
});
