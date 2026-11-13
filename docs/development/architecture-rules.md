# Architecture Rules

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md). Module ownership comes from [features.md](../product/features.md).

StudioQuest is a modular monolith: one Angular application, one Amplify backend, and a set of pure TypeScript domain libraries. There are no microservices. The goal of these rules is that the business logic can be tested without Angular, a browser or AWS, and that the boundaries stay that way.

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Repository layout

```
studio-quest/
  apps/web/                Angular application (UI, adapters, composition root)
  libs/
    shared-kernel/         IDs, result types, branded types, ports (Clock, IdGenerator, Logger)
    identity/              engineer profile, engineer level, data export/deletion coordination
    entitlements/          tier limits and capability checks
    projects/              clients, projects, songs, collections
    workflow-engine/       templates, versions, composition, workflows, tasks, review flags
    estimation-engine/     rulesets, estimates, explanations
    knowledge/             structured educational content, level variants
    time-tracking/         timer events, time entries, recovery logic
    sync/                  outbox, sync status, conflict detection, conflict records
    analytics/             measures, roll-up definitions, observations
  amplify/                 Amplify Gen 2 backend (auth, data, functions)
  tools/                   repository tooling, for example docs-check (not application code)
  docs/                    product, development, architecture and ADRs
  .kiro/                   steering and specs
```

Each library is an npm workspace package named `@studioquest/<module>` with a single public entry point.

## Dependency direction

```mermaid
graph TD
  web[apps/web] --> libs[libs/*]
  amp[amplify] --> libs
  libs --> sk[shared-kernel]
```

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-ARC-001 | Dependencies point one way: `apps/web` and `amplify` depend on `libs/*`. Libraries depend only on other libraries as allowed by the matrix below, and all of them may depend on `shared-kernel`. Libraries never depend on `apps/web` or `amplify`. | lint, ci | ESLint `no-restricted-imports`; TypeScript project references (`tsc --build`) |
| ENG-ARC-002 | Domain libraries (`libs/*`) never import Angular or AWS-specific packages. Forbidden: `@angular/*`, `aws-amplify`, `@aws-amplify/*`, `aws-cdk-lib`, `constructs`, `@aws-sdk/*`, `aws-lambda` types, and browser-only APIs such as `indexedDB`. `idb` is also forbidden in libraries, and lives in adapters. | lint | ESLint `no-restricted-imports` and `no-restricted-globals` scoped to `libs/**` |
| ENG-ARC-003 | Libraries have no dependency cycles. | ci | `tsc --build` (project references reject cycles) |
| ENG-ARC-004 | Libraries import each other only through the public entry point (`@studioquest/<module>`). | lint | ESLint `no-restricted-imports` deep-path patterns |

### Allowed library dependencies

A library may import only what its row lists, plus `shared-kernel`. This matrix was approved in roadmap phase 03 ([ADR-0016](../adr/0016-library-dependency-matrix.md)). The prohibited dependencies are listed in [domain-modules.md](../architecture/domain-modules.md).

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

Cross-module references are by ID and version, never by importing objects:
- A workflow refers to knowledge content by content ID and version (BR-KNW-003). `workflow-engine` does not import `knowledge`.
- A workflow refers to its song or project by ID. `projects` and `workflow-engine` do not import each other.
- A timer refers to its task by ID. `time-tracking` does not import `workflow-engine`.
- `sync` knows nothing about the modules. Each module supplies its own compare and merge semantics through an interface that the app registers (see ENG-ARC-008).
- `identity` coordinates export and deletion through a `DataPortability` port defined in `shared-kernel`. Each module implements it.
- `entitlements` is asked, never imported: modules receive an `EntitlementProvider` port.

## Ports and adapters

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-ARC-005 | Domain libraries depend on interfaces (ports) and never on infrastructure. Infrastructure implementations (adapters) live in `apps/web/src/app/core/adapters` for the browser and in `amplify` for the backend. Adapters for IndexedDB (`idb`), the Amplify client and AppSync live in the browser adapters. | lint, review | ESLint boundary rules; code review |
| ENG-ARC-006 | The standard ports are defined in `shared-kernel`: `Clock` (wall clock and monotonic clock), `IdGenerator`, `Logger`, `DataPortability`. Other ports belong to the module that needs them (for example `OutboxStore`, `SyncTransport`, `EntitlementProvider`). | review | Code review |
| ENG-ARC-007 | Every port has an in-memory test implementation provided by the library, so the library is testable without a browser or the network (US-SYN-012). | test | Unit tests that use the in-memory implementations |
| ENG-ARC-008 | The `sync` library is a separately testable domain behind clear interfaces: `OutboxStore` (durable local persistence), `SyncTransport` (server round trips), `ConflictResolver` registry (supplied by modules), `ConnectivityMonitor`. Amplify DataStore is not used. | test, review | Sync unit and integration tests; code review |
| ENG-ARC-009 | The composition root (`apps/web/src/app/app.config.ts` and `amplify/backend.ts`) is the only place that binds ports to adapters. | review | Code review |

## Business logic placement

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-ARC-010 | Business rules live in libraries. Components, route guards, Lambda handlers and resolvers contain only glue: they parse input, call a library function, and map the result. | review | Code review |
| ENG-ARC-011 | A rule needed in both the browser and the backend is written once in a library and used by both. The backend remains the enforcement (BR-ENT-001). | review | Code review |
| ENG-ARC-012 | Configurable data (estimation rulesets, entitlement limits, the recovery trigger, the heartbeat interval, the discrepancy limit) is data read through a port or config object, never a constant inside logic. | review, test | Code review; unit tests that change the config without changing code |
| ENG-ARC-013 | Domain events and entities are plain data (serializable). They carry the owner user ID (BR-DAT-004) and a version attribute for mutable entities (BR-CNF-001). | test | Unit tests, schema tests |

## Extension points for deferred capabilities

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-ARC-020 | Extension points exist as optional fields or interfaces only: `organizationId`, `externalRefs`, the `SubscriptionState` interface, provider-agnostic guidance and estimation interfaces, and aggregable event shapes. They contain no behavior. | review | Code review |
| ENG-ARC-021 | No code path may use an extension point until a spec for the deferred capability is approved. | review | Code review |
| ENG-ARC-022 | Payment provider SDKs, AI SDKs and DAW integration libraries are not added until the corresponding deferred decision is made. | review | Code review of dependency changes |

## Enforcement plan

Boundaries are enforced by two independent mechanisms so that one failing silently does not hide a violation:

1. **ESLint `no-restricted-imports` and `no-restricted-globals`**, configured per path (`libs/**`, `apps/web/src/app/features/**`, `apps/web/src/app/shared/**`). This needs no extra plugin. A boundary plugin (such as `eslint-plugin-boundaries` or an import plugin) is optional, and adopting one needs approval as a new dependency in roadmap phase 04.
2. **TypeScript project references** with `tsc --build`. A library that imports something it did not declare, or a cycle, fails to compile.

A third check runs in CI: a small script (written in roadmap phase 04) that reads each library's `package.json` and fails if a forbidden package appears in `dependencies` or `peerDependencies`.

## Decisions made in roadmap phase 03

- The allowed-dependency matrix above is approved ([ADR-0016](../adr/0016-library-dependency-matrix.md)).
- The IndexedDB adapters stay in `apps/web/src/app/core/adapters`, written without Angular imports, and the placement is revisited after Spike 1 ([ADR-0017](../adr/0017-indexeddb-adapter-placement.md)). The rule that libraries do not import `idb` holds either way.
- Schemas are the single source of truth at boundaries. The validation package is Valibot ([ADR-0030](../adr/0030-valibot-for-boundary-validation.md), principle in [ADR-0018](../adr/0018-boundary-validation-with-schemas.md)).
