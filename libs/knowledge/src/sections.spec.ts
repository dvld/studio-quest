import { describe, expect, it } from 'vitest';
import { KNOWLEDGE_SECTIONS, isKnowledgeSection } from './sections';

describe('BR-KNW-001: knowledge sections', () => {
  it('has the eight sections in order', () => {
    expect(KNOWLEDGE_SECTIONS).toEqual([
      'objective',
      'recommended_techniques',
      'step_by_step_guidance',
      'educational_explanation',
      'listening_criteria',
      'completion_criteria',
      'common_mistakes',
      'optional_advanced_techniques',
    ]);
  });

  it('recognises sections and rejects anything else', () => {
    expect(isKnowledgeSection('completion_criteria')).toBe(true);
    expect(isKnowledgeSection('summary')).toBe(false);
  });
});
