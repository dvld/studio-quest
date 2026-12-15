# Spike 2: AppSync Synchronization

Status: **Done (roadmap phase 05, M4). Recommendation: adjust**, see [spike-2-findings.md](spike-2-findings.md). Part of the [spike program](README.md). Terms are defined in the [glossary](../../product/glossary.md). Design under test: [offline-and-sync.md](../offline-and-sync.md), sections 4 to 10, and [backend-and-aws.md](../backend-and-aws.md). Related decisions: [ADR-0019](../../adr/0019-authentication-settings.md), [ADR-0023](../../adr/0023-appsync-mutations-and-derived-analytics.md), [ADR-0025](../../adr/0025-aws-account-and-environments.md).

## Objective

Prove that the outbox can synchronize through AppSync GraphQL mutations with idempotency, versioning, limits and entitlement checks, settle the write path shape, and measure the facts that are currently Unverified.

## Scope

In scope (in a **developer sandbox in us-east-2** only):
- A minimal Amplify Data schema with a few entities (note, task state, timer event) and owner-based authorization.
- The write path with an idempotency key, a version-conditional update, a per-user counter with a limit, and a single-active-timer check.
- Cognito sign-in with a test user, token refresh and behavior across a long offline period.
- Delta pull by cursor using an owner-keyed, update-ordered access pattern.
- A deployed trivial Lambda with `runtime: 24`.
- Fault injection against the client sync engine (lost responses, duplicates, outages, reordering).
- Cost-relevant measurements.

Out of scope: the production schema, analytics, UI, staging or production, real subscriptions, and settings beyond what the questions need.

## Technical questions

1. Can generated Amplify Data model mutations express a condition on a `version` attribute and an idempotency record, or are custom mutations (Lambda or custom resolvers) required? What is the simplest correct mix?
2. How are conditional failures reported to the client, and can they be mapped to the typed error codes?
3. Can a limit counter be updated atomically with the create in one transaction?
4. How is one active timer per user enforced on the server?
5. How should operations be batched, and how do throttling and partial failure behave?
6. How does the token behave during a long offline period, and what does the client do on reconnect? Can Amplify report the signed-in user offline from stored session data?
7. Can operations from a long offline period replay without being wrongly rejected? What idempotency retention is needed?
8. What are the request and compute costs of the chosen shape per typical session, and what delta pull interval is affordable?
9. Does a Node 24 Lambda deploy and run in us-east-2 (R-03)?
10. Does the default Amplify Data table layout (a table per model) support the needed transactions and access patterns?
11. Cognito: which settings in ADR-0019 can actually be configured, and what are the plan and cost implications (R-19)?

## Acceptance criteria

- 1,000 operations replayed with random duplicates, reordering and lost responses result in exactly one application of each operation and correct per-entity order.
- A stale update is rejected with the right typed error and changes nothing.
- 20 concurrent creations against a limit of 3 result in exactly 3 successes.
- A second concurrent timer start is rejected.
- A modified client that calls the API directly gets the same decisions as the normal client.
- A trivial Node 24 function deploys and runs, or the failure is documented.
- Cognito settings from ADR-0019 are tested and the findings are recorded.
- A per-session cost estimate is documented.

## Exit criteria

- **Go:** the conditions are enforceable with generated mutations or a small custom write path, and costs are acceptable.
- **Adjust:** a custom write path (write gateway Lambda or custom resolvers) is required, or Node 22 is the fallback runtime, or Cognito settings change. Update the ADRs.
- **Stop and escalate:** the platform cannot enforce idempotency and versioning at all.

## Expected deliverables

- Findings document with the verified facts and the remaining Unverified items.
- The recommended write path design and typed error mapping.
- Cost estimates and the delta pull recommendation.
- A documented idempotency retention policy, which is a gate for implementing the outbox.
- The teardown record showing the sandbox was removed.
- Updates to `backend-and-aws.md`, `offline-and-sync.md`, ADR-0019, ADR-0023, ADR-0025 and the risk register (R-03, R-12, R-19).

## Risks

- Unexpected AWS cost (mitigated by a budget alert, a small scope and a teardown checklist).
- Amplify Data limitations on conditional writes.
- Lambda cold starts distorting measurements.
- The sandbox state drifting from the final design.
- Credentials handling (no secrets in the repository).
- Cognito plan limits that change results.
