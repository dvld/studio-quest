import type { EngineerLevel } from '@studioquest/shared-kernel';

/** The eight sections of structured knowledge content (BR-KNW-001). */
export const KNOWLEDGE_SECTIONS = [
  'objective',
  'recommended_techniques',
  'step_by_step_guidance',
  'educational_explanation',
  'listening_criteria',
  'completion_criteria',
  'common_mistakes',
  'optional_advanced_techniques',
] as const;

export type KnowledgeSection = (typeof KNOWLEDGE_SECTIONS)[number];

export function isKnowledgeSection(value: unknown): value is KnowledgeSection {
  return KNOWLEDGE_SECTIONS.some((section) => section === value);
}

/** Text of one section, optionally written for specific engineer levels (BR-KNW-002). */
export type SectionVariants = Readonly<Partial<Record<EngineerLevel, string>>>;

export type KnowledgeContent = Readonly<Partial<Record<KnowledgeSection, SectionVariants>>>;
