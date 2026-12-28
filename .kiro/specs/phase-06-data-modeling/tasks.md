# Phase 06 Data Modeling Tasks

Each milestone is its own branch and pull request, merged into `staging` by the owner. Documents only unless stated.

## Task M0: Plan approval

- **Branch:** `chore/phase-06-plan`
- **Objective:** merge this spec after the owner approves scope W-1 to W-10, the order below and the time boxes.
- **Done when:** the spec is merged and the documentation checker and CI pass.

## Task M1: Entities and access patterns

- **Branch:** `chore/phase-06-m1-entities`
- **Objective:** write the entity catalog and the query list per model (W-1), without keys yet.
- **Covers:** US-PRJ-001 to US-PRJ-008, US-TSK-001, US-TSK-006, ENG-BE-001, ENG-BE-020
- **Done when:** `data-model.md` lists every entity, its owner and version attributes, its authorization rule and its queries, and is linked from the architecture index.

## Task M2: Local model

- **Branch:** `chore/phase-06-m2-local`
- **Objective:** record shapes, local schema version 1, device sequence, pending operations cap, batched migration, heartbeat interval and the discrepancy limit (W-2, W-5, W-8).
- **Covers:** US-SYN-010, US-SYN-012, US-TMR-004, BR-SYN-001 to BR-SYN-010, BR-TMR-001 to BR-TMR-016
- **Done when:** each value has a decision with its evidence, and open items 8 and 9 in `mvp.md` are closed.

- **Result (2026-12-27):** proposed in ADR-0044 and `data-model.md` section 6: sequence read inside the write, merging of repeated edits with caps of 50 per entity and 2,000 per account, discrepancy limit 5 minutes, heartbeat as one replaced record, lazy record migration. Open items 8 and 9 in `mvp.md` updated, R-48 updated. Awaiting owner approval of ADR-0044.

## Task M3: Server model

- **Branch:** `chore/phase-06-m3-server`
- **Objective:** keys, indexes, counters, transaction shapes, idempotency markers, retention and counting rules, refused-operation storage and the estimate-detail mechanism (W-3, W-5, W-6, W-7).
- **Covers:** AP-01 to AP-15, US-TIER-002, US-TIER-003, US-TIER-007, US-EST-004, US-SYN-007, EP-ENT, EP-CNT, EP-VER, EP-IDM, EP-EST, EP-ANA
- **Done when:** every access pattern has a key design with no table scan, open items 10 and 12 are closed, R-77 has a decision, and the ADRs for the significant choices are merged.

- **Result (2026-12-27):** proposed in ADR-0045 and `data-model.md` section 7: owner-keyed tables with one update-ordered index, a reader function for tier-limited reads, counters, one transaction per operation, history hidden not purged, bundled templates, Free totals computed by the gateway, refused operations not stored (R-77 Accepted), AP-12 dropped. ADR-0044 accepted. Open: the wording of "active project" and the project statuses.

## Task M4: Mergeable sets

- **Branch:** `chore/phase-06-m4-mergeable`
- **Objective:** list the coupled groups for client, song and profile records (W-4), with a test case per pair type to run when production tests are written.
- **Covers:** BR-CNF-003, US-CNF-005
- **Done when:** the sets are in `offline-and-sync.md` and ADR-0043 is updated.

- **Result (2026-12-27):** the rule for building a group and the groups for project, client, song and profile are in `offline-and-sync.md` section 12.3, with five test cases. The product documents name few fields, so the sets are small and each new field declares its group. ADR-0043 updated.

## Task M5: Measurements (optional, gated, skipped)

- **Result (2026-12-27):** skipped by the owner, who asked to skip any spike data requirement that costs money. No sandbox was requested and nothing was deployed. R-78 moves to the first task of the backend build. The Windows sleep check (R-73) needs no AWS, stays with the owner and is due before launch.

- **Precondition:** gate G5 approved by the owner (sandbox, time box, budget, deploy role).
- **Branch:** `spike/phase-06-gateway-latency` (never merged), findings on `chore/phase-06-m5-findings`
- **Objective:** measure write gateway latency and cold starts (W-9), and run the Windows sleep check (W-10).
- **Done when:** R-78 and R-73 are updated with measured numbers, the sandbox is torn down with a recorded check, and the cost is recorded.

## Task M6: Close-out

- **Branch:** `chore/phase-06-close-out`
- **Objective:** record decisions, update the risk register, `mvp.md` open items, the architecture index and `traceability.md`, and list what carries to the next roadmap phase.
- **Done when:** acceptance criteria 1 to 6 in `requirements.md` are met.
- **Result (2026-12-27):** acceptance criteria 1 to 6 are met except where noted. (1) Every pattern AP-01 to AP-15 has a key design, except AP-12, which is dropped for the MVP (ADR-0045). (2) Every model has an owner key, a version attribute and an authorization rule (data-model.md, sections 7.2 and 7.10). (3) Open items 8, 9, 10 and 12 in `mvp.md` are closed or decided. Item 9 (discrepancy limit) is provisional. (4) The merge groups for client, song and profile are in `offline-and-sync.md`. (5) R-76, R-77, R-78 and R-73 each have a decision or a plan: R-77 Accepted, R-78 moved to the backend build, R-76 after the first release, R-73 before launch. (6) The documentation checker and CI pass.
- **Decisions:** ADR-0044 (local model) and ADR-0045 (server model), both accepted.
- **Carried to later roadmap phases:** the wording of "active project" and the project statuses (owner decision, product documents); the Amplify schema syntax check for the keys; gateway and reader latency (R-78); counter repair test; the repair of the task state when a timer start is interrupted (BR-TSK-007); the cap and discrepancy values against real use; the Windows sleep check (R-73); the manual VoiceOver and keyboard pass of the Spike 4 compare view; activating the `project` cost allocation tag.
