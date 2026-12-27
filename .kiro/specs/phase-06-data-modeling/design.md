# Phase 06 Data Modeling Design

## Modules and boundaries

Deliverables are documents in `docs/architecture/` and ADRs in `docs/adr/`. No library or app code changes. Libraries stay free of Angular and AWS packages (ADR-0016), so the data model describes persisted shapes and the adapters map to them later.

## Data and ports

- New document `docs/architecture/data-model.md`: entity catalog, record shapes (local and server), keys and indexes, counters, authorization per model, and one section per access pattern listing the query before the key (ENG-BE-020).
- Inputs fixed by earlier decisions: one IndexedDB record per atomic local change (ADR-0040), events ordered by device sequence (ADR-0041), Lambda write gateway with one DynamoDB transaction per operation (ADR-0042), conflict policy and coupled groups (ADR-0043), schemas as the source of truth at boundaries (ADR-0018).
- Configurable values (heartbeat interval, discrepancy limit, retention window, pending operations cap) are stored as configuration data, never hardcoded (structure steering).

## Backend

- Table layout: Amplify Data creates one table per model (Spike 2). The design records which operations need a cross-table transaction and the permissions that implies.
- Counters: per-user counters for quantity limits use a conditional update (ENG-BE-023). Archived and deleted items are decided under W-5.
- Idempotency markers expire after 90 days. The policy in `offline-and-sync.md` section 6 is carried into the key design (time to live attribute).
- Item size stays well below the 400 KB limit. Notes and workflow configuration documents get explicit size limits.

## Offline and sync

- Local schema version 1 with batched migration (W-8). A migration never drops unsynchronized records.
- The delta pull uses AP-10: owner-keyed, ordered by server update time, with a per-entity-type cursor.
- Open item for decision: whether the gateway stores refused operations (W-7). Options are none (current state, the losing version stays on the detecting device), or a short-lived server copy. Recommendation to be made with the cost and privacy trade-offs.

## Failure modes

Each operation type lists what happens on duplicate delivery, a stale version, an entitlement refusal, a counter race and a partial local write. The Spike 1 to 4 test scenarios are reused as the checklist.

## Rule traceability

A table in `data-model.md` maps each business rule in the scope to the key, attribute or transaction that satisfies it.

## Accessibility

No interface in this roadmap phase.

## Risks and alternatives

- A key design that serves one pattern badly: mitigated by listing queries first and checking each against the 15 patterns.
- W-9 depends on a new sandbox approval. If it is declined, the latency risk (R-78) stays open and is carried to the first backend implementation roadmap phase, with a measurement in its first task.
- Alternative to one table per model: a single-table design. Not chosen by default because Amplify Data creates a table per model, and fighting that adds custom infrastructure. The data model document records the comparison and the choice.
