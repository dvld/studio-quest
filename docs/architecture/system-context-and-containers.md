# System Context and Containers

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

## System context

StudioQuest is used by one engineer at a time in a browser. Its trust boundary is the network edge between the browser and AWS. Deferred integrations appear only as extension points and are not built.

*Diagram: System context*

```mermaid
graph LR
  eng["Engineer (browser or installed PWA)"]
  sq["StudioQuest system"]
  mail["Email delivery for Cognito messages (sender to verify)"]
  pay["Payment provider (deferred)"]
  daw["DAWs (deferred)"]
  ai["AI services (deferred)"]
  studio["Studio collaborators (deferred)"]
  eng --> sq
  sq --> mail
  sq -.-> pay
  sq -.-> daw
  sq -.-> ai
  sq -.-> studio
```

Dashed lines are extension points only. They have no implementation in the MVP.

## Containers

*Diagram: Container view*

```mermaid
graph TB
  subgraph Browser["Browser (untrusted)"]
    spa["Angular SPA with PWA shell"]
    sw["Service worker: shell and static assets only"]
    idb["IndexedDB: per-account data, outbox, timer events, leases"]
    bc["BroadcastChannel: tab coordination"]
  end
  subgraph AWS["AWS account, us-east-2 (trusted)"]
    host["Amplify Hosting"]
    cog["Amazon Cognito"]
    api["AppSync GraphQL API (Amplify Data)"]
    fn["Lambda functions"]
    ddb["DynamoDB"]
    cw["CloudWatch Logs"]
    bud["AWS Budgets"]
  end
  spa --> sw
  spa --> idb
  spa --> bc
  spa --> host
  spa --> cog
  spa --> api
  api --> ddb
  api --> fn
  fn --> ddb
  fn --> cw
  api --> cw
```

## Container responsibilities

| Container | Responsibility | Must never |
|---|---|---|
| Angular SPA | UI, feature services, composition of libraries and adapters | Contain business rules, call IndexedDB or AWS directly from components, make entitlement decisions that matter |
| Service worker | Cache the application shell and static assets, handle updates | Cache API responses or user data |
| IndexedDB | Durable local store: entities, timer events, heartbeat, outbox, conflict records, leases | Hold credentials or tokens in application records, share data between accounts |
| BroadcastChannel | Tell other tabs of the same account about changes and lease events | Carry data that is not also in IndexedDB |
| Amplify Hosting | Build and serve the application per branch | Hold application data |
| Amazon Cognito | Authentication, tokens, MFA, account recovery | Hold application data |
| AppSync / Amplify Data | The API: authorization, mutations, queries | Contain business logic beyond calling libraries |
| Lambda | Write gateway and administrative functions that call libraries | Hold state, contain business rules of its own |
| DynamoDB | Durable server-side store, owner-keyed | Be scanned in application paths |
| CloudWatch Logs | Operational logs without PII | Hold note, client or token contents |
| AWS Budgets | Cost alerts per environment | Control resources |

## Trust boundary

Everything in the browser is untrusted: the code can be modified, the local data can be edited, and queued operations can be forged. The backend therefore re-validates every operation, re-checks authorization and entitlements, re-checks versions and idempotency, and takes receipt time from its own clock (BR-ENT-001, BR-ENT-012, BR-TMR-005). Local data is never used as proof of anything.

## Quality attributes and how containers satisfy them

| Attribute | How it is satisfied |
|---|---|
| Offline operation | Local-first writes to IndexedDB, durable outbox, service worker for the shell (BR-SYN-001, BR-SYN-002) |
| Data integrity | Append-only time events, versions on mutable entities, idempotency keys, no silent overwrites |
| Security | Backend-enforced authorization and entitlements, owner-keyed data, strict CSP, no tokens in application records |
| Testability | Libraries with ports, in-memory implementations, fake clocks |
| Cost control | Serverless on-demand services, no subscriptions, no provisioned capacity, budgets per environment |
| Maintainability | Clear module boundaries, ADRs, generated traceability |

## Traceability

Related requirements: REQ-SYN, REQ-TIER, REQ-DAT. Features: FEAT-09, FEAT-10. Engineering rules: ENG-ARC-001, ENG-ARC-005, ENG-SEC-001. Details: [domain-modules.md](domain-modules.md), [frontend-architecture.md](frontend-architecture.md), [backend-and-aws.md](backend-and-aws.md).
