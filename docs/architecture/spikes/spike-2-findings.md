# Spike 2 Findings: AppSync Synchronization

Status: roadmap phase 05, milestone M4. **Recommendation: adjust** (approved by the project owner on 2026-12-15: a Lambda write gateway, [ADR-0042](../../adr/0042-lambda-write-gateway.md); the idempotency retention policy; risk R-75). Part of the [spike program](README.md). Plan: [spike-2-appsync-synchronization.md](spike-2-appsync-synchronization.md). Gate: [gate-g3-request.md](gate-g3-request.md). Terms are defined in the [glossary](../../product/glossary.md).

The spike backend, client scenarios and raw results are on the branch `spike/phase-05-s2-appsync` (commit `5a41c2a`), which is never merged.

## Summary

- **The conditions the sync design needs can all be enforced on the server**, each in one DynamoDB transaction: idempotency by client IDs and markers, version checks, a per-user counter with a limit, and one active timer per user. Across two runs of 1,000 operations with injected duplicates, lost responses, outages and reordering, every operation was applied exactly once and in order per entity.
- **Amplify's generated mutations are not enough.** They cannot combine an idempotency record, a counter or a lock with the write. A custom write path is required (R-12).
- **A Node 24 Lambda deploys and runs in us-east-2** (Node v24.24.0, arm64). R-03 is verified.
- **A signed-out session keeps API access until its ID token expires.** After a global sign-out, AppSync still accepted the old ID token, while refresh was refused. ID tokens last 60 minutes.
- **The Cognito settings match ADR-0019** wherever the pool reports them. The feature plan is not reported, so R-19 stays partly open.
- **The whole spike cost about USD 0.024** on the bill (2,757 AppSync requests, 14,973 DynamoDB write units, S3 requests from the deployments), against an expected under USD 2 and a budget of USD 5. A typical two-hour working session costs about USD 0.0006.

## Environment and lifetime

One Amplify Gen 2 developer sandbox (`sq-spike2`) in account `716341751832`, us-east-2, deployed by the project owner with the `studioquest-sandbox-deployer` role (gate G3). `@aws-amplify/backend` 1.25.1, `@aws-amplify/backend-cli` 1.10.0, `aws-cdk-lib` 2.276.0. Client scenarios: plain Node 24.22.3 with `fetch`, no packages, signing in with two synthetic test users.

The sandbox existed for **about one day** (2026-12-15), not the 10 days allowed. The first successful deployment was at about 16:05 UTC and the root stack was deleted at 17:20 UTC.

## Acceptance criteria

| Criterion | Result |
|---|---|
| 1,000 operations replayed with random duplicates, reordering and lost responses result in exactly one application of each operation and correct per-entity order | Met, twice (seeds 20261216 and 20261217): 2,000 operations over 40 notes, 215 lost responses, 202 duplicate deliveries, 28 outages. Every note ended with one version per operation and the body built by the client |
| A stale update is rejected with the right typed error and changes nothing | Met: `STALE_VERSION`, note unchanged |
| 20 concurrent creations against a limit of 3 result in exactly 3 successes | Met: 3 `APPLIED`, 17 `ENTITLEMENT_EXCEEDED`, 3 projects listed, counter at 3 |
| A second concurrent timer start is rejected | Met: one `APPLIED`, one `ACTIVE_TIMER_EXISTS` |
| A modified client that calls the API directly gets the same decisions | Met: generated create and update mutations return `Unauthorized`, another user's update returns `STALE_VERSION` and changes nothing, another user's read returns `Unauthorized`, an invalid timer type returns `VALIDATION_FAILED` |
| A trivial Node 24 function deploys and runs | Met: `v24.24.0`, `arm64`, `AWS_Lambda_nodejs24.x` |
| Cognito settings from ADR-0019 are tested and the findings recorded | Met for everything the pool reports. The feature plan is not reported |
| A per-session cost estimate is documented | Met: about USD 0.0006 for a two-hour session, from the billed spike cost of about USD 0.024 (Q8) |

## Answers to the technical questions

### Q1. Can generated model mutations express a version condition and an idempotency record?

**Verified: not as one operation.** A generated mutation writes one item in one table. It cannot add an idempotency marker, update a counter or check a lock in the same transaction. The spike made every model read-only for its owner, so generated writes were refused, and wrote through custom mutations instead. Whether a generated update's `condition` argument can check a version on its own was not exercised (**Unverified**), and it would not cover the other conditions.

### Q2. How are conditional failures reported, and can they map to typed error codes?

**Verified.** A cancelled transaction reports one reason per item (`ConditionalCheckFailed`, `TransactionConflict` or `None`). The resolvers map them to `DUPLICATE_OPERATION`, `STALE_VERSION`, `ENTITLEMENT_EXCEEDED`, `ACTIVE_TIMER_EXISTS` and `VALIDATION_FAILED`, and a conflict to a retry. All 16 response cases were checked with the AppSync code evaluator before deployment, and the live results matched.

A stale update and another user's update give the same reason, because the owner is part of the same condition. Both change nothing. Telling them apart (`STALE_VERSION` versus `FORBIDDEN`) needs a read after the failure.

### Q3. Can a limit counter be updated atomically with the create?

**Verified.** The counter update (condition: below the limit) and the create (condition: the ID is new) are one transaction. 20 concurrent creations against a limit of 3 gave exactly 3. A retried creation finds its ID already used and returns `DUPLICATE_OPERATION`, so it never counts twice.

### Q4. How is one active timer per user enforced on the server?

**Verified.** A per-user lock item holds the active session ID. A start sets it only if it is empty or already that session, a stop clears it only for that session, and pause and resume check it. The event itself is written with a condition on its ID in the same transaction.

The server checks the lock and idempotency only. It does not check that a timer event is a valid transition (a `resume` while running was accepted). Transition rules stay in the `time-tracking` library and the write path.

### Q5. Batching, throttling and partial failure

**Partly verified.** 50 parallel writers sent 200 operations in 7.9 seconds with no throttling, no retries and no errors. In the replay, latency was 110 ms at the median and 207 ms at the 95th percentile. Sending several operations in one GraphQL request was not tested (**Unverified**). Each operation is its own transaction, so there is no partial failure within an operation.

### Q6. Tokens during long offline periods

**Partly verified.**
- ID tokens last 60 minutes and refresh tokens 30 days. Refresh works.
- **After a global sign-out, AppSync still accepted the old ID token.** Refresh was refused. A signed-out or compromised session therefore keeps API access for up to an hour. Whether an access token behaves the same way was not tested (**Unverified**). See R-26.
- After more than 30 days offline, the refresh token has expired and the engineer must sign in again. The outbox is kept and sent after sign-in.
- Whether Amplify's client library reports the signed-in user while offline was not tested, because the scenarios did not use it (**Unverified**, roadmap phase for authentication).

### Q7. Can operations from a long offline period replay without being wrongly rejected? What retention is needed?

**Verified for the design, not for marker expiry.** Idempotency is mostly intrinsic: creations use client IDs, updates carry a base version, and timer events use their event IDs. Markers add the operation ID for updates, with a 90-day time to live.

After a marker expires, a retried update is refused as `STALE_VERSION` instead of `DUPLICATE_OPERATION`. The client then reads the entity: if its last operation ID is the operation's own ID, the operation was applied. The expiry path itself was not exercised (**Unverified**).

**Retention policy (approved):** markers expire after 90 days; an operation older than 60 days is held with a warning until the engineer sends or exports it; an operation older than 90 days is resolved by reading the entity's last operation ID, never by reapplying it blindly. It is recorded in `offline-and-sync.md`, section 6, and mitigates R-29.

### Q8. Cost per session and delta pull

**Measured from the bill (Cost Explorer, 2026-12-15, read on 2026-12-25).** The whole spike cost **about USD 0.024**:

| Service | Billed usage | Cost (USD) |
|---|---|---|
| AWS AppSync | 2,757 GraphQL requests | 0.0110 |
| Amazon DynamoDB | 14,973 write request units, 92 read request units | 0.0094 |
| Amazon S3 | 639 write-type and 1,037 read-type requests, from the deployments | 0.0036 |
| Lambda, Cognito, CloudWatch, Step Functions, SSM | Within free tiers or below a cent | 0 |

S3 is the day's total minus the usual daily charge of the account's other projects. The Amplify line for the day (about USD 0.08) is Amplify Hosting build time in the account. The sandbox creates no hosting resource, so it is not counted. CloudWatch showed no 4xx or 5xx errors.

The billed DynamoDB write units (14,973) are about 2.6 times the 5,716 I read from CloudWatch before teardown. The cause is not established (the CloudWatch read used a three-hour window). The bill is used here. It works out to about 6 write units per write request, which includes retries and duplicates.

A two-hour working session with 60 writes, a delta pull every 5 minutes and one sign-in is about 90 requests and 360 write units, roughly **USD 0.0006**. A pull every 5 minutes costs about USD 0.00005 per active hour, so the pull interval can be chosen for freshness rather than cost.

The delta pull by owner and update time (a secondary index) returned all new notes in one page in 132 ms. Another user using this owner's value got `Unauthorized`.

### Q9. Does a Node 24 Lambda deploy and run in us-east-2?

**Verified.** R-03 is Closed.

### Q10. Does the default table per model support the needed transactions and access patterns?

**Verified, with care.** Amplify created one table per model. Its own data sources can each reach only their table, so the spike added one DynamoDB data source and granted it access to the four tables.

- Passing table names into the API as environment variables caused a **circular dependency** and the first deployment failed: the tables are in nested stacks that depend on the API.
- The resolvers instead build table names from Amplify's naming convention (`<Model>-<apiId>-<environment>`), and the grant uses the same names as ARNs. That works, but it depends on an Amplify internal convention.
- The AppSync JavaScript runtime **rejects `Number()` and `parseInt()`**, which failed the second deployment. Arithmetic conversion works.

### Q11. Which Cognito settings in ADR-0019 can be configured?

**Verified** for: email as the username and verified at sign-up, MFA optional with TOTP only (no SMS, no email), a 12-character minimum with no composition rules, a 3-day temporary password, recovery by verified email only, refresh tokens of 30 days, token revocation enabled, user-existence errors hidden, no client secret.

**Unverified:** the feature plan (the pool does not report a tier), account lockout behavior, and production email sending. The pool uses Cognito's default sender, which has a low daily sending limit; production needs SES. Deletion protection was off, which is right for a sandbox and must be on for production.

## The write path (decided: option A, ADR-0042)

The spike proved the transactions, conditions and error mapping in AppSync JavaScript resolvers. Those resolvers cannot import the domain libraries: AppSync runs each resolver file as it is, in a restricted runtime. The backend standards require business rules in `libs/*` and a write path that calls `entitlements` (EP-ENT) and `workflow-engine` (EP-WFV). The tier-dependent limit, capabilities and workflow structure checks therefore cannot live in resolvers.

| Option | How | For | Against |
|---|---|---|---|
| **A. A Lambda write gateway for all writes** | One custom mutation per operation type, handled by a Node 24 Lambda that calls the libraries and runs the same DynamoDB transactions | One write path, business rules in the libraries, unit-testable, table names passed normally to the function | Cold starts and Lambda cost. Latency through the gateway was not measured in this spike |
| B. Resolvers where a condition is enough, Lambda where a library is needed | Timer events and note updates through resolvers, creations and workflow writes through the gateway | Lowest latency for frequent writes | Two write paths, rules split between resolver code and libraries |
| C. Resolvers only | As in the spike | Fastest, no Lambda | Cannot meet EP-ENT and EP-WFV, contradicts the backend standards |

**Decided: A** (ADR-0042). The gateway's latency and cold starts are measured in the short Spike 4 sandbox window before the data modeling roadmap phase relies on it.

## Deployment record

| Attempt | Result | Cause and fix |
|---|---|---|
| 1 | Failed, rolled back | Circular dependency from table names in API environment variables. Fixed by deriving names in the resolvers |
| 2 | Failed, rolled back | `Number()` rejected by the AppSync JavaScript runtime. Fixed after checking every resolver with the AppSync code evaluator |
| 3 | Expired credentials, nothing changed | The role session lasts 4 hours |
| 4 | Deployed | — |

The test-user script also failed once because a random password started with `-`, which the AWS CLI read as an option. That left one half-created user, removed with the user pool.

## Changes to the gate G3 request

Approved by the owner during the spike:
- **Extra Amplify internals** that were not listed: a second S3 bucket for generated code assets, two CDK helper Lambda functions with their IAM roles (file deployment and bucket emptying), and four SSM parameters with resource references.
- **Test users' passwords** were kept in the gitignored file `spikes/spike-2/.local/test-users.json`, readable only by the owner, so the agent could run the scenarios repeatedly. The users and the file were deleted at teardown.

Observed: the agent's shell shares the owner's terminal, so it inherited the role's temporary credentials after the owner exported them. The agent used them for nothing that creates or deletes, and ran its read-only checks with them cleared.

## Teardown record

2026-12-15, checked read-only by the agent after the owner ran `users.mjs delete` and `ampx sandbox delete`:
- No `amplify-studioquest-*` CloudFormation stack left.
- No AppSync API, DynamoDB table, Lambda function, S3 bucket, SSM parameter, Step Functions state machine or IAM role of the sandbox left. The remaining state machines and Cognito pools belong to other projects (their tags and creation dates).
- Eight empty log groups of Amplify's helper functions were left behind by the three deployments. The owner deleted them, and none remains.
- The tag search still lists three deleted user pool IDs. AWS confirms they do not exist.
- Kept on purpose: the `studioquest-sandbox-deployer` role and profile (for the Spike 4 window) and the StudioQuest budget.
- **Actual cost:** about USD 0.024 (Q8). The `StudioQuest sandbox` budget tracked nothing, because the `project` cost allocation tag was still inactive when the sandbox ran. It cannot be activated before a tagged resource has been billed. Cost Explorer showed the spend, and the account-wide budgets were the alert that would have fired. The owner activates the tag before the Spike 4 window, so the budget tracks that window.

## Documents updated

- [backend-and-aws.md](../backend-and-aws.md): sections 1, 2, 4, 6 and 7.
- [offline-and-sync.md](../offline-and-sync.md): section 6 (the idempotency retention policy).
- [ADR-0042](../../adr/0042-lambda-write-gateway.md) (new), [ADR-0019](../../adr/0019-authentication-settings.md), [ADR-0023](../../adr/0023-appsync-mutations-and-derived-analytics.md) and [ADR-0025](../../adr/0025-aws-account-and-environments.md).
- [risk-register.md](../risk-register.md): R-03 Closed, R-12 and R-29 Mitigated, R-19 and R-26 updated, new R-75.
