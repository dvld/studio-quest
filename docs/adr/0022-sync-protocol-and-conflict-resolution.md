# ADR-0022: Synchronize with command-style operations, per-entity versions and explicit conflict resolution

- Status: Accepted (safe-merge classes C1 to C4 approved by ADR-0043 and enabled behind tests; PC-02 and PC-05 were approved and applied)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decisions D7 and D14

## Context

Offline-first synchronization must detect conflicts reliably, never overwrite silently, keep time events append-only, and work with several tabs open in one browser profile. ADR-0014 fixed the principles. This ADR fixes the protocol shape.

## Decision

**Operations.** Changes are recorded as command-style operations (for example `note.edit`, `task.complete`, `workflow.reorder`) in a durable outbox. Since Spike 1, an entity's pending operations are stored in the entity's own record, and the outbox is read through an index over those records (ADR-0040). Each has an operation ID that is its idempotency key, a base version, and a versioned payload schema.

**Versions.** Each mutable entity has one version. An operation states the version it was based on. The backend rejects a stale operation with `STALE_VERSION`, which creates a conflict record. Entities are:
- Project notes: whole-note detection. Both versions are preserved, and the engineer compares, chooses or manually merges.
- Workflow configuration (structure, source template references, time budget overrides) and per-task state (state, checklist, review flag): conflicts are detected and presented for explicit resolution, preserving both versions. **Automatic workflow merges are permitted only when demonstrably safe.** The initial set of automatically merged workflow changes was **empty**. Spike 4 validated the candidate classes and you approved C1 to C4 on 2026-12-25 (ADR-0043), each enabled only once its production tests exist. General element-level automatic merging is not approved.
- Flat records (clients, projects, songs, profile fields): non-overlapping field changes merge automatically (BR-CNF-006). Overlapping changes create a conflict record.
- Time events: append-only and idempotent by event ID, merged without conflict. The only timer conflict is two running timers.
- Template definitions: immutable and versioned, so they cannot conflict.
- Analytics: derived from source records, so they are recalculated and never conflict.

**Multi-tab coordination.** Coordination uses BroadcastChannel messaging and lease records in IndexedDB with epoch (fencing) tokens, validated inside the transaction that performs a write. A sync leader and a timer owner are leases. The Web Locks API may be used as an optimization but is **not required**, and the design does not depend exclusively on its support. Spike 1 verified fencing without Web Locks in Chromium, Firefox and WebKit, and measured that Web Locks shortens takeover after the holder closes from the lease length (about 1 second in the test) to 5 to 13 ms ([findings](../architecture/spikes/spike-1-findings.md)).

**Resolution.** A resolution is an ordinary versioned operation against the current server version. If it is stale again, a new conflict record is created, linked to the previous one.

## Consequences

- No silent overwrites, and a small, precise protocol.
- More conflicts than an element-level merge would produce for workflow configuration, in exchange for safety. Per-task state is a separate entity from workflow configuration to keep independent work independent.
- The outbox and lease logic are the main complexity and are validated by Spikes 1, 3 and 4.
- BR-CNF-003, BR-CNF-006 and BR-CNF-007 were revised to define this policy (approved PC-02). Automatic merging is limited to independent fields of client, project, song and profile records in a mergeable set that cannot violate relationships, ownership or invariants and has passing tests. The sets start empty.

## Alternatives considered

- **State snapshots:** simpler, but overwrite more and make overlap detection coarse.
- **Per-field versions everywhere:** more storage and complexity.
- **Automatic text merge for notes:** risks silent mis-merges.
- **Web Locks as the only coordination:** not available everywhere (to verify) and not testable the same way.

## Related

BR-CNF-001 to BR-CNF-010, BR-SYN-001 to BR-SYN-010, BR-REC-010, ADR-0003, ADR-0014, ADR-0040, ADR-0043, `docs/architecture/offline-and-sync.md`, `docs/architecture/proposed-rule-changes.md`, `docs/architecture/spikes/spike-1-findings.md`.

## Review trigger

Conflict volume in real use. (The Spike 4 review is done: ADR-0043.)
