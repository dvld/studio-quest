import { templateVersionId, userId } from '@studioquest/shared-kernel';
import { describe, expect, it } from 'vitest';
import { TASK_STATES, isTaskState, newWorkflow, type WorkflowId } from './workflow';

describe('BR-TSK-002: task states', () => {
  it('has the four states', () => {
    expect(TASK_STATES).toEqual(['not_started', 'in_progress', 'complete', 'skipped']);
  });

  it('recognises states and rejects anything else', () => {
    expect(isTaskState('skipped')).toBe(true);
    expect(isTaskState('done')).toBe(false);
  });
});

describe('BR-TPL-003: workflow sources', () => {
  it('records the template versions it was created from', () => {
    const owner = userId('user-1');
    const mixing = templateVersionId('mixing@1');
    const mastering = templateVersionId('mastering@2');
    if (!owner.ok || !mixing.ok || !mastering.ok) {
      throw new Error('test setup: invalid id');
    }
    const workflow = newWorkflow('workflow-1' as WorkflowId, owner.value, [
      mixing.value,
      mastering.value,
    ]);
    expect(workflow.sources).toEqual(['mixing@1', 'mastering@2']);
    expect(workflow.version).toBe(1);
  });
});
