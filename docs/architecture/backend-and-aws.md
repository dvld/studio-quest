# Backend and AWS Architecture

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Engineering rules: [backend-standards.md](../development/backend-standards.md). Enforcement points are defined in [tiers.md](../product/tiers.md). Decisions: [ADR-0023](../adr/0023-appsync-mutations-and-derived-analytics.md), [ADR-0024](../adr/0024-ownership-model.md), [ADR-0025](../adr/0025-aws-account-and-environments.md).

The backend is AWS Amplify Gen 2 in `amplify/`, deployed with AWS CDK through Amplify, in region **us-east-2**. Nothing is provisioned until the relevant roadmap phase is approved. The DynamoDB keys are in [data-model.md](data-model.md), section 7 (ADR-0045). The Amplify Data schema is written when the backend is built. Items marked **Proposed** or **Unverified** are open.

## 1. AWS services for the MVP

| Service | Responsibility | Key choices | Main cost drivers |
|---|---|---|---|
| Amplify Hosting | Build and serve the Angular app per branch (`staging`, `master`) | Custom security headers (CSP), build image Node version (Node 24.22.3 verified at gate G2, R-02 Closed) | Build minutes, data transfer, requests |
| Amazon Cognito | Authentication, tokens, MFA, recovery | User pool per environment, provisional settings in ADR-0019 | Active users, feature plan (**Unverified**: the sandbox pool did not report its plan, R-19) |
| AWS AppSync (Amplify Data) | GraphQL API: queries and mutations, authorization | Owner-based authorization, no real-time subscriptions | Requests and data transfer |
| Amazon DynamoDB | Durable owner-keyed storage | On-demand capacity, transactions for atomic writes, TTL for idempotency records, point-in-time recovery for production (**Proposed**) | Read and write units, storage, backups |
| AWS Lambda | Write gateway and admin functions calling libraries | `runtime: 24` (verified in Spike 2, R-03 Closed), small memory, short timeout, set log retention | Invocations and duration |
| Amazon CloudWatch Logs | Operational logs without PII | Retention set, structured JSON | Ingestion and storage |
| AWS IAM | Least-privilege access | Roles scoped per function and environment | None |
| AWS Budgets | Cost alerts per environment | See [environments-and-cost.md](environments-and-cost.md) | None or small |

**Not used in the MVP:** real-time subscriptions, DynamoDB Streams, analytics roll-up infrastructure (deferred, ADR-0023), WAF, API Gateway, provisioned capacity, always-on resources, a separate REST API. Each would need an ADR.

*Diagram: Backend components*

```mermaid
graph LR
  app["Angular app and sync engine"] --> appsync["AppSync GraphQL API"]
  appsync --> auth["Owner-based authorization"]
  appsync --> gw["Write gateway Lambda (Proposed)"]
  appsync --> ddb["DynamoDB tables"]
  gw --> libs["Domain libraries"]
  gw --> ddb
  admin["Admin tier function (development and staging only)"] --> ddb
```

## 2. Write path and read path

**Write path.** The browser sends operations from the outbox through AppSync GraphQL custom mutations, each handled by a Node 24 Lambda **write gateway** that calls the domain libraries and applies the operation as one DynamoDB transaction (ADR-0042, decided after Spike 2). Generated model mutations stay disabled for clients, because they cannot combine an idempotency marker, a counter or a lock with the write. Amplify DataStore is not used (ADR-0003).

**Read path.** Delta reads use GraphQL queries over owner-keyed, update-ordered access patterns, with a cursor (see [offline-and-sync.md](offline-and-sync.md), section 10). No subscriptions. Reads of reference data (built-in templates, knowledge content, rulesets) are filtered by entitlement (EP-KNW, EP-EST).

## 3. How an operation is applied on the server

1. Authenticate and identify the owner from the token. Authorization is default-deny (EP-AUTH).
2. Validate the operation against its schema, reject unknown fields (`VALIDATION_FAILED`).
3. Look up the idempotency record. A repeat returns the stored result (EP-IDM).
4. Check entitlements and tier capability by calling the `entitlements` library with configuration data (EP-ENT). Timer events, including adjustment events, are exempt from entitlement rejection (BR-ENT-006, BR-TMR-013).
5. For workflow writes, validate structure against the tier and reject any write to a template version (EP-WFV).
6. For creations with limits, update the per-user counter conditionally in the same transaction (EP-CNT).
7. For mutable entities, apply the change conditionally on the base version (EP-VER). A failed condition returns `STALE_VERSION`.
8. For a timer `start`, fail if an active session exists (EP-TMR, `ACTIVE_TIMER_EXISTS`). For an adjustment event, store it by a conditional put on the adjustment ID. Adjustments with the same target and prior version are all stored and the entry is derived as in conflict, and none is rejected as stale (BR-TMR-016, ENG-BE-012).
9. Write the entity, the idempotency record and the counter in one DynamoDB transaction, taking the receipt timestamp from the server clock.
10. Return the new version or a typed error code.

*Diagram: Applying an operation*

```mermaid
flowchart TD
  A["Operation received"] --> B["Authorize owner"]
  B --> C["Validate schema"]
  C --> D{"Idempotency record exists?"}
  D -- yes --> R["Return stored result"]
  D -- no --> E["Entitlement and structure checks"]
  E -- rejected --> X["Return typed error"]
  E -- ok --> F["Transaction: conditional write, counter, idempotency record"]
  F -- condition failed --> X
  F -- ok --> G["Return new version"]
```

## 4. Enforcement point realization

| EP | Realization in the architecture | Proving stories |
|---|---|---|
| EP-AUTH | Amplify Data owner-based authorization on every model, default-deny, owner is the Cognito subject | US-TIER-005, US-DAT-004 |
| EP-ENT | The write gateway calls `entitlements` with configuration data and the engineer's entitlement record (ADR-0042) | US-TIER-004, US-TIER-005, US-TIER-006 |
| EP-WFV | The write path calls `workflow-engine` validation and rejects structure beyond the tier and any write to a template version | US-WFC-003, US-TPL-003 |
| EP-CNT | A conditional counter update inside the same transaction as the create | US-TIER-002, US-CTP-003 |
| EP-VER | A condition expression on the `version` attribute, with a `STALE_VERSION` result | US-CNF-010, US-CNF-001 |
| EP-IDM | Client IDs for creations and events, plus a conditional put of an operation marker in the same transaction, with a 90-day time to live (retention policy in [offline-and-sync.md](offline-and-sync.md), section 6). Verified in Spike 2 | US-SYN-007 |
| EP-TMR | A conditional write that fails if an active timer exists, using a per-user active-session item | US-TMR-004, US-CNF-008 |
| EP-EST | The gateway computes the total estimate for Free. Only entitled tiers receive the full ruleset through the reader function (ADR-0045) | US-EST-004 |
| EP-KNW | The reader function returns only the core library to Free (ADR-0045) | US-KNW-005 |
| EP-ANA | Analytics queries and history views are limited to the tier's window | US-ANA-006 |

## 5. Access pattern catalog (architecture level)

These are the questions the system must answer without a table scan. Keys and indexes are in [data-model.md](data-model.md), section 7 (ADR-0045).

| ID | Question | Serves |
|---|---|---|
| AP-01 | All projects of an owner, with active-project counting | US-PRJ-001, US-TIER-002 |
| AP-02 | Clients of an owner, with counting | US-PRJ-002, US-TIER-002 |
| AP-03 | Songs of a project | US-PRJ-003 |
| AP-04 | Workflows of a project or song | US-PRJ-004 |
| AP-05 | Task states of a workflow | US-TSK-001, US-TSK-006 |
| AP-06 | Flagged tasks of a project | US-TSK-006 |
| AP-07 | Notes of a project | US-PRJ-007 |
| AP-08 | Timer events and adjustment events of a session or entry, and the active session of a user | US-TMR-004, US-TMR-007 |
| AP-09 | Timer events and time entries of an owner within a date window, paginated | US-ANA-001, US-ANA-006 |
| AP-10 | Changes since a cursor for each entity type, per owner, ordered by server update time | Delta pull, US-SYN-005 |
| AP-11 | Idempotency lookup by owner and operation ID | US-SYN-007 |
| AP-12 | Open conflict metadata for an owner. **Not served by the server in the MVP** (conflicts are local, ADR-0045). `US-CNF-009` needs only the local status | US-CNF-009 |
| AP-13 | Built-in template versions and content by ID and version | US-TPL-001, US-KNW-001 |
| AP-14 | Entitlement record and counters of an owner | US-TIER-002, US-TIER-004 |
| AP-15 | All records of an owner by type, for export and deletion | US-DAT-001, US-DAT-002 |

No pattern depends on scanning a table. Analytics (AP-09) read source events scoped to the authenticated owner, within a date window, with pagination, and are calculated by the `analytics` library through the `MeasureSource` port (ADR-0023, BR-ANA-004 as revised by approved PC-01). A future roll-up would sit behind the same port.

## 6. DynamoDB considerations

- **Table layout:** Amplify Data creates a table per model by default (verified in Spike 2). Transactions across those tables work when the writer is granted access to each of them. Passing table names into the AppSync API created a circular dependency between stacks, so the write gateway gets them through its own environment instead. Single-table design is not assumed. The data modeling roadmap phase decides whether to stay with the default or use a custom layout.
- **Keys:** owner-prefixed partitioning, matching ADR-0024. Keys cannot be changed in place, so changes need an ADR (ENG-BE-009).
- **Hot partitions:** one owner is one engineer, so volume per partition is small. Reference data (templates, content) is read-heavy and cacheable.
- **Item size:** DynamoDB has a 400 KB item limit. The note size limit and the shape of a workflow configuration document are set well below it in the data model (a workflow is a bounded document).
- **Transactions:** operations that combine an entity write, a counter and an idempotency record use transactional writes. The maximum number of items per transaction is respected by design.
- **TTL:** used for operation markers, which expire after 90 days (approved policy, offline-and-sync.md, section 6).
- **Capacity:** on-demand. Provisioned capacity needs an ADR (ENG-BE-025).
- **Backups:** point-in-time recovery for production is **Proposed** and its cost is added to the model. Staging and sandboxes do not need it.
- **Deletion and export:** every record is reachable by owner key (AP-15), so export and deletion do not scan.

## 7. Lambda functions

| Function | Purpose | Environments |
|---|---|---|
| Write gateway | Applies every client write as in section 3 by calling libraries, as one DynamoDB transaction (ADR-0042). Its latency and cold starts are measured in the Spike 4 sandbox window | All |
| Reader | Serves timer event history (windowed by tier), knowledge content and rulesets through the `entitlements` library. Shares code with the write gateway (ADR-0045). Latency and cold starts are measured with the gateway (R-78) | All |
| Tier administration | Sets an engineer's tier through a backend entitlement (BR-ENT-007) | Development and staging only |
| Cognito triggers (for example post-confirmation to create a profile) | Only if the design needs them | All, **Proposed** |

All functions set `runtime: 24`, memory, timeout and log retention explicitly (ENG-BE-040, ENG-BE-042). A deployed Node 24 function ran in us-east-2 in Spike 2 (Node v24.24.0 on arm64, R-03 Closed). The fallback stays Node 22 by ADR (ENG-BE-041).

## 8. Typed error codes

`ENTITLEMENT_EXCEEDED`, `CAPABILITY_NOT_ALLOWED`, `STALE_VERSION`, `DUPLICATE_OPERATION`, `ACTIVE_TIMER_EXISTS`, `VALIDATION_FAILED`, `NOT_FOUND`, `FORBIDDEN` (ENG-BE-010, ENG-BE-011). Each maps to a sync outcome in [offline-and-sync.md](offline-and-sync.md), section 7.

## 9. Logging, secrets and monitoring

- Structured JSON logs with a correlation ID, no PII, tokens or note content (ENG-BE-052).
- Secrets only through Amplify secrets (ENG-BE-050). No secrets in the repository.
- Alarms on errors, throttling and unusual cost are set per environment before launch (roadmap phase 15). Budgets are described in [environments-and-cost.md](environments-and-cost.md).

## 10. Traceability

Related requirements: REQ-TIER, REQ-ANA, REQ-DAT, REQ-SYN. Related rules: BR-ENT-001 to BR-ENT-012, BR-ANA-004, BR-DAT-004, BR-SYN-003, BR-CNF-001. Related engineering rules: ENG-BE-001 to ENG-BE-055.
