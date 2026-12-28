# Phase 06 Data Modeling Requirements

Status: approved on 2026-12-27 (merged) and **complete**. M5 (measurement sandbox) was skipped by the owner on 2026-12-27, see the close-out in `tasks.md`.
Roadmap phase: 06, data modeling
Owning module: none. This roadmap phase produces design documents and decisions. It implements no product behavior and provisions nothing, except an optional measurement sandbox that needs its own approval (gate G4). The results feed `sync`, `projects`, `time-tracking`, `entitlements` and `workflow-engine`.

## Purpose

Turn the approved architecture and the Phase 05 findings into a data model that the first implementation roadmap phases can build on: the local records, the server tables and keys, the access patterns that the keys serve, and the numeric and policy decisions that earlier documents left to this roadmap phase.

## Scope

Stories whose data design is settled here (no behavior implemented): US-PRJ-001 to US-PRJ-008, US-TSK-001, US-TSK-006, US-TMR-004, US-TMR-007, US-SYN-005, US-SYN-007, US-SYN-010, US-SYN-012, US-CNF-009, US-TIER-002, US-TIER-003, US-TIER-004, US-TIER-007, US-ANA-001, US-ANA-006, US-EST-004, US-DAT-001, US-DAT-002.

Business rules examined: BR-SYN-001 to BR-SYN-010, BR-CNF-003, BR-CNF-006, BR-TMR-001 to BR-TMR-016, BR-ENT-001, BR-ENT-004, BR-ENT-006, BR-ANA-004.

Enforcement points designed: EP-ENT, EP-CNT, EP-VER, EP-IDM, EP-EST, EP-ANA.

Engineering rules that need attention: ENG-BE-001, ENG-BE-020, ENG-BE-022, ENG-BE-023.

Work items:

| Item | What is decided | Source |
|---|---|---|
| W-1 | Entity catalog, relationships and the 15 access patterns (AP-01 to AP-15) with keys and indexes | `backend-and-aws.md` section 5, ENG-BE-020 |
| W-2 | Local record shapes, local schema version 1, the device sequence and the pending operations cap | ADR-0040, ADR-0041 |
| W-3 | Write gateway transaction shape per operation type, counters, idempotency markers | ADR-0042, retention policy in `offline-and-sync.md` section 6 |
| W-4 | Mergeable field sets and coupled groups for client, song and profile records | ADR-0043 |
| W-5 | Heartbeat interval, timestamp discrepancy limit, history retention (hidden or purged), counting of archived and deleted items | `mvp.md` open items 8, 9, 10 |
| W-6 | How per-step estimate detail is withheld from Free when estimation runs locally | `mvp.md` open item 12, R-17 |
| W-7 | Whether refused operations are stored on the server for a limited time | R-77 |
| W-8 | Batched local migration and the discrepancy handling in reconciliation | `offline-and-sync.md`, Spike 1 findings |
| W-9 | Measure write gateway latency and cold starts | R-78, needs a new sandbox gate (G5) |
| W-10 | Windows sleep check of the timer heartbeat | R-73, run by the owner |

## Non-goals

- No Angular scaffold changes, no Amplify schema code, no AWS resources (except the optional W-9 sandbox, after approval).
- No new package. No payment, collaboration, AI or DAW integration capability.
- No change to product rules. If a decision here needs a rule change, it goes through `proposed-rule-changes.md` first.

## Acceptance criteria

1. Every access pattern AP-01 to AP-15 has a key design with no table scan, and the document lists each model's queries before its keys (ENG-BE-020).
2. Every entity has an owner attribute, a version attribute and an authorization rule (ENG-BE-001).
3. Open items 8, 9, 10 and 12 in `mvp.md` are closed with a recorded decision, or moved with a reason and an owner.
4. The mergeable sets for client, song and profile records are listed with their coupled groups.
5. R-76 to R-78 and R-73 each have a decision or a dated plan.
6. The documentation checker and CI pass.

## Open items

- A new sandbox gate (G5) for W-9: the owner decides whether to approve a measurement sandbox, and its time box and budget. Gate G3 ended on 2026-12-25 and does not cover it.
- Windows device access for W-10 (owner).
- The Free core library content stays with the knowledge roadmap phase.
