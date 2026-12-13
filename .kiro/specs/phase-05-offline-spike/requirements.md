# Phase 05 Offline Spike Requirements

Status: plan approved by the project owner on 2026-12-13 (decisions D-01 to D-05). Implementation proceeds one milestone at a time. The time boxes and the heartbeat threshold in `design.md` still need the owner's confirmation in the M0 pull request.
Roadmap phase: 05, offline spike
Owning module: none. This roadmap phase builds throwaway spike code and implements no product behavior. Findings feed `sync`, `time-tracking` and `entitlements` in later roadmap phases.

## Purpose

Prove or disprove the offline and synchronization design before data modeling (roadmap phase 06) depends on it. The four spikes in `docs/architecture/spikes/` are run as written. Each ends with a findings document and a go, adjust or stop recommendation. Facts that are proven are marked Verified. Anything not proven stays Unverified.

## Scope

Stories covered: none. No product story is implemented.

Business rules whose design is tested (evidence only, no production behavior):
- Persistence and sync: BR-SYN-001, BR-SYN-002, BR-SYN-003, BR-SYN-004, BR-SYN-006, BR-SYN-008, BR-SYN-009.
- Conflicts: BR-CNF-001 to BR-CNF-010.
- Timer: BR-TMR-001 to BR-TMR-016.
- Entitlements at the write path: BR-ENT-001, BR-ENT-004, BR-ENT-005, BR-ENT-006, BR-ENT-012.

Enforcement points examined (design evidence, not implemented): EP-ENT, EP-TMR, EP-VER, EP-IDM.

Spikes and the risks they close:

| Spike | Document | Needs AWS | Risks |
|---|---|---|---|
| 1 | `docs/architecture/spikes/spike-1-indexeddb-persistence.md` | No | Persistence, leases, eviction |
| 3 | `docs/architecture/spikes/spike-3-timer-recovery.md` | No | R-13, R-20 |
| 2 | `docs/architecture/spikes/spike-2-appsync-synchronization.md` | Yes, gate G3 | R-03, R-12, R-19 |
| 4 | `docs/architecture/spikes/spike-4-conflict-detection-and-resolution.md` | Server half only, gate G3 | R-14 |

## Decisions recorded

| ID | Decision | Answer |
|---|---|---|
| D-01 | Approve the Phase 05 plan and its order (M0 to M6) | Approved |
| D-02 | Time boxes per spike | Accepted. The values are restated in `design.md` for confirmation in the M0 pull request |
| D-03 | Property-based testing on spike branches | `fast-check` 4.11.0 (MIT, one dependency `pure-rand` 8.x, MIT), on `spike/*` branches only. It is not added to `staging` or `master`. Adopting it for production tests needs a separate approval and an ADR |
| D-04 | AWS account for the sandbox | The existing account `716341751832`, with a StudioQuest-only budget filtered by a cost allocation tag, and a dedicated sandbox IAM profile. Both are requested at gate G3 (M3) and nothing is created before then |
| D-05 | Spike branches | Confirmed: `spike/*` branches are never merged. Only findings documents, ADR updates and risk register updates are merged, through `chore/` or `feature/` pull requests. CI already fails a pull request from a `spike/*` branch |

## Constraints

- No AWS resource is created, changed or deleted until gate G3 is approved. Gate G3 lists the exact resources, the budget, the expected cost, the time box, the teardown checklist and the credential handling (`docs/architecture/spikes/README.md`, "Gating").
- Spike code contains no secrets, no real data and no unapproved packages. The approved spike-only package is `fast-check` 4.11.0, pinned exactly. Anything else is asked for first.
- Browsers: Chromium, Firefox and WebKit through the approved Playwright 1.65.0.
- Terminology follows `docs/product/glossary.md`. "Roadmap phase" and "workflow phase" are never shortened.

## Non-goals

Production adapters, production schemas, UI beyond minimal harnesses, the design system, authentication screens, staging or production deployments, enabling any safe-merge class, real subscriptions, DynamoDB Streams, roll-ups and every deferred capability.

## Acceptance criteria

Each spike's own acceptance and exit criteria apply unchanged. The roadmap phase is done when:
- Each spike has a findings document with a recommendation, merged to `staging`.
- `offline-and-sync.md`, `timer-reliability.md`, `backend-and-aws.md`, the listed ADRs and the risk register are updated with Verified and Unverified facts.
- The sandbox teardown record shows every created resource was removed, and the StudioQuest budget shows the actual cost.
- Any "stop" recommendation was escalated to the owner before a design change.

## Open items

- Confirmation of the restated time boxes and the heartbeat responsiveness threshold (M0 pull request).
- Gate G3 details (M3).
- Rewrite rule for deep links on the existing Amplify Hosting app, found during gate G2. It is tracked separately and does not block this roadmap phase.
