// Spike 2 conventions for the resolvers in this folder (documentation only; AppSync resolver files
// are uploaded as they are, so each file repeats the few lines it needs).
//
// - Table names are derived from the stash: <Model>-<apiId>-<environment>. Configuration comes
//   from AppSync environment variables (ctx.env), set in backend.ts: FREE_PROJECT_LIMIT and
//   IDEMPOTENCY_RETENTION_SECONDS.
// - The owner value matches Amplify's owner rule: "<sub>::<username>".
// - A cancelled transaction becomes a typed status, not a GraphQL error: APPLIED,
//   DUPLICATE_OPERATION, STALE_VERSION, ENTITLEMENT_EXCEEDED, ACTIVE_TIMER_EXISTS, RETRY.
//   Invalid input is a VALIDATION_FAILED GraphQL error.
// - Server receipt time is the AppSync clock (util.time), never a client value.
export {};
