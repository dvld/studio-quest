# ADR-0018: Use schemas as the single source of truth at system boundaries

- Status: Accepted (principle only; the package was chosen in [ADR-0030](0030-valibot-for-boundary-validation.md))
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D3

## Context

Untrusted data crosses many boundaries: IndexedDB reads, API responses, Lambda inputs, operation payloads in the outbox, and queued operations written by older app versions. Hand-written type guards are repetitive and drift from the types they guard. A schema library derives the types from the schemas.

## Decision

At each boundary, a schema is the single source of truth: the TypeScript type is derived from the schema, and the same schema validates the data. This applies to operation payloads, stored records, API inputs and outputs, and configuration data. Schemas live next to the module that owns the data and are used by the browser adapters and the Lambda handlers.

No validation package is selected or installed in this roadmap phase. The package is selected in roadmap phase 04 after a comparison of bundle size, Lambda fit, maintenance and license, and it needs your approval at that time. Until then no code is written.

## Consequences

- Fewer drift bugs, consistent validation errors, and versioned payload schemas for queued operations.
- A new dependency will be added later and must pass the dependency policy (ENG-TS-052).
- The ADR does not decide the library, so the choice is not yet visible in the approved technology list.

## Alternatives considered

- **Hand-written guards in `shared-kernel`:** no dependency, but error-prone at this number of boundaries.
- **Generated Amplify Data types only:** covers API shapes only, not IndexedDB or Lambda inputs.

## Related

ENG-TS-012, ENG-BE-004, ENG-SEC-030, BR-SYN-006, `docs/architecture/offline-and-sync.md`.

## Review trigger

Roadmap phase 04 package selection, or a bundle size problem.
