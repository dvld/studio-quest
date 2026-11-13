import { ENGINEER_LEVELS, isEngineerLevel } from '@studioquest/shared-kernel';

describe('ENG-ARC-004: the application reaches libraries through the public entry point', () => {
  it('resolves @studioquest/shared-kernel', () => {
    expect(ENGINEER_LEVELS.length).toBeGreaterThan(0);
    expect(isEngineerLevel(ENGINEER_LEVELS[0])).toBe(true);
  });
});
