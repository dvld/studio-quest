import { defineConfig } from 'vitest/config';

const libraries = [
  'shared-kernel',
  'identity',
  'entitlements',
  'projects',
  'knowledge',
  'workflow-engine',
  'estimation-engine',
  'time-tracking',
  'sync',
  'analytics',
] as const;

// ENG-TEST coverage target: 90% lines, statements and functions per library.
const coverageThresholds = Object.fromEntries(
  libraries.map((name) => [`libs/${name}/**`, { lines: 90, statements: 90, functions: 90 }]),
);

export default defineConfig({
  test: {
    projects: libraries.map((name) => ({
      test: {
        name,
        root: `libs/${name}`,
        include: ['src/**/*.spec.ts'],
        environment: 'node',
      },
    })),
    coverage: {
      provider: 'v8',
      include: libraries.map((name) => `libs/${name}/src/**/*.ts`),
      exclude: ['**/*.spec.ts', '**/index.ts'],
      reporter: ['text-summary', 'json-summary'],
      thresholds: coverageThresholds,
    },
  },
});
