import type { ProjectId, UserId } from '@studioquest/shared-kernel';

/** A project. Every record carries its owner and a version (ENG-ARC-013, BR-DAT-004). */
export interface ProjectRecord {
  readonly id: ProjectId;
  readonly ownerId: UserId;
  readonly version: number;
  readonly name: string;
}

export function newProject(id: ProjectId, ownerId: UserId, name: string): ProjectRecord {
  return { id, ownerId, version: 1, name };
}

export interface ProjectStore {
  get(id: ProjectId): Promise<ProjectRecord | undefined>;
  listByOwner(ownerId: UserId): Promise<readonly ProjectRecord[]>;
}
