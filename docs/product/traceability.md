# StudioQuest Traceability Matrix

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md).

This file is generated. Do not edit it by hand. Regenerate it with `node tools/docs-check/check-docs.mjs --write`.

This matrix links every requirement to its stories, every story to its business rules and owning module, and every business rule back to the stories that exercise it. It is the acceptance check for roadmap phase 01.

Related documents: [user-stories.md](user-stories.md), [business-rules.md](business-rules.md), [features.md](features.md), [mvp.md](mvp.md), [tiers.md](tiers.md).

## Completeness checks

Results of the last run of the documentation checker. See `tools/docs-check/README.md`.

| Check | Result |
|---|---|
| Every requirement has at least one story, matches the story index and maps to one feature | Pass |
| Every story has the required fields, cites at least one business rule and has Given / When / Then criteria | Pass |
| Every business rule has a stable ID, an owner, a test category and valid enforcement points, and is cited by a story | Pass |
| Every feature has exactly one owning module, and every module owns a feature | Pass |
| Every MVP story depends only on MVP stories, and the dependency graph is acyclic | Pass |

## Requirement summary

| Requirement | Feature | Owning module(s) of stories | Stories | MVP stories |
|---|---|---|---|---|
| REQ-PRF | FEAT-01 | `identity` | 2 | 2 |
| REQ-PRJ | FEAT-07 | `projects` | 8 | 8 |
| REQ-TPL | FEAT-02 | `workflow-engine` | 3 | 3 |
| REQ-WFC | FEAT-03 | `entitlements`, `workflow-engine` | 4 | 4 |
| REQ-CTP | FEAT-03 | `entitlements`, `workflow-engine` | 5 | 0 |
| REQ-TIER | FEAT-10 | `entitlements` | 8 | 7 |
| REQ-EST | FEAT-04 | `estimation-engine` | 7 | 7 |
| REQ-KNW | FEAT-05 | `knowledge` | 7 | 7 |
| REQ-TSK | FEAT-13 | `workflow-engine` | 6 | 6 |
| REQ-TMR | FEAT-06 | `time-tracking` | 14 | 14 |
| REQ-REC | FEAT-12 | `time-tracking` | 11 | 11 |
| REQ-SYN | FEAT-09 | `sync` | 13 | 13 |
| REQ-CNF | FEAT-11 | `sync` | 10 | 10 |
| REQ-ANA | FEAT-08 | `analytics` | 9 | 9 |
| REQ-DAT | FEAT-14 | `identity` | 4 | 0 |

## Feature ownership

| Feature | Owning module | Requirements | Stories | MVP stories |
|---|---|---|---|---|
| FEAT-01 Engineer profile and experience levels | `identity` | REQ-PRF | 2 | 2 |
| FEAT-02 Built-in workflow templates | `workflow-engine` | REQ-TPL | 3 | 3 |
| FEAT-03 Composable and customizable project workflows, reusable custom templates | `workflow-engine` | REQ-WFC, REQ-CTP | 9 | 4 |
| FEAT-04 Rules-based project complexity and time estimation | `estimation-engine` | REQ-EST | 7 | 7 |
| FEAT-05 Guided tasks and educational resources | `knowledge` | REQ-KNW | 7 | 7 |
| FEAT-06 Task timers and time tracking | `time-tracking` | REQ-TMR | 14 | 14 |
| FEAT-07 Client, project and song management | `projects` | REQ-PRJ | 8 | 8 |
| FEAT-08 Productivity analytics | `analytics` | REQ-ANA | 9 | 9 |
| FEAT-09 Offline functionality and synchronization | `sync` | REQ-SYN | 13 | 13 |
| FEAT-10 Subscription tiers and entitlements | `entitlements` | REQ-TIER | 8 | 7 |
| FEAT-11 Conflict detection and resolution | `sync` | REQ-CNF | 10 | 10 |
| FEAT-12 Interrupted-session recovery | `time-tracking` | REQ-REC | 11 | 11 |
| FEAT-13 Task completion, checklists and review flags | `workflow-engine` | REQ-TSK | 6 | 6 |
| FEAT-14 Data export and deletion | `identity` | REQ-DAT | 4 | 0 |

## Story matrix

Columns: requirement, story, priority, MVP, business rules, owning module, test categories.

| Requirement | Story | Priority | MVP | Business rules | Owner | Test |
|---|---|---|---|---|---|---|
| REQ-PRF | US-PRF-001 Create an engineer profile | Must | Yes (step 1) | BR-PRF-001, BR-PRF-003 | `identity` | unit, e2e |
| REQ-PRF | US-PRF-002 Change my experience level | Should | Yes (step 1) | BR-PRF-002 | `identity` | unit |
| REQ-PRJ | US-PRJ-001 Create a standalone project | Must | Yes (step 2) | BR-PRJ-001, BR-PRJ-002, BR-PRJ-003 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-002 Create a client, project and song | Must | Yes (step 2) | BR-PRJ-001, BR-PRJ-002 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-003 Create multi-song projects, EPs and albums | Must | Yes (step 2) | BR-PRJ-003, BR-PRJ-007 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-004 Use a project-level workflow with song workflows | Should | Yes (step 3) | BR-PRJ-004, BR-PRJ-005 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-005 Run an internal production project with no songs | Should | Yes (step 2) | BR-PRJ-003, BR-PRJ-004 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-006 Single-song project without extra layers | Should | Yes (step 2) | BR-PRJ-008 | `projects` | e2e |
| REQ-PRJ | US-PRJ-007 Add project notes | Must | Yes (step 2) | BR-PRJ-009, BR-WFC-002 | `projects` | unit, e2e |
| REQ-PRJ | US-PRJ-008 Extension points exist without deferred features | Should | Yes (step 2) | BR-PRJ-010, BR-ENT-011 | `projects` | unit |
| REQ-TPL | US-TPL-001 Select a built-in template | Must | Yes (step 3) | BR-TPL-003, BR-TPL-005 | `workflow-engine` | unit, e2e |
| REQ-TPL | US-TPL-002 Template versions are retained | Must | Yes (step 3) | BR-TPL-001, BR-TPL-002, BR-TPL-006 | `workflow-engine` | unit |
| REQ-TPL | US-TPL-003 Basic adjustments leave the template unchanged | Must | Yes (step 3) | BR-TPL-004, BR-WFC-002 | `workflow-engine` | unit, integration |
| REQ-WFC | US-WFC-001 Combine built-in templates into a project workflow | Must | Yes (step 3) | BR-WFC-001, BR-WFC-003 | `workflow-engine` | unit, integration |
| REQ-WFC | US-WFC-002 Fully customize a project workflow | Must | Yes (step 3) | BR-WFC-001, BR-WFC-004, BR-TPL-004, BR-PRJ-006 | `workflow-engine` | unit, integration |
| REQ-WFC | US-WFC-003 Free tier cannot compose or fully customize | Must | Yes (step 3) | BR-WFC-002, BR-WFC-005, BR-WFC-006 | `entitlements` | integration, e2e |
| REQ-WFC | US-WFC-004 Composed workflows keep all sources | Should | Yes (step 3) | BR-WFC-003, BR-TPL-003, BR-TPL-006 | `workflow-engine` | unit |
| REQ-CTP | US-CTP-001 Save a workflow as a custom template | Should | No | BR-CTP-001, BR-CTP-002 | `workflow-engine` | unit, integration |
| REQ-CTP | US-CTP-002 Editing a custom template creates a new version | Should | No | BR-CTP-002, BR-CTP-003 | `workflow-engine` | unit |
| REQ-CTP | US-CTP-003 Pro limit of 25 custom templates | Should | No | BR-CTP-001, BR-CTP-004 | `entitlements` | integration |
| REQ-CTP | US-CTP-004 Free tier has no custom templates | Should | No | BR-CTP-001 | `entitlements` | integration |
| REQ-CTP | US-CTP-005 Downgrade keeps custom templates usable | Should | No | BR-CTP-005, BR-ENT-003 | `entitlements` | integration |
| REQ-TIER | US-TIER-001 All tiers get all built-in templates | Must | Yes (step 3) | BR-TPL-005, BR-ENT-002 | `entitlements` | integration |
| REQ-TIER | US-TIER-002 Active project and client limits on Free | Must | Yes (step 2) | BR-ENT-003, BR-ENT-004, BR-ENT-008, BR-ENT-009 | `entitlements` | integration, e2e |
| REQ-TIER | US-TIER-003 Over-limit data stays readable after a downgrade | Should | Yes (step 2) | BR-ENT-003 | `entitlements` | integration |
| REQ-TIER | US-TIER-004 Admin sets a tier in development and staging | Must | Yes (step 3) | BR-ENT-007, BR-ENT-002 | `entitlements` | integration |
| REQ-TIER | US-TIER-005 Entitlements cannot be bypassed from the client | Must | Yes (step 3) | BR-ENT-001, BR-ENT-012 | `entitlements` | integration |
| REQ-TIER | US-TIER-006 Entitlements are decided at sync time for offline work | Should | Yes (step 10) | BR-ENT-005, BR-ENT-006 | `entitlements` | integration |
| REQ-TIER | US-TIER-007 Free tier time history window | Could | No | BR-ENT-010 | `entitlements` | integration |
| REQ-TIER | US-TIER-008 Studio-only capabilities are labelled as planned | Must | Yes (step 3) | BR-ENT-011, BR-CTP-006 | `entitlements` | integration, e2e |
| REQ-EST | US-EST-001 Receive a recommended time estimate | Must | Yes (step 4) | BR-EST-004, BR-EST-005 | `estimation-engine` | unit |
| REQ-EST | US-EST-002 Per-step estimate with explanation | Must | Yes (step 4) | BR-EST-001, BR-EST-006 | `estimation-engine` | unit, integration |
| REQ-EST | US-EST-003 Estimates record the ruleset version | Must | Yes (step 4) | BR-EST-003, BR-EST-001 | `estimation-engine` | unit |
| REQ-EST | US-EST-004 Free tier receives a basic estimate | Must | Yes (step 4) | BR-EST-006 | `estimation-engine` | integration |
| REQ-EST | US-EST-005 Override a task's time budget | Must | Yes (step 4) | BR-EST-007, BR-WFC-002 | `estimation-engine` | unit, integration |
| REQ-EST | US-EST-006 Estimates reflect the engineer level | Should | Yes (step 4) | BR-EST-005, BR-PRF-002 | `estimation-engine` | unit |
| REQ-EST | US-EST-007 Estimation rules are data | Should | Yes (step 4) | BR-EST-002, BR-EST-004 | `estimation-engine` | unit |
| REQ-KNW | US-KNW-001 View structured guidance for a task | Must | Yes (step 5) | BR-KNW-001 | `knowledge` | unit, e2e |
| REQ-KNW | US-KNW-002 Guidance depth adapts to my level | Must | Yes (step 5) | BR-KNW-002 | `knowledge` | unit, e2e |
| REQ-KNW | US-KNW-003 Level fallback when a variant is missing | Should | Yes (step 5) | BR-KNW-002 | `knowledge` | unit |
| REQ-KNW | US-KNW-004 Tasks keep their content version | Should | Yes (step 5) | BR-KNW-004, BR-KNW-003 | `knowledge` | unit |
| REQ-KNW | US-KNW-005 Core library on Free, full library on Pro and Studio | Should | Yes (step 5) | BR-KNW-006 | `knowledge` | integration |
| REQ-KNW | US-KNW-006 Guidance is available offline | Should | Yes (step 10) | BR-KNW-007 | `knowledge` | integration, e2e |
| REQ-KNW | US-KNW-007 New content needs no workflow engine change | Should | Yes (step 5) | BR-KNW-003 | `knowledge` | unit, integration |
| REQ-TSK | US-TSK-001 Complete a task with a checklist | Must | Yes (step 6) | BR-TSK-001, BR-TSK-002, BR-KNW-005 | `workflow-engine` | unit, e2e |
| REQ-TSK | US-TSK-002 Reopen a completed task | Should | Yes (step 6) | BR-TSK-002, BR-TSK-004 | `workflow-engine` | unit |
| REQ-TSK | US-TSK-003 Skip a task | Must | Yes (step 6) | BR-TSK-003, BR-TSK-002 | `workflow-engine` | unit, integration |
| REQ-TSK | US-TSK-004 Invalid task transitions are rejected | Must | Yes (step 6) | BR-TSK-002 | `workflow-engine` | unit |
| REQ-TSK | US-TSK-005 Flag a task for later review | Must | Yes (step 9) | BR-TSK-005 | `workflow-engine` | unit, e2e |
| REQ-TSK | US-TSK-006 Review flagged tasks | Must | Yes (step 9) | BR-TSK-005 | `workflow-engine` | e2e |
| REQ-TMR | US-TMR-001 Start a timer on a task | Must | Yes (step 7) | BR-TMR-001, BR-TMR-002, BR-TMR-011, BR-TSK-007 | `time-tracking` | unit, e2e |
| REQ-TMR | US-TMR-002 Pause and resume a timer | Must | Yes (step 8) | BR-TMR-002, BR-TMR-008 | `time-tracking` | unit, e2e |
| REQ-TMR | US-TMR-003 Stop a timer and create a time entry | Must | Yes (step 7) | BR-TMR-002, BR-TMR-008 | `time-tracking` | unit, e2e |
| REQ-TMR | US-TMR-004 Only one active timer per user | Must | Yes (step 7) | BR-TMR-001, BR-TMR-012 | `time-tracking` | unit, e2e |
| REQ-TMR | US-TMR-005 Events record both clocks | Must | Yes (step 7) | BR-TMR-003, BR-TMR-004 | `time-tracking` | unit |
| REQ-TMR | US-TMR-006 Elapsed time is not affected by clock changes | Should | Yes (step 7) | BR-TMR-004, BR-TMR-008 | `time-tracking` | unit |
| REQ-TMR | US-TMR-007 Timer state survives a restart | Must | Yes (step 8) | BR-TMR-006, BR-TMR-010 | `time-tracking` | integration, e2e |
| REQ-TMR | US-TMR-008 Heartbeat while a timer runs | Must | Yes (step 8) | BR-TMR-007 | `time-tracking` | unit, integration |
| REQ-TMR | US-TMR-009 Timer events are never silently changed | Must | Yes (step 7) | BR-TMR-002, BR-TMR-010 | `time-tracking` | unit |
| REQ-TMR | US-TMR-010 Server receipt time is stored separately | Should | Yes (step 10) | BR-TMR-005, BR-TMR-009 | `time-tracking` | integration |
| REQ-TMR | US-TMR-011 Correct recorded time | Must | Yes (step 7) | BR-TMR-013, BR-TMR-014, BR-SYN-007 | `time-tracking` | unit, integration, e2e |
| REQ-TMR | US-TMR-012 See the history and status of a time entry | Should | Yes (step 7) | BR-TMR-014 | `time-tracking` | unit, e2e |
| REQ-TMR | US-TMR-013 Validate corrections and confirm overlaps | Must | Yes (step 7) | BR-TMR-015 | `time-tracking` | unit, integration, e2e |
| REQ-TMR | US-TMR-014 Concurrent corrections are preserved and resolved | Must | Yes (step 10) | BR-TMR-016, BR-CNF-008 | `time-tracking` | unit, integration, e2e |
| REQ-REC | US-REC-001 Recovery prompt after an interruption | Must | Yes (step 8) | BR-REC-001, BR-REC-002, BR-TMR-010 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-002 Safe default in the recovery prompt | Must | Yes (step 8) | BR-REC-003, BR-REC-004 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-003 Set a custom end time | Must | Yes (step 8) | BR-REC-003 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-004 Count time through to now with confirmation | Must | Yes (step 8) | BR-REC-003 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-005 Discard the gap and resume | Must | Yes (step 8) | BR-REC-003 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-006 Long gaps need an explicit choice | Must | Yes (step 8) | BR-REC-005, BR-REC-006 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-007 Multiple days are never accumulated silently | Must | Yes (step 8) | BR-REC-007, BR-REC-006 | `time-tracking` | unit, e2e |
| REQ-REC | US-REC-008 Recovery decisions are stored as events | Must | Yes (step 10) | BR-REC-008, BR-SYN-003 | `time-tracking` | unit, integration |
| REQ-REC | US-REC-009 Recovery trigger is configurable | Should | Yes (step 8) | BR-REC-005 | `time-tracking` | unit |
| REQ-REC | US-REC-010 Recovery works offline | Must | Yes (step 10) | BR-REC-011, BR-SYN-007 | `time-tracking` | integration, e2e |
| REQ-REC | US-REC-011 Recovery when no heartbeat was written | Should | Yes (step 8) | BR-REC-009 | `time-tracking` | unit |
| REQ-SYN | US-SYN-001 Start and stop timers offline | Must | Yes (step 10) | BR-SYN-007, BR-SYN-001, BR-TMR-010 | `sync` | integration, e2e |
| REQ-SYN | US-SYN-002 Browser restart during an active session | Must | Yes (step 10) | BR-SYN-007, BR-TMR-010, BR-REC-001 | `sync` | e2e |
| REQ-SYN | US-SYN-003 Complete tasks offline | Must | Yes (step 10) | BR-SYN-007, BR-TSK-006 | `sync` | integration, e2e |
| REQ-SYN | US-SYN-004 Create and edit notes offline | Must | Yes (step 10) | BR-SYN-007, BR-PRJ-009 | `sync` | integration, e2e |
| REQ-SYN | US-SYN-005 Synchronize when connectivity returns | Must | Yes (step 10) | BR-SYN-008, BR-SYN-002 | `sync` | unit, integration, e2e |
| REQ-SYN | US-SYN-006 Retry failed synchronization | Must | Yes (step 10) | BR-SYN-004, BR-SYN-005 | `sync` | unit, integration |
| REQ-SYN | US-SYN-007 Prevent duplicate operations | Must | Yes (step 10) | BR-SYN-003 | `sync` | unit, integration |
| REQ-SYN | US-SYN-008 Conflicts are detected and shown | Must | Yes (step 10) | BR-CNF-001, BR-CNF-005, BR-SYN-005 | `sync` | integration, e2e |
| REQ-SYN | US-SYN-009 Visible sync status | Must | Yes (step 10) | BR-SYN-005 | `sync` | e2e |
| REQ-SYN | US-SYN-010 Local data upgrades keep unsynced work | Must | Yes (step 10) | BR-SYN-006 | `sync` | unit, integration |
| REQ-SYN | US-SYN-011 Edit workflows offline | Must | Yes (step 10) | BR-SYN-007, BR-WFC-005 | `sync` | integration, e2e |
| REQ-SYN | US-SYN-012 Local-first durable writes | Must | Yes (step 10) | BR-SYN-001, BR-SYN-002, BR-SYN-009 | `sync` | unit, integration |
| REQ-SYN | US-SYN-013 Creating projects, songs and workflows needs a connection in the MVP | Should | Yes (step 10) | BR-SYN-010, BR-SYN-007 | `sync` | e2e |
| REQ-CNF | US-CNF-001 Conflicting notes preserve both versions | Must | Yes (step 10) | BR-CNF-001, BR-CNF-002, BR-CNF-005 | `sync` | unit, integration, e2e |
| REQ-CNF | US-CNF-002 Compare conflicting versions | Must | Yes (step 10) | BR-CNF-004 | `sync` | e2e |
| REQ-CNF | US-CNF-003 Choose one version | Must | Yes (step 10) | BR-CNF-004, BR-CNF-010 | `sync` | e2e |
| REQ-CNF | US-CNF-004 Manually merge versions | Must | Yes (step 10) | BR-CNF-004, BR-CNF-010 | `sync` | e2e |
| REQ-CNF | US-CNF-005 Conflicting workflow edits preserve both versions | Must | Yes (step 10) | BR-CNF-003, BR-CNF-004, BR-CNF-005 | `sync` | integration, e2e |
| REQ-CNF | US-CNF-006 Independent changes merge automatically | Must | Yes (step 10) | BR-CNF-006, BR-CNF-005 | `sync` | unit, integration |
| REQ-CNF | US-CNF-007 Overlapping changes create a conflict record | Must | Yes (step 10) | BR-CNF-007, BR-CNF-005 | `sync` | unit |
| REQ-CNF | US-CNF-008 Two running timers on two devices | Must | Yes (step 10) | BR-REC-010, BR-TMR-001, BR-CNF-008 | `sync` | integration, e2e |
| REQ-CNF | US-CNF-009 Unresolved conflicts do not block work | Should | Yes (step 10) | BR-CNF-009, BR-SYN-005 | `sync` | e2e |
| REQ-CNF | US-CNF-010 Stale writes are rejected, never overwritten | Must | Yes (step 10) | BR-CNF-001, BR-CNF-005 | `sync` | unit, integration |
| REQ-ANA | US-ANA-001 Time efficiency | Must | Yes (step 11) | BR-ANA-001, BR-ANA-003 | `analytics` | unit, e2e |
| REQ-ANA | US-ANA-002 Workflow consistency | Should | Yes (step 11) | BR-ANA-001 | `analytics` | unit, e2e |
| REQ-ANA | US-ANA-003 Repeated task revisions | Should | Yes (step 11) | BR-ANA-001, BR-TSK-004 | `analytics` | unit, e2e |
| REQ-ANA | US-ANA-004 Over-estimate is described neutrally | Must | Yes (step 11) | BR-ANA-002 | `analytics` | unit, e2e |
| REQ-ANA | US-ANA-005 Observations and recommendations | Should | Yes (step 11) | BR-ANA-003, BR-ANA-002 | `analytics` | unit |
| REQ-ANA | US-ANA-006 History depth by tier | Should | Yes (step 11) | BR-ANA-005 | `analytics` | integration |
| REQ-ANA | US-ANA-007 Analytics queries are bounded and scoped | Should | Yes (step 11) | BR-ANA-004 | `analytics` | unit, integration |
| REQ-ANA | US-ANA-008 Offline data appears in analytics after sync | Should | Yes (step 11) | BR-ANA-006 | `analytics` | integration |
| REQ-ANA | US-ANA-009 Analytics use effective durations | Should | Yes (step 11) | BR-ANA-007, BR-ANA-004 | `analytics` | unit, integration |
| REQ-DAT | US-DAT-001 Export all my data | Should | No | BR-DAT-001, BR-DAT-003, BR-PRF-004 | `identity` | integration |
| REQ-DAT | US-DAT-002 Delete my data | Should | No | BR-DAT-002, BR-DAT-003 | `identity` | integration |
| REQ-DAT | US-DAT-003 Export is available on every tier | Should | No | BR-DAT-001, BR-ENT-006 | `identity` | integration |
| REQ-DAT | US-DAT-004 Records can be found by owner without scans | Should | No | BR-DAT-004 | `identity` | unit, integration |

## Business rule coverage

| Rule | Owner | Test | Enforcement | Stories |
|---|---|---|---|---|
| BR-TPL-001 | `workflow-engine` | unit | n/a | US-TPL-002 |
| BR-TPL-002 | `workflow-engine` | unit | n/a | US-TPL-002 |
| BR-TPL-003 | `workflow-engine` | unit | n/a | US-TPL-001, US-WFC-004 |
| BR-TPL-004 | `workflow-engine` | unit, integration | EP-WFV | US-TPL-003, US-WFC-002 |
| BR-TPL-005 | `workflow-engine` | integration | EP-AUTH | US-TPL-001, US-TIER-001 |
| BR-TPL-006 | `workflow-engine` | unit | n/a | US-TPL-002, US-WFC-004 |
| BR-WFC-001 | `entitlements` | unit, integration | EP-ENT, EP-WFV | US-WFC-001, US-WFC-002 |
| BR-WFC-002 | `workflow-engine` | unit, integration | EP-WFV | US-PRJ-007, US-TPL-003, US-WFC-003, US-EST-005 |
| BR-WFC-003 | `workflow-engine` | unit | EP-WFV | US-WFC-001, US-WFC-004 |
| BR-WFC-004 | `workflow-engine` | unit, integration | EP-WFV | US-WFC-002 |
| BR-WFC-005 | `entitlements` | integration | EP-WFV | US-WFC-003, US-SYN-011 |
| BR-WFC-006 | `workflow-engine` | integration | EP-WFV | US-WFC-003 |
| BR-CTP-001 | `entitlements` | unit, integration | EP-CNT | US-CTP-001, US-CTP-003, US-CTP-004 |
| BR-CTP-002 | `workflow-engine` | unit | n/a | US-CTP-001, US-CTP-002 |
| BR-CTP-003 | `workflow-engine` | unit | n/a | US-CTP-002 |
| BR-CTP-004 | `entitlements` | integration | EP-CNT | US-CTP-003 |
| BR-CTP-005 | `entitlements` | integration | EP-CNT | US-CTP-005 |
| BR-CTP-006 | `entitlements` | integration | EP-ENT | US-TIER-008 |
| BR-TMR-001 | `time-tracking` | unit, integration | EP-TMR | US-TMR-001, US-TMR-004, US-CNF-008 |
| BR-TMR-002 | `time-tracking` | unit | EP-IDM | US-TMR-001, US-TMR-002, US-TMR-003, US-TMR-009 |
| BR-TMR-003 | `time-tracking` | unit | n/a | US-TMR-005 |
| BR-TMR-004 | `time-tracking` | unit | n/a | US-TMR-005, US-TMR-006 |
| BR-TMR-005 | `time-tracking` | integration | EP-IDM | US-TMR-010 |
| BR-TMR-006 | `time-tracking` | integration | n/a | US-TMR-007 |
| BR-TMR-007 | `time-tracking` | unit, integration | n/a | US-TMR-008 |
| BR-TMR-008 | `time-tracking` | unit | n/a | US-TMR-002, US-TMR-003, US-TMR-006 |
| BR-TMR-009 | `time-tracking` | integration | EP-IDM | US-TMR-010 |
| BR-TMR-010 | `time-tracking` | integration, e2e | n/a | US-TMR-007, US-TMR-009, US-REC-001, US-SYN-001, US-SYN-002 |
| BR-TMR-011 | `time-tracking` | unit | n/a | US-TMR-001 |
| BR-TMR-012 | `time-tracking` | unit, e2e | EP-TMR | US-TMR-004 |
| BR-TMR-013 | `time-tracking` | unit, integration | EP-IDM, EP-ENT | US-TMR-011 |
| BR-TMR-014 | `time-tracking` | unit, integration, e2e | n/a | US-TMR-011, US-TMR-012 |
| BR-TMR-015 | `time-tracking` | unit, integration, e2e | n/a | US-TMR-013 |
| BR-TMR-016 | `time-tracking` | unit, integration, e2e | EP-IDM | US-TMR-014 |
| BR-REC-001 | `time-tracking` | unit, e2e | n/a | US-REC-001, US-SYN-002 |
| BR-REC-002 | `time-tracking` | e2e | n/a | US-REC-001 |
| BR-REC-003 | `time-tracking` | unit, e2e | n/a | US-REC-002, US-REC-003, US-REC-004, US-REC-005 |
| BR-REC-004 | `time-tracking` | unit, e2e | n/a | US-REC-002 |
| BR-REC-005 | `time-tracking` | unit | n/a | US-REC-006, US-REC-009 |
| BR-REC-006 | `time-tracking` | unit, e2e | n/a | US-REC-006, US-REC-007 |
| BR-REC-007 | `time-tracking` | unit | n/a | US-REC-007 |
| BR-REC-008 | `time-tracking` | unit, integration | EP-IDM | US-REC-008 |
| BR-REC-009 | `time-tracking` | unit | n/a | US-REC-011 |
| BR-REC-010 | `time-tracking` | integration, e2e | EP-TMR | US-CNF-008 |
| BR-REC-011 | `time-tracking` | integration, e2e | n/a | US-REC-010 |
| BR-SYN-001 | `sync` | integration | n/a | US-SYN-001, US-SYN-012 |
| BR-SYN-002 | `sync` | unit, integration | n/a | US-SYN-005, US-SYN-012 |
| BR-SYN-003 | `sync` | unit, integration | EP-IDM | US-REC-008, US-SYN-007 |
| BR-SYN-004 | `sync` | unit, integration | n/a | US-SYN-006 |
| BR-SYN-005 | `sync` | e2e | n/a | US-SYN-006, US-SYN-008, US-SYN-009, US-CNF-009 |
| BR-SYN-006 | `sync` | unit, integration | n/a | US-SYN-010 |
| BR-SYN-007 | `sync` | integration, e2e | n/a | US-TMR-011, US-REC-010, US-SYN-001, US-SYN-002, US-SYN-003, US-SYN-004, US-SYN-011, US-SYN-013 |
| BR-SYN-008 | `sync` | integration, e2e | n/a | US-SYN-005 |
| BR-SYN-009 | `sync` | unit | n/a | US-SYN-012 |
| BR-SYN-010 | `sync` | e2e | n/a | US-SYN-013 |
| BR-CNF-001 | `sync` | unit, integration | EP-VER | US-SYN-008, US-CNF-001, US-CNF-010 |
| BR-CNF-002 | `sync` | unit, integration | EP-VER | US-CNF-001 |
| BR-CNF-003 | `sync` | unit, integration | EP-VER | US-CNF-005 |
| BR-CNF-004 | `sync` | e2e | n/a | US-CNF-002, US-CNF-003, US-CNF-004, US-CNF-005 |
| BR-CNF-005 | `sync` | unit, integration | EP-VER | US-SYN-008, US-CNF-001, US-CNF-005, US-CNF-006, US-CNF-007, US-CNF-010 |
| BR-CNF-006 | `sync` | unit, integration | EP-VER | US-CNF-006 |
| BR-CNF-007 | `sync` | unit, integration | EP-VER | US-CNF-007 |
| BR-CNF-008 | `sync` | unit | EP-IDM | US-TMR-014, US-CNF-008 |
| BR-CNF-009 | `sync` | e2e | n/a | US-CNF-009 |
| BR-CNF-010 | `sync` | integration | EP-VER | US-CNF-003, US-CNF-004 |
| BR-PRJ-001 | `projects` | unit | n/a | US-PRJ-001, US-PRJ-002 |
| BR-PRJ-002 | `projects` | unit | n/a | US-PRJ-001, US-PRJ-002 |
| BR-PRJ-003 | `projects` | unit, e2e | n/a | US-PRJ-001, US-PRJ-003, US-PRJ-005 |
| BR-PRJ-004 | `projects` | unit | n/a | US-PRJ-004, US-PRJ-005 |
| BR-PRJ-005 | `projects` | unit | n/a | US-PRJ-004 |
| BR-PRJ-006 | `workflow-engine` | unit | n/a | US-WFC-002 |
| BR-PRJ-007 | `projects` | unit | n/a | US-PRJ-003 |
| BR-PRJ-008 | `projects` | e2e | n/a | US-PRJ-006 |
| BR-PRJ-009 | `projects` | integration | EP-VER | US-PRJ-007, US-SYN-004 |
| BR-PRJ-010 | `projects` | unit | n/a | US-PRJ-008 |
| BR-EST-001 | `estimation-engine` | unit | n/a | US-EST-002, US-EST-003 |
| BR-EST-002 | `estimation-engine` | unit | n/a | US-EST-007 |
| BR-EST-003 | `estimation-engine` | unit | n/a | US-EST-003 |
| BR-EST-004 | `estimation-engine` | unit | n/a | US-EST-001, US-EST-007 |
| BR-EST-005 | `estimation-engine` | unit | n/a | US-EST-001, US-EST-006 |
| BR-EST-006 | `estimation-engine` | integration | EP-EST | US-EST-002, US-EST-004 |
| BR-EST-007 | `estimation-engine` | unit | EP-WFV | US-EST-005 |
| BR-ANA-001 | `analytics` | unit | n/a | US-ANA-001, US-ANA-002, US-ANA-003 |
| BR-ANA-002 | `analytics` | unit, e2e | n/a | US-ANA-004, US-ANA-005 |
| BR-ANA-003 | `analytics` | unit | n/a | US-ANA-001, US-ANA-005 |
| BR-ANA-004 | `analytics` | unit, integration | EP-AUTH, EP-ANA | US-ANA-007, US-ANA-009 |
| BR-ANA-005 | `analytics` | integration | EP-ANA | US-ANA-006 |
| BR-ANA-006 | `analytics` | integration | n/a | US-ANA-008 |
| BR-ANA-007 | `analytics` | unit, integration | n/a | US-ANA-009 |
| BR-KNW-001 | `knowledge` | unit | n/a | US-KNW-001 |
| BR-KNW-002 | `knowledge` | unit | n/a | US-KNW-002, US-KNW-003 |
| BR-KNW-003 | `knowledge` | unit, integration | n/a | US-KNW-004, US-KNW-007 |
| BR-KNW-004 | `knowledge` | unit | n/a | US-KNW-004 |
| BR-KNW-005 | `knowledge` | unit | n/a | US-TSK-001 |
| BR-KNW-006 | `knowledge` | integration | EP-KNW | US-KNW-005 |
| BR-KNW-007 | `knowledge` | integration, e2e | n/a | US-KNW-006 |
| BR-ENT-001 | `entitlements` | integration | EP-ENT | US-TIER-005 |
| BR-ENT-002 | `entitlements` | unit | n/a | US-TIER-001, US-TIER-004 |
| BR-ENT-003 | `entitlements` | integration | EP-CNT | US-CTP-005, US-TIER-002, US-TIER-003 |
| BR-ENT-004 | `entitlements` | integration | EP-CNT | US-TIER-002 |
| BR-ENT-005 | `entitlements` | integration | EP-ENT | US-TIER-006 |
| BR-ENT-006 | `entitlements` | integration | EP-ENT | US-TIER-006, US-DAT-003 |
| BR-ENT-007 | `entitlements` | integration | EP-ENT | US-TIER-004 |
| BR-ENT-008 | `entitlements` | integration | EP-CNT | US-TIER-002 |
| BR-ENT-009 | `entitlements` | integration | EP-CNT | US-TIER-002 |
| BR-ENT-010 | `entitlements` | integration | EP-ANA | US-TIER-007 |
| BR-ENT-011 | `entitlements` | integration | EP-ENT | US-PRJ-008, US-TIER-008 |
| BR-ENT-012 | `entitlements` | integration | EP-ENT | US-TIER-005 |
| BR-DAT-001 | `identity` | integration | EP-AUTH | US-DAT-001, US-DAT-003 |
| BR-DAT-002 | `identity` | integration | EP-AUTH | US-DAT-002 |
| BR-DAT-003 | `identity` | unit | n/a | US-DAT-001, US-DAT-002 |
| BR-DAT-004 | `identity` | unit, integration | EP-AUTH | US-DAT-004 |
| BR-PRF-001 | `identity` | unit | EP-AUTH | US-PRF-001 |
| BR-PRF-002 | `identity` | unit | n/a | US-PRF-002, US-EST-006 |
| BR-PRF-003 | `identity` | e2e | EP-AUTH | US-PRF-001 |
| BR-PRF-004 | `identity` | integration | EP-AUTH | US-DAT-001 |
| BR-TSK-001 | `workflow-engine` | unit | n/a | US-TSK-001 |
| BR-TSK-002 | `workflow-engine` | unit | n/a | US-TSK-001, US-TSK-002, US-TSK-003, US-TSK-004 |
| BR-TSK-003 | `workflow-engine` | unit | EP-WFV | US-TSK-003 |
| BR-TSK-004 | `workflow-engine` | unit | n/a | US-TSK-002, US-ANA-003 |
| BR-TSK-005 | `workflow-engine` | unit | n/a | US-TSK-005, US-TSK-006 |
| BR-TSK-006 | `workflow-engine` | integration, e2e | n/a | US-SYN-003 |
| BR-TSK-007 | `workflow-engine` | unit | n/a | US-TMR-001 |

## Story ownership versus rule ownership

A story's owner is the module that delivers the user-visible behavior. A story may exercise rules owned by another module. Rules are always owned by exactly one module, and the rule table in [business-rules.md](business-rules.md) is authoritative.

Every story's owner owns at least one rule the story cites.

## Persona coverage (MVP stories)

| Persona | MVP stories |
|---|---|
| Beginner | 20 |
| Full studio | 2 |
| Intermediate / home-studio | 20 |
| Pro | 59 |
