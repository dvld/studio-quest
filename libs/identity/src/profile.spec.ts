import { userId } from '@studioquest/shared-kernel';
import { describe, expect, it } from 'vitest';
import { newProfile } from './profile';

describe('ENG-ARC-013: profile record', () => {
  it('carries its owner and starts at version 1', () => {
    const owner = userId('user-1');
    if (!owner.ok) {
      throw new Error('test setup: invalid user id');
    }
    expect(newProfile(owner.value, 'intermediate')).toEqual({
      ownerId: 'user-1',
      level: 'intermediate',
      version: 1,
    });
  });
});
