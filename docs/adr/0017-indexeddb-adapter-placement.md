# ADR-0017: Place the IndexedDB adapters in apps/web core adapters

- Status: Accepted (revisited after Spike 1 on 2026-12-14 and kept)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D2

## Context

Domain libraries must not import `idb` or browser-only APIs (ENG-ARC-002). Something must implement the persistence ports (`OutboxStore`, entity stores, the coordination lease store). The options were the Angular application's core adapters, a separate browser-storage package, or inside `libs/sync`.

## Decision

The IndexedDB adapters live in `apps/web/src/app/core/adapters`. They are written without Angular imports (no decorators, no `inject()`, no Angular types), so they can be extracted to a separate package without rewriting. They are bound to the ports in the composition root. Placement inside `libs/sync` is rejected because it breaks the pure-library rule.

## Consequences

- One consumer and no new package category.
- Testing in a real browser engine needs application-level test setup. The approach is a roadmap phase 04 decision (test support packages are not yet approved).
- Extraction later is mostly a move.
- Spike 1 result: the adapters need interruption tests in real browser engines wherever they live, because the Firefox partial commit (ADR-0040) does not appear in a fake. There is still one consumer, so the placement stays ([findings](../architecture/spikes/spike-1-findings.md)).

## Alternatives considered

- **A separate package such as `adapters/browser-storage`:** testable on its own, but it adds a second package category and needs a defined exception to the rule that libraries do not import `idb`.
- **Inside `libs/sync`:** breaks ENG-ARC-002.

## Related

ENG-ARC-002, ENG-ARC-005, ENG-ARC-009, ADR-0003, `docs/architecture/frontend-architecture.md`, `docs/architecture/offline-and-sync.md`.

## Review trigger

When a second consumer of the adapters appears. (The Spike 1 review is done.)
