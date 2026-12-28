# ADR-0043: Keep the conflict units, enable four safe-merge classes behind tests, resolve per coupled group, and settle overlaps by holding every adjustment involved

- Status: Accepted
- Date: 2026-12-25
- Deciders: Project owner
- Source: Roadmap phase 05, Spike 4 ([findings](../architecture/spikes/spike-4-findings.md))
- Extends: ADR-0022, ADR-0027

## Context

ADR-0022 fixed the conflict protocol and left every automatic workflow merge disabled until Spike 4 gave evidence and the owner approved. Spike 4 ran 1,200 random two-device sequences against an oracle that records every edit, 24,000 operation pairs, 300 two-running-timer scenarios, 300 adjustment sequences and the compare view in three browsers. No edit was lost, and the candidate classes C1 to C3 and a new C4 commuted and kept every invariant. It also showed that coupled fields must be resolved together, and that holding only the later of two overlapping adjustments gives a different result depending on which device synchronizes first.

## Decision

1. **The version units stay as designed:** a note, a workflow instance, a task, a flat record. Conflicts are detected by the base version, and an entitlement or capability refusal is decided before the version check, so it never becomes a conflict.
2. **A resolution chooses per coupled group.** A group is a set of fields that share a rule: the state and checklist of a task, a task's review flag, the order of one workflow phase, one task's time budget, a project's status with its end date. A note is resolved as a whole text. The compare view offers one choice per group, preselects a side that changed alone and requires a choice for a group changed on both sides.
3. **Four safe-merge classes are approved,** each enabled only once its production tests exist and pass. Until then, its changes conflict.
   - **C1:** a review flag change against a state or checklist change on one task.
   - **C2:** time budget overrides on different tasks of one workflow.
   - **C3:** reorders in different workflow phases of one workflow.
   - **C4:** a time budget override against a reorder in one workflow.
   Everything else is a conflict. A new class needs evidence like Spike 4's, and the owner's approval recorded in an ADR.
4. **Flat records merge across coupled groups only.** The mergeable set of a record type lists its groups, and two concurrent changes merge only when they are in different groups. Each coupling has a directed test, because random sequences rarely reach one. A project's groups are name, tempo, and status with end date. The groups for client, song and profile records are defined in [offline-and-sync.md](../architecture/offline-and-sync.md), section 12.3 (roadmap phase 06). They start with no automatic merge until their tests pass.
5. **Conflict records.** A record is created on the device whose operation was refused, holds both versions and is never deleted. Edits made while it is open are added to its local side. A resolution is a `conflict.resolve` operation based on the server's current version, validated like any operation. If it is stale, a new record is linked to the earlier one. The server keeps the applied history only (R-77 covers the refused version).
6. **Two running timers.** A refused start keeps the session's events on the device as a held session. The engineer settles it by new events only: the held events appended with a stop if needed, and a replacement interval or an explicit overlap confirmation. Time that overlaps without a confirmation is counted once. The settlement is decided by session identity, so the result does not depend on which device synchronizes first.
7. **Overlapping adjustments.** An overlap between entries that appears only after synchronization holds every adjustment involved at its last confirmed duration, derived from the whole set received, until the engineer confirms the overlap or corrects it. It does not depend on arrival order. An adjustment reported as confirmed by the server can later show as held.

## Consequences

- No automatic merge happens until its tests exist, so the first builds conflict more than the numbers in the findings.
- With C1 to C4 enabled, the busy test workload had 30% fewer conflict records and 63% fewer workflow conflicts. Notes then cause most remaining conflicts, and no assist is approved for them.
- BR-CNF-003 and US-CNF-005 change (PC-05).
- The compare view is built from the group list, so each entity type provides its groups.
- A refused version lives on one device until resolved. A server-side copy is a later decision (R-77).
- The real conflict volume is unknown (R-76), and the write gateway's latency is not measured (R-78).

## Alternatives considered

- **Merge flat records by field:** broke a rule in a directed test (an archived project without an end date).
- **Last-writer-wins or merging notes by text:** a last-writer-wins server was flagged by the oracle in 96 of 100 sequences, and text merging risks mis-merges. Rejected by ADR-0014.
- **Hold only the later-arriving adjustment:** depends on the synchronization order and left unconfirmed overlaps.
- **Enable C1 to C4 now:** nothing exists to enable. They are approved to be built behind tests.
- **A finer version unit for workflows:** fewer conflicts, more complexity. C2 to C4 already cover the independent changes.

## Related

BR-CNF-001 to BR-CNF-010, BR-TMR-013 to BR-TMR-016, BR-REC-010, BR-TSK-001, BR-TSK-005, BR-ENT-006, ADR-0014, ADR-0022, ADR-0027, ADR-0040, ADR-0041, ADR-0042, PC-05, `docs/architecture/offline-and-sync.md`, `docs/architecture/timer-reliability.md`, `docs/architecture/spikes/spike-4-findings.md`.

## Review trigger

Conflict volume in real use, the data modeling roadmap phase (flat record sets and the server-side store of refused operations), a proposal for a new class, or the screen reader check of the compare view.
