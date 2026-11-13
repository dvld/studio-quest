import type { UserId } from '@studioquest/shared-kernel';
import type { Tier } from './tiers';

export type EntitlementValue = boolean | number | string;

/** Limits and capabilities are configuration data, never constants in logic (BR-ENT-002). */
export type EntitlementLimits = Readonly<Record<string, EntitlementValue>>;

/** Answers which tier an owner has. The source is replaceable (payment provider is deferred). */
export interface EntitlementProvider {
  tierOf(ownerId: UserId): Promise<Tier>;
}

export interface EntitlementConfigSource {
  limitsFor(tier: Tier): Promise<EntitlementLimits>;
}
