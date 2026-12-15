/** Spike 2: reports the runtime it actually runs on. No input, no personal data. */
export const handler = async (): Promise<Record<string, string>> => {
  await Promise.resolve();
  return {
    node: process.version,
    arch: process.arch,
    region: process.env['AWS_REGION'] ?? 'unknown',
    executionEnv: process.env['AWS_EXECUTION_ENV'] ?? 'unknown',
  };
};
