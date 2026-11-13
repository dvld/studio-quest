import { describe, expect, it } from 'vitest';
import { ENGINEER_LEVELS, isEngineerLevel } from './levels';

describe('BR-PRF-001: engineer levels', () => {
  it('has exactly beginner, intermediate and pro', () => {
    expect(ENGINEER_LEVELS).toEqual(['beginner', 'intermediate', 'pro']);
  });

  it('recognises levels and rejects anything else', () => {
    expect(isEngineerLevel('pro')).toBe(true);
    expect(isEngineerLevel('studio')).toBe(false);
    expect(isEngineerLevel(undefined)).toBe(false);
  });
});
