# Spike 4: Conflict Detection and Resolution

Status: **Done (roadmap phase 05, M5), client half only. Recommendation: adjust**, see [spike-4-findings.md](spike-4-findings.md). The server half was skipped by the owner on 2026-12-25. Part of the [spike program](README.md). Terms are defined in the [glossary](../../product/glossary.md). Design under test: [offline-and-sync.md](../offline-and-sync.md), section 12. Related decisions: [ADR-0014](../../adr/0014-conflict-policy-preserve-both-versions.md), [ADR-0022](../../adr/0022-sync-protocol-and-conflict-resolution.md). Related rule change: PC-02 in [proposed-rule-changes.md](../proposed-rule-changes.md), approved and applied.

## Objective

Show that conflicts are detected reliably, both versions are preserved, and the engineer can compare, choose or merge, with no silent overwrite. Validate whether any automatic workflow merge is demonstrably safe.

## Scope

In scope:
- Two simulated devices (two browser contexts) editing notes, workflow configuration, task state and flat record fields, online and offline.
- Conflict records, a minimal compare, choose and manual merge flow, and resolution operations through the outbox.
- The two-running-timers conflict, using the preserved events.
- Validation of the candidate safe-merge classes C1, C2 and C3 against an oracle.
- A minimal accessibility check of the compare view.
- The server half (version checks) on the Spike 2 sandbox, after its separate approval. Before then, a fake server.

Out of scope: a polished UI, collaborative editing, automatic text merging, and enabling any safe-merge class in production.

## Technical questions

1. Is a stale update always detected, including after restarts, retries and reordering?
2. Does entity granularity (note, workflow configuration, task state, flat record) give an acceptable conflict volume in realistic scenarios?
3. For each candidate class (C1, C2, C3), do the operations commute, and does an oracle show that merging loses no edit? Which classes, if any, are demonstrably safe? (Any class stays disabled until you approve it.)
4. Do non-overlapping field changes on flat records merge without losing data?
5. Where are both versions stored (client, server, both), and do they survive restarts and later synchronizations?
6. Can a resolution be applied as an ordinary versioned operation that may itself conflict, and how is the chain of conflict records handled?
7. What does the compare view need for each entity type, and can it be keyboard and screen-reader operable?
8. How do unresolved conflicts interact with later edits to the same entity, and with the status display?
9. How should the two-running-timers conflict be resolved without double counting time and without deleting events?
10. What happens when the conflicting operation is also at an entitlement limit or the owner was downgraded?
11. For time adjustments: are concurrent adjustments from the same prior version always detected, held at the last confirmed duration, and resolved to the same result in either synchronization order? Does a chain of pending adjustments that forks after synchronization stay understandable?
12. How are overlaps that only appear after synchronization (two devices correcting different entries) detected and held until the engineer confirms?

## Acceptance criteria

- Across at least 200 randomized two-device edit sequences, no edit is silently lost or overwritten, checked against an oracle that records every edit.
- Every overlapping edit produces a conflict record holding both versions, and every non-overlapping flat-record edit merges.
- Candidate class results are reported with evidence. A class is only recommended if the oracle finds no loss across all sequences.
- Compare, choose and manual merge each produce a correct, synchronized result for notes, workflow configuration and task state.
- Two simultaneous running timers produce a conflict the engineer resolves, with no event deleted.
- Resolutions survive restart and replay.
- The compare view passes an automated accessibility check and a manual keyboard pass.
- Across at least 100 randomized two-device adjustment sequences, no adjustment is lost, the held duration and preserved proposals are identical in either synchronization order, and no unconfirmed overlap is counted twice.

## Exit criteria

- **Go:** all criteria hold and conflict volume is acceptable. Safe-merge classes with clean oracle results are listed for your approval.
- **Adjust:** change the entity granularity or overlap rules if volume or complexity is wrong (for example split or combine entities).
- **Stop and escalate:** any path loses an edit.

## Expected deliverables

- Findings document.
- The final per-entity conflict table and the conflict record shape.
- The resolution operation design and the two-timers resolution design.
- A minimal wireframe for the compare and merge flow, handed to the design system roadmap phase.
- A recommendation for each safe-merge class (enable or keep disabled).
- Evidence for each candidate safe-merge class (C1 to C3), and a candidate mergeable field set for each flat record type, each with passing tests. Any proposed rule refinement beyond the applied PC-02 is shown to you before it is applied.
- Updates to `offline-and-sync.md`, ADR-0022 and the risk register (R-14).

## Risks

- Overlap granularity for workflow configuration is hard to get right.
- The merge UX may be heavier than expected.
- The oracle may be incomplete.
- An accessible diff presentation is nontrivial.
- Pressure to enable automatic merges to reduce conflicts. No class is enabled without your approval.
