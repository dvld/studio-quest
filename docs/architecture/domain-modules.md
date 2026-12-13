# Domain Modules

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Decision: [ADR-0016](../adr/0016-library-dependency-matrix.md), accepted.

The domain is implemented as independent TypeScript libraries under `libs/*`, named `@studioquest/<module>`. They contain business logic only. They never import Angular, AWS packages, `idb` or browser-only APIs, so they can be tested with a fake clock and in-memory ports, in the browser and in Lambda. Each feature has exactly one owning module ([features.md](../product/features.md)).

## Module responsibilities

| Module | Responsibility | Owns | Does not own |
|---|---|---|---|
| `shared-kernel` | Common vocabulary and ports | Branded IDs, `Result` type, time types (`UtcTimestamp`, `MonotonicMs`, `DurationMs`), the `Clock`, `IdGenerator`, `Logger` and `DataPortability` ports, typed error codes | Any business rule |
| `identity` | Engineer profile and level; coordination of data export and deletion | Profile, engineer level | Authentication (Cognito), tier decisions |
| `entitlements` | Tier limits and capability checks | Entitlement configuration, decision functions, the `EntitlementProvider` port | Payment, subscription state source (deferred) |
| `projects` | Clients, projects, songs, collections, notes | The project hierarchy down to the project and song, project notes | Workflows, tasks |
| `knowledge` | Structured educational content | Content, level variants, content versions | Workflow structure |
| `workflow-engine` | Templates, composition, workflows, tasks, task state, review flags | Template versions, workflow configuration, task state | Estimates, time, content text |
| `estimation-engine` | Rulesets and estimates with explanations | Rulesets (data), estimates | Workflow structure |
| `time-tracking` | Timer events, time entries, interrupted-session recovery | Timer event model, elapsed-time derivation, recovery options, adjustment events and effective durations | Task state, synchronization |
| `sync` | Outbox, operation lifecycle, sync status, conflict detection and records, coordination | Operation envelope, state machines, retry policy, conflict records | Module-specific merge semantics (supplied by modules) |
| `analytics` | Productivity measures and observations | Measures, observation rules, recalculation functions | Source data |

## Boundaries per module

Each module lists the ports it defines, the ports it consumes, and the rules it implements. Ports not listed are not used.

| Module | Ports defined | Ports consumed | Main rules implemented |
|---|---|---|---|
| `shared-kernel` | `Clock`, `IdGenerator`, `Logger`, `DataPortability` | none | BR-TMR-004 (time types), BR-DAT-003, BR-PRF-001 (`EngineerLevel` shared vocabulary, [ADR-0031](../adr/0031-source-only-workspace-libraries.md)) |
| `identity` | `ProfileStore` | `Clock`, `IdGenerator`, `DataPortability` | BR-PRF-001 to BR-PRF-004, BR-DAT-001 to BR-DAT-004 |
| `entitlements` | `EntitlementProvider`, `EntitlementConfigSource` | `Clock` | BR-ENT-001 to BR-ENT-012, BR-WFC-001, BR-CTP-001 to BR-CTP-006 |
| `projects` | `ProjectStore` | `Clock`, `IdGenerator`, `EntitlementProvider` | BR-PRJ-001 to BR-PRJ-010 |
| `knowledge` | `ContentSource` | `Clock` | BR-KNW-001 to BR-KNW-007 |
| `workflow-engine` | `TemplateSource`, `WorkflowStore` | `Clock`, `IdGenerator`, `EntitlementProvider` | BR-TPL-001 to BR-TPL-006, BR-WFC-002 to BR-WFC-006, BR-TSK-001 to BR-TSK-007 |
| `estimation-engine` | `RulesetSource` | `Clock` | BR-EST-001 to BR-EST-007 |
| `time-tracking` | `TimerStore`, `HeartbeatStore` | `Clock`, `IdGenerator` | BR-TMR-001 to BR-TMR-016, BR-REC-001 to BR-REC-011 |
| `sync` | `OutboxStore`, `SyncTransport`, `ConnectivityMonitor`, `ConflictPolicy` registry, `Coordinator` | `Clock`, `IdGenerator`, `Logger` | BR-SYN-001 to BR-SYN-010, BR-CNF-001 to BR-CNF-010 |
| `analytics` | `MeasureSource` | `Clock` | BR-ANA-001 to BR-ANA-007 |

Notes:
- `ConflictPolicy` is the interface through which each owning module supplies its own compare and merge semantics to `sync`. The composition root registers the policies. `sync` imports none of the modules.
- `identity` coordinates export and deletion through `DataPortability`, which each module implements. `identity` imports no module.
- The module that owns an entity owns its schema (ADR-0018).

## Dependency matrix

A library may import only `shared-kernel` and the libraries listed here. This matrix is identical to [ADR-0016](../adr/0016-library-dependency-matrix.md) and to [architecture-rules.md](../development/architecture-rules.md).

| Library | May import |
|---|---|
| `shared-kernel` | nothing |
| `identity` | none |
| `entitlements` | none |
| `projects` | none |
| `knowledge` | none |
| `sync` | none |
| `time-tracking` | none |
| `workflow-engine` | none |
| `estimation-engine` | `workflow-engine` (types and read-only functions) |
| `analytics` | `workflow-engine`, `time-tracking`, `estimation-engine` (types and read-only functions) |

*Diagram: Allowed library dependencies*

```mermaid
graph TD
  analytics --> estimation["estimation-engine"]
  analytics --> timetracking["time-tracking"]
  analytics --> workflow["workflow-engine"]
  estimation --> workflow
  workflow --> sk["shared-kernel"]
  timetracking --> sk
  estimation --> sk
  analytics --> sk
  identity --> sk
  entitlements --> sk
  projects --> sk
  knowledge --> sk
  sync --> sk
```

The app and the backend depend on libraries. Libraries never depend on them.

## Cross-module references

References are by ID and version. Objects are never imported across modules.

| From | To | How it is referenced |
|---|---|---|
| Workflow | Knowledge content | Content ID and content version (BR-KNW-003) |
| Workflow | Song or project | Song ID or project ID (BR-PRJ-004) |
| Timer and time entries | Task | Task ID |
| Estimate | Workflow and ruleset | Workflow ID, template versions, ruleset version (BR-EST-003) |
| Analytics | Source records | Read through the `SourceRecordReader` port |

## Prohibited dependencies

Each row is enforced by at least one mechanism: an ESLint rule (`no-restricted-imports`, `no-restricted-globals`), TypeScript project references (`tsc --build`) or a package check in CI (ENG-ARC-001 to ENG-ARC-004).

| Rule | Prohibited | Enforcement |
|---|---|---|
| P-01 | Any `libs/*` importing `apps/web` or `amplify` | Project references, ESLint |
| P-02 | Any `libs/*` importing `@angular/*` | ESLint, package check |
| P-03 | Any `libs/*` importing `aws-amplify`, `@aws-amplify/*`, `aws-cdk-lib`, `constructs`, `@aws-sdk/*` or Lambda types | ESLint, package check |
| P-04 | Any `libs/*` importing `idb` or using `indexedDB`, `localStorage`, `sessionStorage`, `BroadcastChannel`, `navigator`, `window` or `document` | ESLint (`no-restricted-imports`, `no-restricted-globals`) |
| P-05 | Any `libs/*` reading the clock or generating IDs directly (`Date.now()`, `new Date()` with no argument, `performance.now()`, `Math.random()`, `crypto.randomUUID()`) outside the adapter | ESLint (`no-restricted-properties`, `no-restricted-globals`) |
| P-06 | `workflow-engine` importing `knowledge`, `projects`, `time-tracking`, `estimation-engine`, `analytics`, `sync`, `entitlements` or `identity` | ESLint, project references |
| P-07 | `time-tracking` importing any other module | ESLint, project references |
| P-08 | `sync` importing any other module | ESLint, project references |
| P-09 | `estimation-engine` importing anything except `shared-kernel` and `workflow-engine` | ESLint, project references |
| P-10 | `analytics` importing anything except `shared-kernel`, `workflow-engine`, `time-tracking` and `estimation-engine` | ESLint, project references |
| P-11 | `knowledge`, `projects`, `entitlements`, `identity` importing any other module | ESLint, project references |
| P-12 | Deep imports into another library (anything except `@studioquest/<module>`) | ESLint `no-restricted-imports` |
| P-13 | Dependency cycles between libraries | `tsc --build` |
| P-14 | A feature under `apps/web/src/app/features` importing another feature | ESLint `no-restricted-imports` |
| P-15 | Components, `shared/` or `features/` importing adapters, `idb`, the Amplify client or using `fetch` directly | ESLint `no-restricted-imports` |
| P-16 | Lambda handlers or resolvers containing business rules instead of calling a library | Code review (ENG-ARC-010) |
| P-17 | Any code using an extension point (`organizationId`, `externalRefs`, `SubscriptionState`) before the capability's spec is approved | Code review (ENG-ARC-021) |
| P-18 | Importing a payment provider, AI or DAW integration package | Code review of dependencies (ENG-ARC-022) |

## Where deferred capabilities attach

| Deferred capability | Extension point | Module |
|---|---|---|
| Payment provider and checkout | `SubscriptionState` read through `EntitlementProvider` | `entitlements` |
| Studio collaboration | Optional `organizationId`, membership concept | `projects`, `identity`, `entitlements` (no behavior) |
| AI integrations | Provider-agnostic interfaces for guidance and estimation | `knowledge`, `estimation-engine` |
| DAW integrations | Optional `externalRefs` on projects | `projects` |
| Advanced analytics infrastructure | Immutable event shapes; recalculation functions that can feed a future roll-up cache | `analytics` |

## Traceability

Every feature is owned by exactly one module in this document, as in the feature catalog: `identity` (FEAT-01, FEAT-14), `workflow-engine` (FEAT-02, FEAT-03, FEAT-13), `estimation-engine` (FEAT-04), `knowledge` (FEAT-05), `time-tracking` (FEAT-06, FEAT-12), `projects` (FEAT-07), `analytics` (FEAT-08), `sync` (FEAT-09, FEAT-11), `entitlements` (FEAT-10). Related engineering rules: ENG-ARC-001 to ENG-ARC-022, ENG-TS-030.
