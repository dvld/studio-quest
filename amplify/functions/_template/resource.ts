import { defineFunction } from '@aws-amplify/backend';

/**
 * Template for every Lambda function (ENG-BE-040 to ENG-BE-043). Copy the folder and rename it.
 *
 * Not imported by backend.ts. It is added only after a Node 24 function has been deployed and
 * invoked in a sandbox (gate G3, risk R-03). If Node 24 is refused in us-east-2, the fallback is
 * Node 22 through an ADR (ENG-BE-041).
 *
 * Every value is explicit. Amplify's defaults (the oldest supported Node runtime, a 3 second
 * timeout, 512 MB, logs kept forever) are never relied on.
 */
export const templateFunction = defineFunction({
  name: 'template-function',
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
  // Secrets come from Amplify secret(), never from code or files (ENG-BE-050). For example:
  // environment: { PROVIDER_KEY: secret('PROVIDER_KEY') },
});
