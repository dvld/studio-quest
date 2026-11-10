# Backend Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md). Enforcement points are defined in [tiers.md](../product/tiers.md).

The backend is AWS Amplify Gen 2 in `amplify/`: Amazon Cognito (auth), AWS AppSync / Amplify Data on DynamoDB (data), and AWS Lambda where logic cannot live in the data layer. It is deployed with AWS CDK through Amplify. Business logic is in `libs/*` and the backend calls it (ENG-ARC-010).

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution. Nothing is provisioned until the relevant roadmap phase is approved.

## General rules

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-001 | Authorization is default-deny. Every Amplify Data model has an explicit authorization rule, and per-user data uses owner-based rules (EP-AUTH). | test, review | Authorization integration tests per model; code review |
| ENG-BE-002 | The backend is the enforcement for entitlements, limits, tier capabilities, and data ownership. A request from a tampered client must get the same result as one from the real client (BR-ENT-001, BR-ENT-012). | test | Integration tests that call the backend directly (US-TIER-005) |
| ENG-BE-003 | Lambda handlers and resolvers are thin: parse and validate input, call a library, map the result. No business rules live in handlers. | review | Code review |
| ENG-BE-004 | All input is validated at every backend boundary. Unknown fields are rejected. Validation uses the approach chosen in the roadmap phase 03 ADR. | test | Boundary tests with malformed input |
| ENG-BE-005 | Every client-originated mutation carries an idempotency key. The backend applies a repeated operation only once (EP-IDM, BR-SYN-003). | test | Duplicate-delivery integration tests (US-SYN-007) |
| ENG-BE-006 | Updates to mutable entities are conditional on the version they were based on (EP-VER). The backend never overwrites with an unconditional write. A stale write is rejected with a typed error and is not applied (BR-CNF-001, BR-CNF-005). | test | Stale-write integration tests (US-CNF-010) |
| ENG-BE-007 | Every stored record carries the owner user ID (BR-DAT-004), so export and deletion find it by key, not by scan. | test, review | Schema tests; code review |
| ENG-BE-008 | The backend takes the receipt timestamp from the server clock through the `Clock` port. It never takes it from the client (BR-TMR-005). | test | Unit test |
| ENG-BE-009 | Schema changes are additive and backward compatible. A change to a DynamoDB key structure needs an ADR, because key structures cannot be changed in place. | review | Code review |

## DynamoDB and data access

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-020 | Data modeling is access-pattern-first. Each model lists the queries it must serve before its keys and secondary indexes are chosen. The list is kept in the data model document. | review | Code review of the data model |
| ENG-BE-021 | Queries use keys and secondary indexes. Table scans, and list operations with filters on non-key attributes, are not used in application paths. Filters on a key query are allowed only to refine a small result. | review | Code review; a query review checklist |
| ENG-BE-022 | Analytics are derived from authoritative source records. Queries are scoped to the authenticated owner, have a defined date window and use pagination, and never perform unbounded table scans. The analytics contract does not depend on how records are read, so roll-ups can be added later by ADR as rebuildable caches (BR-ANA-004). | test | Integration test that asserts owner scope, window, pagination and read counts (US-ANA-007) |
| ENG-BE-023 | Quantity limits use a conditional update on a per-user counter (EP-CNT). Counter behavior for archived and deleted items is decided in the data modeling roadmap phase. | test | Concurrency integration tests (US-TIER-002) |
| ENG-BE-024 | The single-active-timer rule uses a conditional write (EP-TMR). | test | Integration test (US-TMR-004) |
| ENG-BE-025 | DynamoDB uses on-demand capacity. Provisioned capacity needs an ADR. | review | Code review of infrastructure |

## API contract

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-010 | The backend returns typed error codes, not free text, for expected failures. The initial set includes `ENTITLEMENT_EXCEEDED`, `CAPABILITY_NOT_ALLOWED`, `STALE_VERSION`, `DUPLICATE_OPERATION`, `ACTIVE_TIMER_EXISTS`, `VALIDATION_FAILED`, `NOT_FOUND` and `FORBIDDEN`. The UI maps each code to a message (BR-WFC-006). Internal details are never returned. | test | Contract tests |
| ENG-BE-011 | Errors for entitlement rejection state which entitlement was exceeded so the UI can explain it without guessing. | test | Contract tests (US-WFC-003, US-TIER-002) |
| ENG-BE-012 | Adjustment events are stored by a conditional put on the adjustment ID (EP-IDM). Adjustments that share a target and a prior version are all stored, the entry is derived as in conflict, and none is rejected as stale. Adjustments are never rejected because of entitlement limits (BR-TMR-013, BR-TMR-016). | test | Integration tests (US-TMR-011, US-TMR-014) |

## Enforcement points

Every enforcement point from the product tier document has an implementation rule here. The stories that prove each one are listed.

| EP | Implementation guidance | Proved by |
|---|---|---|
| EP-AUTH | Amplify Data `allow.owner()` or group rules per model, default-deny, no public models. | US-TIER-005, US-DAT-004 |
| EP-ENT | A Lambda (or data-layer hook) reads the entitlement record, which comes from configuration data, and calls the `entitlements` library. It never trusts claims sent by the client. | US-TIER-004, US-TIER-005, US-TIER-006 |
| EP-WFV | A workflow-write validator that calls the `workflow-engine` library. It rejects structural changes beyond the tier, and any write that would change a template version. | US-WFC-003, US-TPL-003 |
| EP-CNT | A DynamoDB conditional update against a per-user counter item, in the same transaction as the item create. | US-TIER-002, US-CTP-003 |
| EP-VER | A DynamoDB condition expression on the `version` attribute. A failed condition returns `STALE_VERSION`. | US-CNF-010, US-CNF-001 |
| EP-IDM | A conditional put of the idempotency key. A duplicate returns the original result. | US-SYN-007 |
| EP-TMR | A conditional write that fails if an active timer exists for the user. | US-TMR-004, US-CNF-008 |
| EP-EST | Delivery of per-step estimate detail and the full ruleset only to entitled tiers. The offline-estimation mechanism is decided in the data modeling roadmap phase. | US-EST-004 |
| EP-KNW | Delivery of only the core library to Free. | US-KNW-005 |
| EP-ANA | Analytics queries and history views limited to the tier's window. | US-ANA-006, US-ANA-007 |

## Environments, region and deployment

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-030 | The region is us-east-2. It is set explicitly in configuration and never inferred. | review | Code review |
| ENG-BE-031 | There are three environment types in one AWS account: developer sandbox, staging and production. `staging` branch deploys to staging and `master` deploys to production. Feature branches do not get their own environments. | review | Amplify Hosting branch configuration review |
| ENG-BE-032 | Resources are named and tagged with the environment so they are distinguishable in a shared account. | review | Code review of infrastructure |
| ENG-BE-033 | Sandboxes are per developer and temporary. A sandbox never receives production data. | review | Process |
| ENG-BE-034 | Nothing is provisioned without approval for the roadmap phase that needs it. | review | Process |

## Lambda runtime

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-040 | Every `defineFunction` sets `runtime: 24` explicitly. Amplify's default is the oldest Node LTS supported by Lambda, which is older than Node 24. | review | Code review |
| ENG-BE-041 | If Lambda in us-east-2 does not accept Node 24 at deployment time, the fallback is Node 22. The change needs an ADR and a note in this document. | review | Process |
| ENG-BE-042 | Function memory, timeout and log retention are set explicitly and kept small. Defaults are not relied on. | review | Code review |
| ENG-BE-043 | Functions are bundled with the exact versions in the lockfile. No dependencies are installed at run time. | review | Code review |

Support status as checked on 2026-11-09: the published `@aws-amplify/backend-function` types declare Node 18, 20, 22 and 24 as allowed runtime values. That confirms the type accepts 24. It does not confirm that a deployed function in us-east-2 runs on it, which is confirmed at the first deployment. Amplify's documentation page still says the default is Node 18, and the page is out of date compared to the package types.

## Secrets, IAM, logging and cost

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-BE-050 | Secrets use Amplify secrets (`secret()`), never code, environment files or committed config. | review, ci | Code review; GitHub secret scanning with push protection |
| ENG-BE-051 | IAM is least privilege. Functions get access only to the resources they need, granted through Amplify access configuration, not wildcards. | review | Code review |
| ENG-BE-052 | Logs are structured JSON and contain no PII, tokens or note contents. They carry a correlation ID. Log retention is set. | review, test | Code review; log redaction unit test |
| ENG-BE-053 | AWS Budgets and cost alerts exist per environment before anything is deployed to it. | review | Process checklist |
| ENG-BE-054 | AppSync real-time subscriptions are not used unless a spec justifies the cost. Synchronization uses queries and mutations. | review | Code review |
| ENG-BE-055 | Provisioned concurrency, reserved capacity and always-on resources need an ADR. | review | Code review |

## Backend pull request checklist

- [ ] Authorization is explicit for every new or changed model (ENG-BE-001).
- [ ] Any new limit, capability or tier behavior is enforced on the backend, with a test that calls the backend directly (ENG-BE-002).
- [ ] Mutating operations accept an idempotency key and are conditional on a version where the entity is mutable (ENG-BE-005, ENG-BE-006).
- [ ] No scans and no filtered list operations on hot paths. New queries are in the access-pattern list (ENG-BE-020, ENG-BE-021).
- [ ] Records carry the owner user ID (ENG-BE-007).
- [ ] Errors use typed codes (ENG-BE-010).
- [ ] The handler contains no business logic (ENG-BE-003).
- [ ] Lambda runtime, memory, timeout and log retention are set (ENG-BE-040, ENG-BE-042).
- [ ] No secrets, no PII in logs (ENG-BE-050, ENG-BE-052).
- [ ] Cost impact considered, including any always-on resource (ENG-BE-053 to ENG-BE-055).
- [ ] The rules and stories this change implements are cited (BR-*, US-*, EP-*).
