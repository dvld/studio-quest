# StudioQuest Architecture

Status: Phase 03 (roadmap phase), draft for approval. Terms are defined in the [glossary](../product/glossary.md). Product behavior is defined in [docs/product](../product/mvp.md), engineering rules in the [constitution](../development/constitution.md), and decisions in the [ADR log](../adr/README.md).

This is the architecture of the StudioQuest MVP: a responsive Angular 22 single-page application with PWA capabilities, framework-independent TypeScript domain libraries, a local IndexedDB store with a custom synchronization outbox, and an AWS Amplify Gen 2 backend (Cognito, AppSync / Amplify Data, DynamoDB, Lambda) in region us-east-2. `master` is production and `staging` is integration.

**Roadmap phase 04 built the repository foundation: the application shell, the ten libraries, the backend definition as local code, the tests and CI. No product feature is implemented, and nothing is provisioned or deployed.** The evidence for the compatibility risks is in [compatibility-validation.md](compatibility-validation.md). Items marked **Proposed** need validation or your approval. Items marked **Unverified** depend on facts that have not been tested.

## Reading order

1. [System context and containers](system-context-and-containers.md): what the system is and its major parts.
2. [Domain modules](domain-modules.md): responsibilities, dependency matrix and prohibited dependencies.
3. [Frontend architecture](frontend-architecture.md): the Angular application, PWA shell and local persistence responsibilities.
4. [Backend and AWS](backend-and-aws.md): AWS services, write and read paths, enforcement points and access patterns.
5. [Environments and cost](environments-and-cost.md): account organization, deployment boundaries, budgets and the pre-launch account review.
6. [Offline and synchronization](offline-and-sync.md): persistence, outbox, ordering, retries, status, migrations, conflicts and analytics recalculation.
7. [Timer reliability](timer-reliability.md): timer events, clocks, recovery and failure scenarios.
8. [Security and authentication](security-and-authentication.md): Cognito, authorization, local data handling, encryption evaluation and risks.
9. [Data flows](data-flows.md): end-to-end flows.
10. [Spikes](spikes/README.md): validation work. Spikes 1 to 4 are done ([Spike 1 findings](spikes/spike-1-findings.md), [Spike 2 findings](spikes/spike-2-findings.md), [Spike 3 findings](spikes/spike-3-findings.md), [Spike 4 findings](spikes/spike-4-findings.md)).
11. [Decision register](decision-register.md), [risk register](risk-register.md) and [proposed rule changes](proposed-rule-changes.md).

## Document index

| Document | Contents | Status |
|---|---|---|
| [system-context-and-containers.md](system-context-and-containers.md) | System context, containers, trust boundary | Draft |
| [domain-modules.md](domain-modules.md) | Modules, ports, dependency matrix, prohibited dependencies | Draft |
| [frontend-architecture.md](frontend-architecture.md) | Angular layers, adapters, state, PWA | Draft |
| [compatibility-validation.md](compatibility-validation.md) | Evidence for R-01, R-04 and R-05 and the IndexedDB adapter proof | Evidence (roadmap phase 04) |
| [evidence/phase-04-compatibility-results.md](evidence/phase-04-compatibility-results.md) | Generated results of the compatibility run, with the commit tested and the browser builds | Evidence (generated) |
| [backend-and-aws.md](backend-and-aws.md) | AWS services, write path, enforcement points, access patterns | Draft |
| [data-model.md](data-model.md) | Entities, ownership, versions and the queries each must serve (roadmap phase 06, M1) | Draft |
| [environments-and-cost.md](environments-and-cost.md) | Environments, deployment boundaries, budgets | Draft |
| [offline-and-sync.md](offline-and-sync.md) | Offline-first design and synchronization | Draft |
| [timer-reliability.md](timer-reliability.md) | Timer model and recovery | Draft |
| [security-and-authentication.md](security-and-authentication.md) | Security architecture | Draft |
| [data-flows.md](data-flows.md) | Data-flow diagrams | Draft |
| [risk-register.md](risk-register.md) | Risks and carried-forward items | Draft |
| [decision-register.md](decision-register.md) | Decisions and their ADRs | Draft |
| [proposed-rule-changes.md](proposed-rule-changes.md) | Changes to approved rules: PC-01 to PC-04 approved and applied | Draft |
| [spikes/README.md](spikes/README.md) | Spike program | Proposed |
| [spikes/spike-1-indexeddb-persistence.md](spikes/spike-1-indexeddb-persistence.md) | Spike 1 plan | Done |
| [spikes/spike-1-findings.md](spikes/spike-1-findings.md) | Spike 1 findings: recommendation adjust (ADR-0040) | Evidence (roadmap phase 05) |
| [spikes/spike-2-appsync-synchronization.md](spikes/spike-2-appsync-synchronization.md) | Spike 2 plan | Done |
| [spikes/spike-3-timer-recovery.md](spikes/spike-3-timer-recovery.md) | Spike 3 plan | Done |
| [spikes/spike-3-findings.md](spikes/spike-3-findings.md) | Spike 3 findings: recommendation adjust (ADR-0041) | Evidence (roadmap phase 05) |
| [spikes/gate-g3-request.md](spikes/gate-g3-request.md) | Gate G3 request: the developer sandbox for Spikes 2 and 4 | Approved |
| [spikes/spike-2-findings.md](spikes/spike-2-findings.md) | Spike 2 findings: recommendation adjust (ADR-0042) | Evidence (roadmap phase 05) |
| [spikes/spike-4-conflict-detection-and-resolution.md](spikes/spike-4-conflict-detection-and-resolution.md) | Spike 4 plan | Done |
| [spikes/spike-4-findings.md](spikes/spike-4-findings.md) | Spike 4 findings: recommendation adjust (ADR-0043) | Evidence (roadmap phase 05) |

## Decisions recorded in Phase 03

ADR-0016 to ADR-0026 (see the [ADR index](../adr/README.md) and the [decision register](decision-register.md)). In short: strict library dependency matrix; IndexedDB adapters in the app without Angular imports; schemas at boundaries; provisional Cognito settings; explicit handling of local data with isolated namespaces; no application-level encryption in the MVP with a mandatory reassessment before public launch; command-style synchronization with per-entity versions and explicit conflict resolution; AppSync GraphQL mutations with a custom outbox and no DataStore; analytics derived from source records with roll-ups deferred; individual ownership with an extension point for organizations; one AWS account in us-east-2 with a pre-launch account review; the Angular service worker for the shell only (provisional); and BroadcastChannel and IndexedDB coordination between tabs.

## Diagram inventory

Every diagram is Mermaid, embedded in its document, and preceded by a line `Diagram: <caption>`. The documentation checker verifies that each row below exists.

| Caption | Document |
|---|---|
| System context | system-context-and-containers.md |
| Container view | system-context-and-containers.md |
| Allowed library dependencies | domain-modules.md |
| Angular application layers | frontend-architecture.md |
| PWA offline states | frontend-architecture.md |
| Backend components | backend-and-aws.md |
| Applying an operation | backend-and-aws.md |
| Environments and deployment boundaries | environments-and-cost.md |
| Outbox operation lifecycle | offline-and-sync.md |
| Synchronization status | offline-and-sync.md |
| Conflict detection and resolution | offline-and-sync.md |
| Lease acquisition and takeover | offline-and-sync.md |
| Timer session states | timer-reliability.md |
| Interrupted-session recovery | timer-reliability.md |
| Sign-in and local data unlock | security-and-authentication.md |
| Account recovery | security-and-authentication.md |
| Sign-out with unsynchronized data | security-and-authentication.md |
| Account deletion and local cleanup | security-and-authentication.md |
| Online write | data-flows.md |
| Offline write and sync | data-flows.md |
| Timer session with interruption | data-flows.md |
| Duplicate delivery | data-flows.md |
| Stale write creates a conflict | data-flows.md |
| Conflict resolution | data-flows.md |
| Entitlement rejection | data-flows.md |
| Analytics recalculation from source records | data-flows.md |
| Knowledge content caching | data-flows.md |
| Data export | data-flows.md |
| Time correction | timer-reliability.md |
| Overlapping correction confirmation | timer-reliability.md |
| Concurrent adjustment resolution | timer-reliability.md |
| Time correction pending and confirmed | data-flows.md |
| Concurrent time adjustments | data-flows.md |

## Traceability to earlier roadmap phases

| Source | Where it is addressed |
|---|---|
| The eight MVP offline acceptance areas | [offline-and-sync.md](offline-and-sync.md), section 18 |
| BR-SYN and BR-CNF rules | [offline-and-sync.md](offline-and-sync.md), section 18 |
| BR-TMR and BR-REC rules | [timer-reliability.md](timer-reliability.md), section 12 |
| The ten enforcement points | [backend-and-aws.md](backend-and-aws.md), section 4 |
| Library boundaries (ENG-ARC) | [domain-modules.md](domain-modules.md) |
| Security rules (ENG-SEC) | [security-and-authentication.md](security-and-authentication.md) |
| Open items from earlier roadmap phases | [risk-register.md](risk-register.md) |
