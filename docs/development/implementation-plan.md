# Implementation Plan

Status: **Proposed**, written on 2026-12-27 after roadmap phase 06. It needs the project owner's approval. Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md).

This document states where the project stands, what is missing before the application works end to end, and a proposed order of roadmap phases 07 to 15. The repository holds no earlier roadmap list, so the numbering here is a proposal. Where an existing document names a later roadmap phase, the proposal says whether the reference moves.

## 1. Where the project stands

### Done

| Area | State |
|---|---|
| Product and engineering documents | Complete and approved: glossary, 101 MVP stories, business rules, tiers, 45 ADRs, architecture set, 78 risk entries |
| Repository foundation (roadmap phase 04) | Angular 22 shell with navigation, theme, update prompt and error handling. Ten library packages with enforced dependency boundaries. Lint, type, architecture, accessibility, end-to-end and compatibility checks. CI with 14 checks. Frontend hosting for `staging` and `master` |
| Offline spikes (roadmap phase 05) | Four spikes with findings: single-record local writes, Lambda write gateway, timer ordering and recovery, conflict policy. Code stays on `spike/*` branches and is not merged |
| Data modeling (roadmap phase 06) | Entity catalog, local model, server keys, counters, retention, reference data placement, merge groups. ADR-0044 and ADR-0045 accepted |

### Not built

- **No product feature exists.** Every navigation item except the dashboard opens a "not available yet" page. None of the 101 MVP stories is implemented.
- **The ten libraries are stubs.** Only `shared-kernel` (about 300 lines: branded IDs, `Result`, time types, ports) has real content. The other nine are between 18 and 100 lines.
- **The backend is a placeholder.** The Amplify data schema holds one `Placeholder` model, and authentication is defined but was never deployed. Nothing is deployed to staging or production except the frontend. The local `amplify_outputs.json` is a leftover from the torn-down Spike 2 sandbox and points at resources that no longer exist.
- **No authentication, no local database, no synchronization** exist in the application. `idb` is approved but is used only by the compatibility validation app.
- **No content exists.** The four built-in templates, the estimation ruleset and the knowledge library are not written.

### Evidence available

The designs for local persistence, the outbox, timers and recovery, conflicts and the server model were each tested in a spike. The numbers are in the findings documents. Production code can start from those designs and test catalogs instead of from open questions.

## 2. What is left, by size

The 101 MVP stories by owning module: `time-tracking` 25, `sync` 23, `workflow-engine` 12, `analytics` 9, `entitlements` 8, `projects` 8, `estimation-engine` 7, `knowledge` 7, `identity` 2.

| Group | What it is | Notes |
|---|---|---|
| Foundation | Shared UI wrappers and design tokens (ADR-0036), a real Amplify backend with authentication, the schema from ADR-0045, the write gateway and the reader function, the local database and the sync engine | Everything else depends on it |
| Domain logic | The nine libraries, with tests citing story and rule IDs | Largest share of the work. Pure TypeScript, testable with a fake clock |
| Screens | Sign-in and profile, projects, workflow selection and composition, task checklists, timer and recovery prompt, conflict compare view, productivity results | Each needs the accessibility checklist |
| Content | Four built-in templates (recording, editing, mixing, mastering) with workflow phases, tasks and completion criteria. An estimation ruleset. Knowledge content for every task at three levels, with a core subset for Free | Needs audio engineering expertise. See section 5 |
| Quality | The eight offline acceptance areas, end-to-end journeys, automated accessibility, and manual checks with assistive technology | The MVP is not complete until all eight offline areas pass |
| Launch | Account isolation and local encryption reassessments (ADR-0025, ADR-0021), alarms and budgets, final tier limits, the Free core library, expert accessibility review | Roadmap phase 15 gates already named in the documents |

## 3. Proposed order

Order follows the story dependencies in `mvp.md`: profile, then projects, then workflows, then tasks, then timers, then results, with synchronization underneath. Size is relative (S, M, L) and counts stories, not calendar time.

| Roadmap phase | Name | Main stories | Size | Needs |
|---|---|---|---|---|
| 07 | Design system and shared UI | None directly. Supports every screen and the accessibility rules | S | PrimeNG wrappers (ADR-0036), tokens, the focus, labelling and tooltip behavior |
| 08 | Backend foundation, authentication and profile | US-PRF-001, US-PRF-002, US-TIER-004, US-TIER-005 | M | **Gate G5**: a deployed sandbox and staging backend (budget, role, teardown). Decisions on R-75 and ADR-0019 |
| 09 | Local-first core, synchronization and projects | US-PRJ-001 to US-PRJ-008 (except 004), US-TIER-002, US-TIER-003, US-SYN-004 to US-SYN-007, US-SYN-009, US-SYN-010, US-SYN-012, US-SYN-013 | L | The local database, outbox, pull, write gateway and status display. First measurement of R-78 |
| 10 | Workflows, templates, tasks and entitlements | US-TPL-001 to US-TPL-003, US-WFC-001 to US-WFC-004, US-PRJ-004, US-TSK-001 to US-TSK-006, US-TIER-001, US-TIER-008, US-SYN-003 | L | The four templates (content) and the `workflow-engine` library |
| 11 | Estimation and knowledge | US-EST-001 to US-EST-007, US-KNW-001 to US-KNW-007 | M | The estimation ruleset and knowledge content (content), the reader function |
| 12 | Time tracking, recovery and corrections | US-TMR-001 to US-TMR-014, US-REC-001 to US-REC-011, US-SYN-001, US-SYN-002, US-TIER-006 | L | The timer catalog from Spike 3. Windows sleep check (R-73) |
| 13 | Conflicts, offline acceptance and analytics | US-CNF-001 to US-CNF-010, US-SYN-008, US-SYN-011, US-ANA-001 to US-ANA-009 | L | The merge classes from ADR-0043, the compare view and the manual assistive technology pass |
| 14 | Tier limits | None new. Final values for the provisional limits (R-53) | S | Owner decisions. Payment stays deferred |
| 15 | Launch hardening | None new | M | The launch gates: account isolation, local encryption, alarms, expert accessibility review |

The story assignments are approximate and each roadmap phase spec fixes its own list.

**Existing references that move if this order is approved.** The risk register and the Spike 3 findings name roadmap phase 09 for time management and roadmap phase 10 for knowledge (R-44, R-52, R-55, Spike 3 scenario catalog). They would become 12 and 11. R-46 (roadmap phase 07), R-53 (roadmap phase 14) and the roadmap phase 15 gates stay. This is a small documentation change made with the approval.

**A working end-to-end slice arrives at the end of roadmap phase 09:** sign in on staging, create a profile and a project, see it offline, edit a note offline, synchronize and see the status. It exercises auth, the gateway, the outbox and the pull before the larger domains are built on top.

## 4. Gates and approvals this plan needs

| Item | When | Notes |
|---|---|---|
| Plan approval (this document) | Now | Includes the renumbering above |
| Gate G5: backend deployment | Before roadmap phase 08 | Gate G4 is already the repository settings gate, so this is G5. A staging backend and a sandbox, with a budget alert, a role and a teardown rule. Unlike Spike 2 it is long-lived, so it needs a cost estimate from `environments-and-cost.md` |
| New dependencies | As each roadmap phase needs them | `fast-check` for production property tests (used in the spikes), and any chart library for analytics. Neither is approved for production. The first analytics screens can use accessible tables |
| Wording of "active project" and the project statuses | Before roadmap phase 09 | Product documents, possibly PC-06 |
| Content authorship | Before roadmap phases 10 and 11 | See section 5 |
| Manual assistive technology passes | Roadmap phases 07, 12 and 13 | Done by a person. The Spike 4 compare view pass is still open |

## 5. Content is the largest unknown

The application is not useful without its content, and an AI assistant cannot replace the engineering judgment behind it. Three bodies of content are needed:

- **Four templates.** Each defines workflow phases, tasks, checklists and completion criteria for recording, editing, mixing and mastering.
- **An estimation ruleset.** Rules as data that turn a workflow, project attributes and the engineer level into times, with explanations.
- **Knowledge content.** For every task: objective, techniques, step-by-step guidance, explanation, listening criteria, completion criteria, common mistakes and advanced techniques, at the three engineer levels. A core subset must be defined for Free (`mvp.md` item 11, R-50).

I can build the structure, the schemas, the validation and the authoring tooling, and I can draft content for review. The owner or another practicing engineer decides what is correct. I suggest agreeing on a first template (mixing, the most common) end to end in roadmap phase 10 and 11 before writing the rest, so the shape is proven with real content.

## 6. Main risks

| Risk | Why it matters | Early check |
|---|---|---|
| Amplify schema syntax may not support the keys in ADR-0045 | Keys cannot change after launch | First task of roadmap phase 08, on a throwaway schema in the sandbox |
| Gateway and reader latency and cold starts (R-78) | Every write goes through Lambda | Measured in roadmap phase 08 and again in roadmap phase 09 |
| PrimeNG accessibility gaps | Accessibility is part of done | Roadmap phase 07 wrappers, with the compatibility suite |
| Sync engine complexity | Twenty-three stories depend on it | Roadmap phase 09 starts from the spike test catalogs and has the end-to-end slice as its exit |
| Content volume and quality | Blocks roadmap phases 10 and 11 | Section 5 |
| Unmeasured limits: caps, discrepancy limit, retention windows | Provisional values | Each is configuration data, reviewed with real use |

## 7. Next step if approved

1. Merge this plan and update the references that move.
2. Write the roadmap phase 07 spec (requirements, design, tasks) as a draft, as was done for roadmap phases 05 and 06.
3. Prepare the gate G5 request so it can be approved while roadmap phase 07 runs.
