# StudioQuest Business Rules

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md).

## How to read this document

- Every rule has a stable ID of the form `BR-<AREA>-<NNN>`. IDs are never reused or renumbered. A retired rule is marked **Retired** and keeps its ID.
- Each rule names its **owner** (the single owning module), its **test category** (`unit`, `integration` or `e2e`, and combinations) and, where relevant, its **backend enforcement point** (defined in [tiers.md](tiers.md), section "Backend enforcement points").
- Areas: TPL, WFC, CTP, TMR, REC, SYN, CNF, PRJ, EST, ANA, KNW, ENT, DAT, plus PRF and TSK. PRF (engineer profile) and TSK (task completion) are added so that every requirement has rules with the same ID scheme.
- Rules marked **Proposed detail** are interpretations to be confirmed. They are collected in [mvp.md](mvp.md), section "Open items".
- Stories that exercise a rule cite its ID. The full mapping is in [traceability.md](traceability.md).

## Test categories

| Category | Meaning |
|---|---|
| `unit` | Pure domain logic in a module, tested with Vitest and no I/O. |
| `integration` | Behavior across a module and its adapters (IndexedDB, Amplify Data, Lambda), tested with Vitest. |
| `e2e` | A user journey in the browser, tested with Playwright. |

## BR-TPL: Templates

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-TPL-001 | Templates are immutable. A published template version is never edited in place. | `workflow-engine` | unit | |
| BR-TPL-002 | Any change to a template creates a new template version. Versions are numbered and retained. | `workflow-engine` | unit | |
| BR-TPL-003 | A workflow records the ID and version of every template it was created from. | `workflow-engine` | unit | |
| BR-TPL-004 | Project-specific modifications never modify the original template or any other project's workflow. | `workflow-engine` | unit, integration | EP-WFV |
| BR-TPL-005 | All tiers can use all built-in templates, including the recording, editing, mixing and mastering templates. | `workflow-engine` | integration | EP-AUTH |
| BR-TPL-006 | When a template gets a new version, existing workflows keep the version they were created from. | `workflow-engine` | unit | |

## BR-WFC: Workflow composition and customization

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-WFC-001 | Capability levels map to tiers: level 1 (use a template) and 1a (basic adjustments) for all tiers; level 2 (composition) and 2a (full customization) for Pro and Studio; level 3 (custom templates) per BR-CTP. | `entitlements` | unit, integration | EP-ENT, EP-WFV |
| BR-WFC-002 | Basic adjustments are limited to: skipping tasks, reordering tasks within a workflow phase, overriding a task's time budget, and adding project notes. Free cannot add or remove workflow phases, add custom tasks or combine templates. | `workflow-engine` | unit, integration | EP-WFV |
| BR-WFC-003 | Composition combines built-in templates into one workflow. The workflow records every source template ID and version. | `workflow-engine` | unit | EP-WFV |
| BR-WFC-004 | Full customization (add, remove and reorder workflow phases and tasks, including custom tasks) is available to Pro and Studio. | `workflow-engine` | unit, integration | EP-WFV |
| BR-WFC-005 | The backend rejects any workflow write whose structural change exceeds the engineer's tier. The UI mirrors this but is never the enforcement. | `entitlements` | integration | EP-WFV |
| BR-WFC-006 | Rejected structural changes leave the existing workflow unchanged and return a reason the UI can show. | `workflow-engine` | integration | EP-WFV |

## BR-CTP: Custom templates

Custom templates are not part of the MVP experience (see [mvp.md](mvp.md)). The rules below are fixed now so that the data model and entitlement configuration are ready.

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-CTP-001 | Custom template limits: Free 0, Pro up to 25, Studio unlimited (future capability). The limit counts templates, not versions. | `entitlements` | unit, integration | EP-CNT |
| BR-CTP-002 | Saving a custom template creates an immutable version. Editing it creates a new version. | `workflow-engine` | unit | |
| BR-CTP-003 | Existing workflows keep the custom template version they were created from. | `workflow-engine` | unit | |
| BR-CTP-004 | At the limit, creating a new custom template is blocked. Existing custom templates stay readable and usable, and new versions of them can still be saved. | `entitlements` | integration | EP-CNT |
| BR-CTP-005 | After a downgrade, existing custom templates stay readable and usable in existing workflows. Only creation of new custom templates is blocked. | `entitlements` | integration | EP-CNT |
| BR-CTP-006 | Studio unlimited custom templates is a future capability and is not available in the MVP. | `entitlements` | integration | EP-ENT |

## BR-TMR: Timers and clocks

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-TMR-001 | Each user has at most one active timer. | `time-tracking` | unit, integration | EP-TMR |
| BR-TMR-002 | Timer activity is recorded as append-only events (`start`, `pause`, `resume`, `stop`) with client-generated IDs. Events are never edited or deleted. | `time-tracking` | unit | EP-IDM |
| BR-TMR-003 | Each event records a UTC wall-clock timestamp, a monotonic clock reading, a device ID and a runtime ID. | `time-tracking` | unit | |
| BR-TMR-004 | Monotonic readings are used only for elapsed time within one uninterrupted runtime. They are never compared across runtimes. | `time-tracking` | unit | |
| BR-TMR-005 | The server receipt timestamp is stored separately and never replaces the device wall-clock timestamp. | `time-tracking` | integration | EP-IDM |
| BR-TMR-006 | Timer state is persisted in IndexedDB on every event. | `time-tracking` | integration | |
| BR-TMR-007 | While a timer runs, a heartbeat (local "last known alive" wall-clock timestamp) is written to IndexedDB. The heartbeat is local only and needs no connectivity. Its interval is configurable (default between 15 and 30 seconds, fixed in the data model roadmap phase). | `time-tracking` | unit, integration | |
| BR-TMR-008 | Elapsed time and time entries are derived from events, not from stored counters. | `time-tracking` | unit | |
| BR-TMR-009 | During synchronization, discrepancies between device timestamps and receipt timestamps are flagged for review. They are never silently adjusted. | `time-tracking` | integration | EP-IDM |
| BR-TMR-010 | A timer survives browser restarts and offline periods. An active timer session is never silently reset or lost. | `time-tracking` | integration, e2e | |
| BR-TMR-011 | A timer is always started against exactly one task. | `time-tracking` | unit | |
| BR-TMR-012 | Starting a second timer while one is active requires the engineer to stop or pause the first. The system never runs two timers for one user on the same device. | `time-tracking` | unit, e2e | EP-TMR |
| BR-TMR-013 | An engineer can correct recorded time. A correction is a separate, immutable, append-only adjustment event that states a replacement effective duration for one time entry, not an additive change. Each adjustment identifies its target event, the prior version it builds on, the proposed duration, a reason, the actor, a timestamp and an idempotency identifier. Adjustments are idempotent, work offline and are never rejected because of subscription entitlement limits. Original timer events are never modified or deleted. | `time-tracking` | unit, integration | EP-IDM, EP-ENT |
| BR-TMR-014 | The effective duration of a time entry is the proposed duration of its latest resolved adjustment, or the duration derived from its original events when it has none. Every adjustment, with its prior version, reason, actor and timestamp, stays in a complete audit history together with the original values, and no adjustment is removed. Restoring an earlier value is a new adjustment. An adjustment that has not been synchronized is shown as pending and is distinguishable from one confirmed by the server. | `time-tracking` | unit, integration, e2e | |
| BR-TMR-015 | An adjustment must not give an entry a negative duration or place its time in the future. An adjustment that would make the entry overlap another time entry of the same engineer, including an overlap that only becomes apparent after synchronization, requires explicit confirmation after the interface shows the overlap and its effect on totals. Overlap is never accepted silently, so time is not double-counted without the engineer's confirmation. | `time-tracking` | unit, integration, e2e | |
| BR-TMR-016 | Adjustments to the same entry that are based on the same prior version are a conflict. Both proposals are preserved, the entry's effective duration is held at its last server-confirmed value, and the engineer resolves the conflict explicitly by choosing one proposal or entering a new duration. Latest-write-wins is never used. | `time-tracking` | unit, integration, e2e | EP-IDM |

## BR-REC: Interrupted-session recovery

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-REC-001 | On startup, a timer in the running state without a clean shutdown always triggers the recovery prompt. It is never auto-resolved. | `time-tracking` | unit, e2e | |
| BR-REC-002 | The recovery prompt shows the task, the start time, the last heartbeat and the gap. | `time-tracking` | e2e | |
| BR-REC-003 | The recovery options are: (1) keep time up to the last heartbeat, (2) set a custom end time, (3) count time through to now, with explicit confirmation, (4) discard the unrecorded gap and resume from now. | `time-tracking` | unit, e2e | |
| BR-REC-004 | The preselected option is always "keep time up to the last heartbeat". | `time-tracking` | unit, e2e | |
| BR-REC-005 | The recovery trigger is a configurable duration, default 12 hours. Changing it goes through an ADR and requires no logic change. | `time-tracking` | unit | |
| BR-REC-006 | If the gap exceeds the recovery trigger, "count time through to now" is not preselected, and the engineer must pick an explicit end time or deliberately confirm the full gap. | `time-tracking` | unit, e2e | |
| BR-REC-007 | There is no calendar-day rule. The application never accumulates multiple days of active work without engineer confirmation. | `time-tracking` | unit | |
| BR-REC-008 | Every recovery decision is stored as a timer event, so it syncs and can be audited. | `time-tracking` | unit, integration | EP-IDM |
| BR-REC-009 | If no heartbeat was written (the application stopped before the first one), the timer start time is used as the last known alive time. | `time-tracking` | unit | |
| BR-REC-010 | If two devices both hold a running timer for one user after offline use, this is a conflict. The engineer resolves it, and one active timer per user remains enforced. | `time-tracking` | integration, e2e | EP-TMR |
| BR-REC-011 | The recovery prompt works without connectivity. | `time-tracking` | integration, e2e | |

## BR-SYN: Offline and synchronization

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-SYN-001 | Changes in offline-capable features are written to IndexedDB (via `idb`) before any network call. | `sync` | integration | |
| BR-SYN-002 | Pending changes are held in a durable outbox until the server confirms them. | `sync` | unit, integration | |
| BR-SYN-003 | Every operation has an idempotency key. A repeated operation is applied only once. | `sync` | unit, integration | EP-IDM |
| BR-SYN-004 | Failed operations are retried and are never dropped. They remain in the outbox with a visible failed status until they succeed or the engineer resolves them. | `sync` | unit, integration | |
| BR-SYN-005 | The engineer can always see an explicit sync status: `synced`, `pending`, `syncing`, `failed` or `conflict`. | `sync` | e2e | |
| BR-SYN-006 | Local data has a schema version. Migrations never drop unsynchronized outbox entries. | `sync` | unit, integration | |
| BR-SYN-007 | Offline-capable operations in the MVP are: starting, pausing, resuming and stopping timers; recovering interrupted sessions; correcting recorded time; completing, skipping, reopening and flagging tasks; creating and editing notes; editing workflows. | `sync` | integration, e2e |  |
| BR-SYN-008 | When connectivity returns, the outbox synchronizes automatically, in order per entity. | `sync` | integration, e2e | |
| BR-SYN-009 | The sync domain is testable on its own behind clear interfaces. Amplify DataStore is not used. | `sync` | unit | |
| BR-SYN-010 | In the MVP, creating clients, projects and songs, and creating or composing a workflow from templates, requires connectivity. The interface states that connectivity is required and never presents an offline creation attempt as having succeeded. Existing synchronized projects and workflows remain usable offline, including task completion, notes and time tracking. This limitation is not extended to other creation operations without identifying the affected requirements and obtaining approval. | `sync` | e2e |  |

## BR-CNF: Conflicts

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-CNF-001 | Updates to mutable entities carry the version they were based on. The server rejects a stale update, and the conflict is detected. | `sync` | unit, integration | EP-VER |
| BR-CNF-002 | Conflicting project notes preserve both versions. | `sync` | unit, integration | EP-VER |
| BR-CNF-003 | Concurrent changes to the same workflow configuration, or to the same task's state, are conflicts that require explicit resolution. A conflict preserves both versions. Concurrent changes are never merged automatically unless the class of change has been demonstrated safe, is covered by tests and has been explicitly approved. The approved classes are C1 (a review flag change against a state or checklist change on one task), C2 (time budget overrides on different tasks of one workflow), C3 (reorders in different workflow phases of one workflow) and C4 (a time budget override against a reorder in one workflow). A class is enabled only once its tests pass, and no other class is approved for the MVP. | `sync` | unit, integration | EP-VER |
| BR-CNF-004 | For a conflict, the engineer can compare the versions, choose one, or manually merge them. | `sync` | e2e | |
| BR-CNF-005 | There are no silent overwrites and no universal last-writer-wins behavior. | `sync` | unit, integration | EP-VER |
| BR-CNF-006 | Non-overlapping changes to different fields of client, project, song and profile records merge automatically only when the changes are independent and cannot violate relationships, ownership or business invariants. This does not apply to notes, workflow configuration or task state. A combination of fields merges automatically only if it is in the record type's mergeable set and is covered by tests. | `sync` | unit, integration | EP-VER |
| BR-CNF-007 | Overlapping changes to the same field of a client, project, song or profile record, and concurrent changes to fields that are not in the record type's mergeable set, create a conflict record that preserves both values. | `sync` | unit, integration | EP-VER |
| BR-CNF-008 | Timer events, including adjustment events, are append-only and idempotent and merge without conflict. The only timer conflicts are two running timers (BR-REC-010) and adjustments based on the same prior version (BR-TMR-016). | `sync` | unit | EP-IDM |
| BR-CNF-009 | Unresolved conflicts do not block other work. They stay visible in the sync status until resolved. | `sync` | e2e | |
| BR-CNF-010 | A resolution is itself a versioned update and is applied through the normal sync path. | `sync` | integration | EP-VER |

## BR-PRJ: Project hierarchy

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-PRJ-001 | The hierarchy is Client, Project, Song, Workflow, Workflow phase, Task. Only the project and its workflow are required. A workflow is always owned by a project (directly or through a song). A project may exist before its first workflow is added. **Proposed detail** | `projects` | unit | |
| BR-PRJ-002 | Client, song and collection are optional. | `projects` | unit | |
| BR-PRJ-003 | Supported shapes: single-song project, multi-song project, EP, album, internal production project, client project, standalone project. | `projects` | unit, e2e | |
| BR-PRJ-004 | A workflow attaches to a song or to the project itself. A project can have both song workflows and a project-level workflow. | `projects` | unit | |
| BR-PRJ-005 | A project total is the sum of its song workflows plus its project-level workflow. | `projects` | unit | |
| BR-PRJ-006 | Workflow phases and tasks are parts of a workflow instance and are not separately user-managed entities. | `workflow-engine` | unit | |
| BR-PRJ-007 | Project type and collection are labels, not required levels of the hierarchy. | `projects` | unit | |
| BR-PRJ-008 | A single-song project need not expose the song layer in the UI. | `projects` | e2e | |
| BR-PRJ-009 | Project notes are stored on the project and are offline-capable (BR-SYN-007). | `projects` | integration | EP-VER |
| BR-PRJ-010 | Optional `organizationId` and `externalRefs` are extension points in the data model. They are not implemented in the MVP. | `projects` | unit | |

## BR-EST: Estimation

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-EST-001 | Every estimate is explainable. It carries the list of rules and inputs that produced it. | `estimation-engine` | unit | |
| BR-EST-002 | Estimation rules are configurable data, not hardcoded calculations. | `estimation-engine` | unit | |
| BR-EST-003 | Every estimate records the ruleset version that produced it. | `estimation-engine` | unit | |
| BR-EST-004 | Estimation is deterministic. The same inputs and ruleset give the same estimate. | `estimation-engine` | unit | |
| BR-EST-005 | Estimation inputs are the workflow, project attributes and the engineer level. | `estimation-engine` | unit | |
| BR-EST-006 | Free receives a basic estimate (total time). Pro and Studio receive full per-step estimates with explanations. | `estimation-engine` | integration | EP-EST |
| BR-EST-007 | An estimate is a recommendation. The engineer may override a task's time budget (a basic adjustment). | `estimation-engine` | unit | EP-WFV |

## BR-ANA: Analytics

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-ANA-001 | Analytics provide three distinct measures: time efficiency, workflow consistency and repeated task revisions. | `analytics` | unit | |
| BR-ANA-002 | Exceeding a budget or estimate is never classified as a failure. Wording is neutral ("over estimate"). | `analytics` | unit, e2e | |
| BR-ANA-003 | Output is observations and recommendations, not penalizing scores. | `analytics` | unit | |
| BR-ANA-004 | Analytics are derived from authoritative source records (timer events, task state and workflow configuration). Analytics queries are scoped to the authenticated owner, have a defined date window and use pagination, and never perform unbounded table scans. The analytics contract does not depend on how source records are read, so pre-aggregated roll-ups can be introduced later without changing it. Roll-ups are not part of the MVP and are introduced only when measured performance or usage justifies them, recorded in an ADR. Any roll-up is a cache that can be rebuilt from source records. | `analytics` | unit, integration | EP-AUTH, EP-ANA |
| BR-ANA-005 | History depth by tier: Free last 30 days with basic totals; Pro full history and trends; Studio full (team roll-ups deferred). | `analytics` | integration | EP-ANA |
| BR-ANA-006 | Data captured offline is included in analytics after it synchronizes. | `analytics` | integration | |
| BR-ANA-007 | Analytics calculate time from effective durations, using original events and applicable adjustments. An entry in adjustment conflict counts at its held duration. Pending adjustments are included only where the screen says so, and confirmed overlaps are identified rather than hidden. | `analytics` | unit, integration | |

## BR-KNW: Engineering knowledge

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-KNW-001 | Knowledge content has eight sections: objective, recommended techniques, step-by-step guidance, educational explanation, listening criteria, completion criteria, common mistakes, optional advanced techniques. | `knowledge` | unit | |
| BR-KNW-002 | Content depth adapts to engineer level (`beginner`, `intermediate`, `pro`) through level variants. If a section has no variant for the engineer's level, level fallback applies. **Proposed detail:** the fallback order is defined in the knowledge design, and by default uses the nearest level, preferring the less advanced. | `knowledge` | unit | |
| BR-KNW-003 | Knowledge content is stored separately from workflow definitions and referenced by ID and version. Adding or changing content requires no workflow engine change. | `knowledge` | unit, integration | |
| BR-KNW-004 | A task keeps the content version it was created with unless the engineer chooses to update. | `knowledge` | unit | |
| BR-KNW-005 | Completion criteria feed the task completion checklist (BR-TSK-001). | `knowledge` | unit | |
| BR-KNW-006 | Free receives the core library. Pro and Studio receive the full library. | `knowledge` | integration | EP-KNW |
| BR-KNW-007 | Knowledge content for tasks in active workflows is available offline. | `knowledge` | integration, e2e | |

## BR-ENT: Entitlements

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-ENT-001 | Entitlements are enforced on the backend. The UI mirrors them but is never the enforcement. | `entitlements` | integration | EP-ENT |
| BR-ENT-002 | Limits and capabilities are configuration data, not hardcoded. | `entitlements` | unit | |
| BR-ENT-003 | Over-limit behavior: existing data stays readable, and only creation of new items is blocked. | `entitlements` | integration | EP-CNT |
| BR-ENT-004 | Quantity limits are enforced with a conditional write against a per-user counter. | `entitlements` | integration | EP-CNT |
| BR-ENT-005 | Offline grace: entitlement is decided by the backend at sync time. A device that was offline after a downgrade may finish active work. | `entitlements` | integration | EP-ENT |
| BR-ENT-006 | Offline use of active sessions and data export are never gated by tier. Timer events are never rejected for entitlement reasons. **Proposed detail** | `entitlements` | integration | EP-ENT |
| BR-ENT-007 | In the MVP, the tier is assigned by an admin-set backend entitlement in development and staging only. There is no payment provider. | `entitlements` | integration | EP-ENT |
| BR-ENT-008 | Active project limit: Free 3, Pro unlimited, Studio unlimited (provisional). | `entitlements` | integration | EP-CNT |
| BR-ENT-009 | Client limit: Free 3, Pro unlimited, Studio unlimited (provisional). | `entitlements` | integration | EP-CNT |
| BR-ENT-010 | Time history retention: Free 90 days, Pro unlimited, Studio unlimited (provisional). Retention must not rely on table scans (flag for the data model roadmap phase). Until the behavior for older data (hidden or purged) is decided, no data is deleted by retention. **Proposed detail** | `entitlements` | integration | EP-ANA |
| BR-ENT-011 | Studio collaboration, seats, team permissions and shared templates are deferred. They are labelled "planned, deferred" and not implemented. In the MVP, the Studio tier behaves like Pro for a single user. | `entitlements` | integration | EP-ENT |
| BR-ENT-012 | A tampered or outdated client cannot exceed its entitlements. The backend decides regardless of client state. | `entitlements` | integration | EP-ENT |

## BR-DAT: Data export and deletion

BR-DAT rules are design constraints for the MVP. Export and deletion flows themselves are future work.

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-DAT-001 | An engineer can export all of their data. Export is never gated by tier. | `identity` | integration | EP-AUTH |
| BR-DAT-002 | An engineer can delete their data. Deletion covers all modules and the local data on the device. | `identity` | integration | EP-AUTH |
| BR-DAT-003 | `identity` coordinates export and deletion. Each module provides its own export and deletion through an interface. | `identity` | unit | |
| BR-DAT-004 | Every stored record carries the owning user's ID so that export and deletion can find it without table scans. | `identity` | unit, integration | EP-AUTH |

## BR-PRF: Engineer profile

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-PRF-001 | An engineer profile has an engineer level: `beginner`, `intermediate` or `pro`. | `identity` | unit | EP-AUTH |
| BR-PRF-002 | The engineer can change their level at any time. The change affects knowledge depth and estimate inputs from then on. It does not alter recorded data. | `identity` | unit | |
| BR-PRF-003 | A profile is created after first sign-in, before the engineer creates a project. | `identity` | e2e | EP-AUTH |
| BR-PRF-004 | Profile data is included in export and deletion. | `identity` | integration | EP-AUTH |

## BR-TSK: Task completion

| ID | Rule | Owner | Test | Enforcement |
|---|---|---|---|---|
| BR-TSK-001 | A task is completed through a checklist built from its completion criteria. A task is complete when all required checklist items are checked. | `workflow-engine` | unit | |
| BR-TSK-002 | Task states are `not started`, `in progress`, `complete` and `skipped`. Only valid transitions are allowed: `not started` to `in progress`, `in progress` to `complete`, `complete` to `in progress` (reopen), any non-complete state to `skipped`, and `skipped` to `not started`. | `workflow-engine` | unit | |
| BR-TSK-003 | Skipping a task is a basic adjustment available to all tiers. | `workflow-engine` | unit | EP-WFV |
| BR-TSK-004 | Reopening a completed task records a revision. Revisions feed the repeated task revisions measure. | `workflow-engine` | unit | |
| BR-TSK-005 | Any task can be flagged for later review, optionally with a note. The flag is independent of task state and can be cleared. | `workflow-engine` | unit | |
| BR-TSK-006 | Task completion, skipping, reopening and flagging work offline (BR-SYN-007). | `workflow-engine` | integration, e2e | |
| BR-TSK-007 | Starting a timer on a `not started` task moves it to `in progress`. **Proposed detail** | `workflow-engine` | unit | |
