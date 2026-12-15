import { defineFunction } from '@aws-amplify/backend';

/** Spike 2: proves a Node 24 Lambda deploys and runs in us-east-2 (R-03). Every value explicit. */
export const runtimeCheck = defineFunction({
  name: 'runtime-check',
  entry: './handler.ts',
  runtime: 24,
  architecture: 'arm64',
  memoryMB: 256,
  timeoutSeconds: 10,
  logging: {
    format: 'json',
    level: 'info',
    retention: '1 month',
  },
});
