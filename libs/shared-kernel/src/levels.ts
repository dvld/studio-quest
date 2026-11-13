/** Engineer experience levels (BR-PRF-001). Shared because identity, knowledge and estimation use them. */
export const ENGINEER_LEVELS = ['beginner', 'intermediate', 'pro'] as const;

export type EngineerLevel = (typeof ENGINEER_LEVELS)[number];

export function isEngineerLevel(value: unknown): value is EngineerLevel {
  return ENGINEER_LEVELS.some((level) => level === value);
}
