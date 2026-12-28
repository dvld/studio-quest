# StudioQuest MVP Definition

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md). Stories are in [user-stories.md](user-stories.md), rules in [business-rules.md](business-rules.md), tiers in [tiers.md](tiers.md) and traceability in [traceability.md](traceability.md).

## Purpose

The MVP demonstrates the complete StudioQuest experience from a first sign-in to a productivity review, including working offline. It is defined by the eleven steps below. Anything not needed for those steps is postponed.

## The eleven MVP steps

1. Create an engineer profile.
2. Create a client, project and song, or a standalone project.
3. Select or compose a production workflow.
4. Receive recommended time estimates.
5. Access engineering guidance.
6. Complete tasks using checklists and completion criteria.
7. Track actual time.
8. Pause, resume and recover interrupted sessions.
9. Flag tasks for later review.
10. Work offline with synchronization.
11. Review productivity results.

## What the MVP includes

- Built-in templates for **recording, editing, mixing and mastering**. All four are required.
- Tier-gated composition and full customization (Pro and Studio) and basic adjustments (all tiers).
- Free, Pro and Studio entitlements, enforced on the backend, with tiers assigned by an admin-set backend entitlement in development and staging.
- Offline operation for active engineering sessions: timers, interrupted-session recovery, task completion, notes and workflow edits. See "Offline acceptance areas".
- Conflict detection and resolution that preserves both versions of conflicting notes and workflow edits.
- Productivity results: time efficiency, workflow consistency and repeated task revisions, as neutral observations.
- Time corrections as immutable adjustment events with replacement durations, a complete audit history, pending and server-confirmed status, explicit overlap confirmation and conflict resolution for concurrent corrections (US-TMR-011 to US-TMR-014, US-ANA-009).

## What the MVP excludes (explicit postponements)

| Postponed | Why | Extension point |
|---|---|---|
| Reusable custom templates (level 3, US-CTP-001 to US-CTP-005) | Not among the eleven steps. Limits and enforcement are fixed so the data model is ready. **Confirmed by the project owner.** All built-in templates are available in Free. | Template versioning and entitlement keys |
| Data export and deletion flows (US-DAT-001 to US-DAT-004) | Future capability. The MVP must be designed so they are possible. | Owner ID on every record, per-module export and deletion interfaces |
| Time history retention window (US-TIER-007) | Needs the data model decision on hidden versus purged data. | `history.retentionDays` entitlement key |
| Offline creation of clients, projects, songs and workflows | Offline scope is active engineering sessions. Creation needs the backend to validate limits, tier and templates (BR-SYN-010, approved PC-03). Existing synchronized projects and workflows remain usable offline. | Outbox supports more operation types later |
| Editing or deleting original timer events | Never allowed. Original events are immutable (BR-TMR-002). Corrections are separate adjustment events and are in the MVP (BR-TMR-013, approved PC-04) | Not applicable |
| Payment provider and subscription checkout | Deferred | Subscription state interface |
| Studio collaboration, seats, team permissions, shared templates | Deferred | `organizationId` and membership concept |
| AI integrations | Deferred | Provider-agnostic interfaces |
| DAW integrations | Deferred | `externalRefs` on projects |
| Advanced analytics infrastructure | Deferred | Immutable event shapes and roll-ups |

## Offline acceptance areas

Each area has stories with Given / When / Then criteria. The MVP is not complete until all eight pass.

| # | Area | Stories |
|---|---|---|
| 1 | Starting and stopping timers offline | US-SYN-001 |
| 2 | Browser restart during an active session | US-SYN-002, US-REC-001, US-REC-010 |
| 3 | Task completion while offline | US-SYN-003 |
| 4 | Notes created and edited offline | US-SYN-004 |
| 5 | Synchronization after connectivity returns | US-SYN-005 |
| 6 | Retry behavior for failed synchronization, with visible status | US-SYN-006, US-SYN-009 |
| 7 | Duplicate-operation prevention | US-SYN-007 |
| 8 | Conflict detection and resolution | US-SYN-008, US-CNF-001 to US-CNF-010 |

Supporting stories: US-SYN-010 (local schema upgrades), US-SYN-011 (workflow edits offline), US-SYN-012 (durable local-first writes), US-SYN-013 (online-only actions).

## Step-to-story mapping

Generated from the **MVP** field of each story. Do not edit the table by hand. Regenerate it with `node tools/docs-check/check-docs.mjs --write`.

<!-- BEGIN GENERATED:step-table -->
| Step | Description | Stories | IDs |
|---|---|---|---|
| 1 | Create an engineer profile | 2 | US-PRF-001, US-PRF-002 |
| 2 | Create a client, project and song, or a standalone project | 9 | US-PRJ-001, US-PRJ-002, US-PRJ-003, US-PRJ-005, US-PRJ-006, US-PRJ-007, US-PRJ-008, US-TIER-002, US-TIER-003 |
| 3 | Select or compose a production workflow | 12 | US-PRJ-004, US-TPL-001, US-TPL-002, US-TPL-003, US-WFC-001, US-WFC-002, US-WFC-003, US-WFC-004, US-TIER-001, US-TIER-004, US-TIER-005, US-TIER-008 |
| 4 | Receive recommended time estimates | 7 | US-EST-001, US-EST-002, US-EST-003, US-EST-004, US-EST-005, US-EST-006, US-EST-007 |
| 5 | Access engineering guidance | 6 | US-KNW-001, US-KNW-002, US-KNW-003, US-KNW-004, US-KNW-005, US-KNW-007 |
| 6 | Complete tasks using checklists and completion criteria | 4 | US-TSK-001, US-TSK-002, US-TSK-003, US-TSK-004 |
| 7 | Track actual time | 9 | US-TMR-001, US-TMR-003, US-TMR-004, US-TMR-005, US-TMR-006, US-TMR-009, US-TMR-011, US-TMR-012, US-TMR-013 |
| 8 | Pause, resume and recover interrupted sessions | 12 | US-TMR-002, US-TMR-007, US-TMR-008, US-REC-001, US-REC-002, US-REC-003, US-REC-004, US-REC-005, US-REC-006, US-REC-007, US-REC-009, US-REC-011 |
| 9 | Flag tasks for later review | 2 | US-TSK-005, US-TSK-006 |
| 10 | Work offline with synchronization | 29 | US-TIER-006, US-KNW-006, US-TMR-010, US-TMR-014, US-REC-008, US-REC-010, US-SYN-001, US-SYN-002, US-SYN-003, US-SYN-004, US-SYN-005, US-SYN-006, US-SYN-007, US-SYN-008, US-SYN-009, US-SYN-010, US-SYN-011, US-SYN-012, US-SYN-013, US-CNF-001, US-CNF-002, US-CNF-003, US-CNF-004, US-CNF-005, US-CNF-006, US-CNF-007, US-CNF-008, US-CNF-009, US-CNF-010 |
| 11 | Review productivity results | 9 | US-ANA-001, US-ANA-002, US-ANA-003, US-ANA-004, US-ANA-005, US-ANA-006, US-ANA-007, US-ANA-008, US-ANA-009 |

Total MVP stories: 101. Stories outside the MVP: 10.
<!-- END GENERATED:step-table -->

## Dependency map

Arrows read as "enables": the target depends on the source.

```mermaid
graph TD
  Profile[Profile] --> Project[Project hierarchy]
  Profile --> Entitlements[Entitlements]
  Project --> Workflow[Workflow selection / composition]
  Entitlements --> Workflow
  Workflow --> Estimates[Estimates]
  Workflow --> Guidance[Engineering guidance]
  Workflow --> Tasks[Task completion + review flags]
  Tasks --> Timers[Timers]
  Timers --> Recovery[Session recovery]
  Timers --> Results[Productivity results]
  Estimates --> Results
  Sync[Offline + sync] --> Timers
  Sync --> Tasks
  Sync --> Conflicts[Conflict resolution]
```

### How the story dependencies are structured

- **Foundation stories** have no dependency on timers or tasks: US-SYN-005, US-SYN-006, US-SYN-007, US-SYN-009, US-SYN-010 and US-SYN-012. Timer stories depend on US-SYN-012 (durable local-first writes). In the map, the "Offline + sync" arrows into timers, task completion and conflict resolution are realized as follows: timers depend on the foundation, and the offline behavior of tasks and the conflict stories is expressed by the scenario stories below, which depend on both the feature and the foundation. A task's offline behavior is therefore covered by US-SYN-003 and BR-TSK-006, not by a dependency from the task stories onto sync.
- **Scenario stories** exercise a feature offline and depend on that feature plus the foundation: US-SYN-001 to US-SYN-004, US-SYN-008, US-SYN-011, US-CNF-001 to US-CNF-010. This keeps the story graph acyclic.
- The `Depends on` field of each story is authoritative.

### Dependency rules

- Every MVP story depends only on MVP stories.
- The dependency set is closed (no dependency points outside the story set) and acyclic.
- Both properties are checked by `node tools/docs-check/check-docs.mjs`. Run it whenever a story, rule or dependency changes. The tables in this document that are marked as generated are rewritten by `--write`.

### MVP story dependencies

<!-- BEGIN GENERATED:dependency-table -->
| Story | Depends on |
|---|---|
| US-PRF-001 | none |
| US-PRF-002 | US-PRF-001 |
| US-PRJ-001 | US-PRF-001 |
| US-PRJ-002 | US-PRJ-001 |
| US-PRJ-003 | US-PRJ-002 |
| US-PRJ-004 | US-PRJ-003, US-TPL-001, US-EST-001 |
| US-PRJ-005 | US-PRJ-001, US-TPL-001 |
| US-PRJ-006 | US-PRJ-002 |
| US-PRJ-007 | US-PRJ-001 |
| US-PRJ-008 | US-PRJ-001 |
| US-TPL-001 | US-PRJ-001 |
| US-TPL-002 | US-TPL-001 |
| US-TPL-003 | US-TPL-001 |
| US-WFC-001 | US-TPL-001, US-TIER-004 |
| US-WFC-002 | US-TPL-001, US-TIER-004 |
| US-WFC-003 | US-WFC-001, US-TIER-004 |
| US-WFC-004 | US-WFC-001 |
| US-TIER-001 | US-TPL-001, US-TIER-004 |
| US-TIER-002 | US-PRJ-001, US-TIER-004 |
| US-TIER-003 | US-TIER-002 |
| US-TIER-004 | US-PRF-001 |
| US-TIER-005 | US-TIER-002 |
| US-TIER-006 | US-TIER-002, US-TMR-003, US-SYN-005 |
| US-TIER-008 | US-TIER-004, US-WFC-001 |
| US-EST-001 | US-TPL-001, US-PRF-001 |
| US-EST-002 | US-EST-001, US-TIER-004 |
| US-EST-003 | US-EST-001 |
| US-EST-004 | US-EST-001, US-TIER-004 |
| US-EST-005 | US-EST-001 |
| US-EST-006 | US-EST-001 |
| US-EST-007 | US-EST-001 |
| US-KNW-001 | US-TPL-001 |
| US-KNW-002 | US-KNW-001, US-PRF-001 |
| US-KNW-003 | US-KNW-002 |
| US-KNW-004 | US-KNW-001 |
| US-KNW-005 | US-KNW-001, US-TIER-004 |
| US-KNW-006 | US-KNW-001, US-SYN-005 |
| US-KNW-007 | US-KNW-001 |
| US-TSK-001 | US-TPL-001, US-KNW-001 |
| US-TSK-002 | US-TSK-001 |
| US-TSK-003 | US-TPL-001 |
| US-TSK-004 | US-TSK-001 |
| US-TSK-005 | US-TSK-001 |
| US-TSK-006 | US-TSK-005 |
| US-TMR-001 | US-TSK-001, US-SYN-012 |
| US-TMR-002 | US-TMR-001 |
| US-TMR-003 | US-TMR-001 |
| US-TMR-004 | US-TMR-001 |
| US-TMR-005 | US-TMR-001 |
| US-TMR-006 | US-TMR-005 |
| US-TMR-007 | US-TMR-001, US-SYN-012 |
| US-TMR-008 | US-TMR-001 |
| US-TMR-009 | US-TMR-001 |
| US-TMR-010 | US-TMR-005, US-SYN-005 |
| US-TMR-011 | US-TMR-003 |
| US-TMR-012 | US-TMR-011, US-SYN-005 |
| US-TMR-013 | US-TMR-011 |
| US-TMR-014 | US-TMR-011, US-SYN-005 |
| US-REC-001 | US-TMR-007, US-TMR-008 |
| US-REC-002 | US-REC-001 |
| US-REC-003 | US-REC-001 |
| US-REC-004 | US-REC-001 |
| US-REC-005 | US-REC-001 |
| US-REC-006 | US-REC-001 |
| US-REC-007 | US-REC-006 |
| US-REC-008 | US-REC-001, US-SYN-005 |
| US-REC-009 | US-REC-006 |
| US-REC-010 | US-REC-001 |
| US-REC-011 | US-REC-001 |
| US-SYN-001 | US-TMR-003, US-SYN-012, US-SYN-005 |
| US-SYN-002 | US-TMR-007, US-REC-001, US-SYN-012 |
| US-SYN-003 | US-TSK-001, US-SYN-012, US-SYN-005 |
| US-SYN-004 | US-PRJ-007, US-SYN-012, US-SYN-005 |
| US-SYN-005 | none |
| US-SYN-006 | none |
| US-SYN-007 | none |
| US-SYN-008 | US-CNF-001 |
| US-SYN-009 | none |
| US-SYN-010 | none |
| US-SYN-011 | US-TPL-003, US-SYN-012, US-SYN-005 |
| US-SYN-012 | none |
| US-SYN-013 | US-PRJ-001 |
| US-CNF-001 | US-PRJ-007, US-SYN-005 |
| US-CNF-002 | US-CNF-001 |
| US-CNF-003 | US-CNF-001 |
| US-CNF-004 | US-CNF-001 |
| US-CNF-005 | US-TPL-003, US-SYN-005 |
| US-CNF-006 | US-PRJ-002, US-SYN-005 |
| US-CNF-007 | US-CNF-006 |
| US-CNF-008 | US-TMR-004, US-SYN-005 |
| US-CNF-009 | US-CNF-001 |
| US-CNF-010 | US-SYN-005 |
| US-ANA-001 | US-TMR-003, US-EST-001 |
| US-ANA-002 | US-TSK-003, US-TPL-003 |
| US-ANA-003 | US-TSK-002 |
| US-ANA-004 | US-ANA-001 |
| US-ANA-005 | US-ANA-001 |
| US-ANA-006 | US-ANA-001, US-TIER-004 |
| US-ANA-007 | US-ANA-001 |
| US-ANA-008 | US-ANA-001, US-SYN-005 |
| US-ANA-009 | US-ANA-001, US-TMR-011 |
<!-- END GENERATED:dependency-table -->

## Development entitlement assignment

In the MVP, a tier is assigned by an **admin-set backend entitlement** in the development and staging environments only (BR-ENT-007, US-TIER-004).

- Engineers have no payment or checkout screen.
- An administrator sets the engineer's tier through a backend mechanism that exists only in non-production environments. The mechanism is defined in the backend design.
- The entitlement checks themselves are production code, so tier behavior can be tested exactly as it will run later.
- A payment provider will replace the admin-set mechanism through the subscription state interface, without changes to the entitlement checks.
- Production has no tier assignment mechanism in the MVP, so production readiness for paying users depends on the deferred payment decision.

## Exit criteria

The MVP is complete when:

1. All MVP stories (see the mapping above) have passing automated tests for their criteria in the categories named on each story.
2. One end-to-end journey runs all eleven steps in sequence, including an offline segment with synchronization.
3. The eight offline acceptance areas pass.
4. Every gated capability is rejected by the backend when a modified client attempts it (US-TIER-005).
5. No business rule marked `unit` or `integration` in [business-rules.md](business-rules.md) lacks a passing test.
6. The recording, editing, mixing and mastering built-in templates each have knowledge content for every task.
7. The accessibility standard defined in the engineering constitution roadmap phase is met for the MVP user interface. Full validation also needs manual testing with assistive technologies and expert review.
8. Time corrections work as specified: replacement durations, complete audit history, pending versus confirmed status, explicit overlap confirmation, held conflicts, and acceptance by the backend regardless of tier (US-TMR-011 to US-TMR-014).

## Open items

These need your decision, or are deliberately left for later roadmap phases.

### Assumptions to confirm

| # | Item | Where it appears |
|---|---|---|
| 1 | Reusable custom templates (level 3) are outside the MVP experience, because they are not among the eleven steps. **Confirmed.** All built-in templates are available in Free. | This document, US-CTP-001 to US-CTP-005 |
| 2 | A project may exist before its first workflow is added. | BR-PRJ-001 |
| 3 | Starting a timer on a `not started` task moves it to `in progress`. | BR-TSK-007, US-TMR-001 |
| 4 | Timer events are never rejected for entitlement reasons, so offline work is never discarded. | BR-ENT-006, US-TIER-006 |
| 5 | Knowledge level fallback uses the nearest level, preferring the less advanced. | BR-KNW-002, US-KNW-003 |
| 6 | Closed: time corrections are included in the MVP as separate, immutable adjustment events (approved PC-04, ADR-0027). | US-TMR-011 to US-TMR-014 |
| 7 | Rejected offline workflow changes are shown with a reason and are not lost silently. | US-SYN-011 |

### Decisions for later roadmap phases

| # | Item | Roadmap phase |
|---|---|---|
| 8 | Exact heartbeat interval (default between 15 and 30 seconds). Closed: 15 seconds, and the heartbeat is one replaced record (ADR-0041, ADR-0044) | Data modeling |
| 9 | Value of the timestamp discrepancy limit used in reconciliation. Decided: 5 minutes, configurable, provisional until real flag counts exist (ADR-0044) | Data modeling |
| 10 | Whether history older than the retention window is hidden or purged, and how archived or deleted items count toward quantity limits. Closed: hidden, not purged. Archived projects and deleted records do not count. The wording of "active project" waits for the owner (ADR-0045) | Data modeling |
| 11 | The minimum Free core knowledge library must be defined before launch. A minimum is Proposed: for every task of the four built-in templates, the objective, the completion criteria (the checklist depends on them, BR-KNW-005), the common mistakes and beginner-level step-by-step guidance | Engineering knowledge |
| 12 | How per-step estimate detail is withheld from Free when estimation runs locally for offline use (EP-EST). Closed: the gateway computes the Free total, and only entitled tiers receive the ruleset (ADR-0045) | Data modeling |
| 13 | What happens to a running timer when its task is completed | Time management |
| 14 | Final tier limits (all values are provisional) | Subscription infrastructure |
| 15 | Seat count for Studio (provisional, deferred) | Studio collaboration, deferred |
| 16 | Recovery trigger stays at 12 hours by default. Changes go through an ADR. | Time management |
