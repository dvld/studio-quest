import type { DurationMs, EngineerLevel } from '@studioquest/shared-kernel';
import type { WorkflowId } from '@studioquest/workflow-engine';

/** Estimate detail by tier: Free receives basic, Pro and Studio full (BR-EST-006). */
export const ESTIMATE_DETAILS = ['basic', 'full'] as const;

export type EstimateDetail = (typeof ESTIMATE_DETAILS)[number];

export function isEstimateDetail(value: unknown): value is EstimateDetail {
  return ESTIMATE_DETAILS.some((detail) => detail === value);
}

export interface EstimateRequest {
  readonly workflowId: WorkflowId;
  readonly engineerLevel: EngineerLevel;
}

/** An estimate is explainable and records the ruleset version that produced it (BR-EST-001, BR-EST-003). */
export interface Estimate {
  readonly workflowId: WorkflowId;
  readonly rulesetVersion: number;
  readonly total: DurationMs;
  readonly explanation: readonly string[];
}

/** Rulesets are configurable data (BR-EST-002). */
export interface RulesetSource {
  currentVersion(): Promise<number>;
}
