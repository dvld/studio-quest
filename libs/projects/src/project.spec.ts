import { projectId, userId } from '@studioquest/shared-kernel';
import { describe, expect, it } from 'vitest';
import { newProject } from './project';

describe('ENG-ARC-013: project record', () => {
  it('carries its owner and starts at version 1', () => {
    const id = projectId('project-1');
    const owner = userId('user-1');
    if (!id.ok || !owner.ok) {
      throw new Error('test setup: invalid id');
    }
    expect(newProject(id.value, owner.value, 'Demo EP')).toEqual({
      id: 'project-1',
      ownerId: 'user-1',
      version: 1,
      name: 'Demo EP',
    });
  });
});
