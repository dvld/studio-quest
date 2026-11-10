# ADR-0016: Adopt a strict library dependency matrix and prohibited-dependency table

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D1

## Context

The architecture rules proposed a dependency matrix between domain libraries in roadmap phase 02 and left it open. The libraries must stay framework-independent, testable without a browser, and free of cycles. Options were a strict ID-based matrix, a looser one, or a shared contracts package.

## Decision

The strict matrix is adopted. A library may import only `shared-kernel` and the libraries listed below. Cross-module references are by ID and version, never by importing another module's objects.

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

The prohibited dependencies are listed in `docs/architecture/domain-modules.md`. In summary: no library imports `apps/web`, `amplify`, Angular, AWS packages, `idb` or browser-only APIs, and no library imports a library not listed for it above. A new dependency between libraries needs an ADR.

## Consequences

- Maximum independence and testability. Cycles are impossible by construction.
- Some identifiers and small types are shared through `shared-kernel`, which must be kept small.
- Enforcement uses ESLint `no-restricted-imports`, TypeScript project references and a package check (ENG-ARC-001 to ENG-ARC-004).

## Alternatives considered

- **A looser matrix:** coupling and cycles tend to creep back in.
- **A separate contracts package:** another package to maintain, and it tends to become a dumping ground.

## Related

ENG-ARC-001 to ENG-ARC-004, ENG-TS-030, ADR-0002, `docs/architecture/domain-modules.md`.

## Review trigger

A feature cannot be built without a dependency not on the matrix.
