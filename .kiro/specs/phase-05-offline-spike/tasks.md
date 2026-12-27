# Phase 05 Offline Spike Tasks

Status: approved plan. Each milestone stops for review. Spike code stays on `spike/*` branches and is never merged. Findings are merged through pull requests squashed into `staging`. Commands run on Node 24.22.3.

## Task M0: Spec

- **Branch:** `feature/phase-05-m0-spec`
- **Objective:** record the approved plan, decisions D-01 to D-05, time boxes and the heartbeat threshold.
- **Files:** `.kiro/specs/phase-05-offline-spike/{requirements,design,tasks}.md`
- **Tests:** the documentation checker passes and CI is green.
- **Done when:** the owner confirms the time boxes and the heartbeat threshold and merges the pull request. Met: merged as #22, time boxes and threshold confirmed on 2026-12-13.

## Task M1: Spike 1, IndexedDB persistence

- **Branch:** `spike/phase-05-s1-indexeddb`, findings on `chore/phase-05-s1-findings`
- **Objective:** answer the ten technical questions in `spike-1-indexeddb-persistence.md`.
- **Covers (evidence):** BR-SYN-001, BR-SYN-002, BR-SYN-006, BR-TMR-006, BR-TMR-007
- **Tests:** the spike's acceptance criteria, in Chromium, Firefox and WebKit, with the Web Locks API disabled for the lease tests.
- **Done when:** the findings document, the browser matrix and updates to `offline-and-sync.md`, ADR-0017, ADR-0022 and the risk register are merged.
- **Result (2026-12-14):** recommendation adjust, approved by the owner: each atomic local change is one record (ADR-0040), because Firefox can commit part of a multi-request transaction when the tab closes. Findings in `docs/architecture/spikes/spike-1-findings.md`. Spike code on `spike/phase-05-s1-indexeddb` (`6116e1d`).

## Task M2: Spike 3, interrupted timer recovery

- **Branch:** `spike/phase-05-s3-timer`, findings on `chore/phase-05-s3-findings`
- **Objective:** answer the fourteen technical questions in `spike-3-timer-recovery.md`.
- **Covers (evidence):** BR-TMR-001 to BR-TMR-016
- **Tests:** at least 500 generated event and interruption sequences and at least 200 generated adjustment sequences (`fast-check`, fixed seeds), boundary cases at the recovery trigger, and heartbeat and sleep measurements in three browsers.
- **Done when:** the findings, the timer state machine, the failure table, the scenario catalog and updates to `timer-reliability.md`, ADR-0009, ADR-0010 and R-13 and R-20 are merged.
- **Result (2026-12-15):** recommendation adjust, approved by the owner (ADR-0041): order by device sequence, corrections linked to their parent, 15 s heartbeat with writes on visibility changes, 2-minute adoption bound and lease length, "at or past" the trigger. Throttling and sleep were measured by hand on macOS, because Playwright reports every page as visible. Findings in `docs/architecture/spikes/spike-3-findings.md`. Spike code on `spike/phase-05-s3-timer` (`e353f5a`).

## Task M3: Gate G3 request

- **Branch:** `chore/phase-05-g3-request`
- **Objective:** a written gate G3 request as described in `design.md`, plus the review of the ADR-0038 audit findings.
- **Done when:** the owner approves or changes the request. No AWS change happens in this task.
- **Result (2026-12-15):** approved as written (G3-1 to G3-5): a sandbox for at most 10 calendar days, a USD 5 StudioQuest budget, the MFA-only deployer role, the owner runs every creating and deleting command, and the Amplify pins stay (ADR-0038 reviewed). Request in `docs/architecture/spikes/gate-g3-request.md`.

## Task M4: Spike 2, AppSync synchronization

- **Branch:** `spike/phase-05-s2-appsync`, findings on `chore/phase-05-s2-findings`
- **Precondition:** gate G3 approved, the StudioQuest budget exists.
- **Objective:** answer the eleven technical questions in `spike-2-appsync-synchronization.md`.
- **Covers (evidence):** BR-SYN-003, BR-SYN-004, BR-SYN-008, BR-CNF-001, BR-ENT-001, BR-ENT-004, BR-ENT-012, BR-TMR-001
- **Done when:** the findings, the write path design, the typed error mapping, the idempotency retention policy, the cost estimate, the teardown record and updates to `backend-and-aws.md`, `offline-and-sync.md`, ADR-0019, ADR-0023, ADR-0025 and R-03, R-12 and R-19 are merged.
- **Result (2026-12-15):** recommendation adjust, approved by the owner: a Lambda write gateway calling the libraries, with one DynamoDB transaction per operation (ADR-0042); the idempotency retention policy (90 days); new risk R-75 (an ID token still works after sign-out). Every acceptance criterion met; R-03 Closed. The sandbox existed for about one day and was torn down with a recorded check. Findings in `docs/architecture/spikes/spike-2-findings.md`. Spike code on `spike/phase-05-s2-appsync` (`5a41c2a`).

## Task M5: Spike 4, conflict detection and resolution

- **Branch:** `spike/phase-05-s4-conflicts`, findings on `chore/phase-05-s4-findings`
- **Objective:** answer the twelve technical questions in `spike-4-conflict-detection-and-resolution.md`. The client half can start after M1 with a fake server. The server half runs on the M4 sandbox inside its time box.
- **Covers (evidence):** BR-CNF-001 to BR-CNF-010, BR-TMR-016
- **Tests:** at least 200 randomized two-device edit sequences and 100 adjustment sequences against an oracle, an automated accessibility check and a manual keyboard pass of the compare view.
- **Done when:** the findings, the conflict table, the resolution design, the safe-merge class recommendations (none enabled without approval) and updates to `offline-and-sync.md`, ADR-0022 and R-14 are merged.

- **Result (2026-12-25):** client half only, recommendation adjust, approved by the owner: version units kept, resolution per coupled group, safe-merge classes C1 to C4 approved and enabled only once production tests pass, a hold rule for every adjustment involved in an overlap (ADR-0043, PC-05, BR-CNF-003, US-CNF-005). 1,200 randomized sequences (21,212 edits) and 300 adjustment sequences gave no failures; 21 compare and restart browser tests pass in three browsers. The server half was skipped by the owner, so gateway latency (R-78) and refused-operation storage (R-77) are unverified, and real conflict volume is unknown (R-76). The manual VoiceOver and keyboard pass of the compare view is an open item for the owner. Findings in `docs/architecture/spikes/spike-4-findings.md`. Spike code on `spike/phase-05-s4-conflicts` (`eb66a71`).
## Task M6: Close-out

- **Branch:** `chore/phase-05-close-out`
- **Objective:** confirm the sandbox teardown and actual cost, update `docs/architecture/spikes/README.md` with the results, and record the close-out here.
- **Done when:** every spike has a recommendation, any "stop" was escalated, and the documentation checker and CI pass.
- **Result (2026-12-25):** every spike has a recommendation (all four: adjust), and none was a "stop". Decisions: ADR-0040 (single-record local changes), ADR-0041 (timer events and recovery), ADR-0042 (Lambda write gateway), ADR-0043 (conflict policy). Rule changes applied: PC-05 (BR-CNF-003, US-CNF-005). Sandbox `sq-spike2` was created and torn down on 2026-12-15. A read-only check on 2026-12-25 found no `sq-spike` CloudFormation stack in us-east-2. Actual cost about USD 0.024 against the USD 5 budget. Kept by design: role `studioquest-sandbox-deployer`, the `studioquest-sandbox` CLI profile and the "StudioQuest sandbox" budget. Gate G3's 10 days ended on 2026-12-25, so any new deploy needs a new approval. Carried to the data modeling roadmap phase: R-76, R-77, R-78, the mergeable field sets for client, song and profile records, the device sequence and pending-operations cap (ADR-0040), the discrepancy limit, batched migration and the Windows sleep check (R-73). Open for the owner: the manual VoiceOver and keyboard pass of the Spike 4 compare view, and activating the `project` cost allocation tag.
