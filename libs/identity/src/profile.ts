import type { EngineerLevel, UserId } from '@studioquest/shared-kernel';

/** An engineer's profile. Every record carries its owner and a version (ENG-ARC-013, BR-DAT-004). */
export interface EngineerProfile {
  readonly ownerId: UserId;
  readonly level: EngineerLevel;
  readonly version: number;
}

export function newProfile(ownerId: UserId, level: EngineerLevel): EngineerProfile {
  return { ownerId, level, version: 1 };
}

export interface ProfileStore {
  get(ownerId: UserId): Promise<EngineerProfile | undefined>;
  save(profile: EngineerProfile): Promise<void>;
}
