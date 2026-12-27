# Data Model

Status: roadmap phase 06, milestones M1 (entities and queries) and M2 (local model). **Draft for approval.** Server keys, indexes, counters and transaction shapes are not decided here. They come in milestones M2 to M4 of [the Phase 06 plan](../../.kiro/specs/phase-06-data-modeling/tasks.md). Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

This document lists each entity, who owns it, how it is versioned and authorized, and the queries it must serve. Following ENG-BE-020, queries are listed before keys, so keys are chosen to serve them.

## 1. Rules that apply to every model

- Every user-owned record carries `ownerId` (the Cognito subject, [ADR-0024](../adr/0024-ownership-model.md)), so export, deletion and authorization never scan (BR-DAT-004, ENG-BE-001).
- Authorization is default-deny with an owner-based rule on each model. Reference data has no owner and allows read to authenticated users only, filtered by entitlement where the story requires it (EP-KNW, EP-EST).
- Clients never write models directly. Every write goes through the write gateway ([ADR-0042](../adr/0042-lambda-write-gateway.md)), so generated model mutations are disabled for clients.
- Mutable records carry `serverVersion`, a number increased by each applied operation, and the receipt timestamp of the last change taken from the server clock ([offline-and-sync.md](offline-and-sync.md), section 3).
- Append-only records (timer events, template versions) are never updated. A repeated write with the same ID is a no-op.
- Every record carries a schema version for its stored shape, so it can be read after a later change (ADR-0018).
- `organizationId` and `externalRefs` are reserved on `Project` and are not used (BR-PRJ-010, ADR-0024).
- The module that owns an entity owns its schema ([domain-modules.md](domain-modules.md)).

## 2. User-owned entities

| Entity | Owner module | Version unit | Mutable | Notes |
|---|---|---|---|---|
| Profile | `identity` | One record | Yes | Engineer level (BR-PRF-001). One per user. Created after first sign-in (BR-PRF-003) |
| Client | `projects` | One record | Yes | Optional parent of a project (BR-PRJ-002). Counted for limits (BR-ENT-009) |
| Project | `projects` | One record | Yes | Required. Holds type and collection labels (BR-PRJ-007), status and end date. Counted when active (BR-ENT-008) |
| Song | `projects` | One record | Yes | Optional child of a project (BR-PRJ-002) |
| Project note | `projects` | One note | Yes | Stored on the project (BR-PRJ-009). Whole-note conflict detection |
| Workflow | `workflow-engine` | One workflow instance | Yes | A configuration document: workflow phases, tasks, source template IDs and versions (BR-TPL-003), time budget overrides, skips and order. Attached to a song or to the project (BR-PRJ-004). Workflow phases and tasks are parts of it (BR-PRJ-006) |
| Task state | `workflow-engine` | One task | Yes | State, checklist, review flag with note, revision count. One record per task so work on different tasks never conflicts |
| Timer event | `time-tracking` | One event | No | `start`, `pause`, `resume`, `stop`, recovery decisions and adjustment events. Client-generated ID, device sequence ([ADR-0041](../adr/0041-timer-ordering-takeover-and-heartbeat.md)), UTC timestamp, monotonic reading, device ID, runtime ID, separate server receipt timestamp |
| Entitlement record | `entitlements` | One record | By administrators only | The engineer's tier and any limit overrides (BR-ENT-007). Written by the tier administration function, never by the client |
| Usage counter | `entitlements` | One counter per limited quantity | By the gateway only | Active projects, clients and, later, custom templates (BR-ENT-004). Counting of archived and deleted items is decided in M3 |
| Operation marker | `sync` | One operation | No | Idempotency record with the stored result. Expires after 90 days ([offline-and-sync.md](offline-and-sync.md), section 6) |
| Conflict summary | `sync` | One conflict | By the gateway only | Metadata about an open conflict (AP-12). The full conflict record with both versions stays on the detecting device ([ADR-0043](../adr/0043-conflict-policy-after-spike-4.md)). Whether refused operations are stored on the server is decided in M3 (R-77) |

Time entries are not stored. They are derived from timer events and adjustment events (glossary, "Time entry"), so a stored entry could disagree with its events. M2 and M3 may revisit this only with a measured reason.

## 3. Reference data

Reference data has no owner. It is versioned and immutable once published.

| Entity | Owner module | Notes |
|---|---|---|
| Template version | `workflow-engine` | Built-in templates by ID and version (BR-TPL-001, BR-TPL-002). Custom templates are outside the MVP experience, and their limits are reserved in the entitlement keys |
| Knowledge content version | `knowledge` | Structured content by task and level, stored separately from workflows (BR-KNW) |
| Ruleset version | `estimation-engine` | Estimation rules stored as data, tagged with the ruleset version (BR-EST) |
| Entitlement configuration | `entitlements` | Tier limits and capabilities as configuration data (BR-ENT-002) |

Whether reference data lives in tables or ships as versioned files served with the application is decided in M3. Both must meet EP-KNW and EP-EST (withholding for Free).

## 4. Queries per entity

Pattern IDs are from the catalog in [backend-and-aws.md](backend-and-aws.md), section 5. All server queries are scoped to the authenticated owner.

| Entity | Queries it must serve | Patterns |
|---|---|---|
| Profile | Get by owner. Changes since a cursor. Export and deletion | AP-10, AP-15 |
| Client | List by owner. Changes since a cursor. Count for the limit (by counter, not by counting rows) | AP-02, AP-10, AP-14 |
| Project | List by owner. Changes since a cursor. Count active projects (by counter). Export and deletion | AP-01, AP-10, AP-14, AP-15 |
| Song | List by project. Changes since a cursor | AP-03, AP-10 |
| Project note | List by project. Changes since a cursor | AP-07, AP-10 |
| Workflow | List by project or song. Changes since a cursor | AP-04, AP-10 |
| Task state | List by workflow. List flagged tasks by project. Changes since a cursor | AP-05, AP-06, AP-10 |
| Timer event | List by session or entry, including adjustment events. Find the active session of the user. List by owner within a date window, paginated. Changes since a cursor | AP-08, AP-09, AP-10 |
| Entitlement record, usage counter | Get by owner | AP-14 |
| Operation marker | Get by owner and operation ID | AP-11 |
| Conflict summary | List open conflicts by owner | AP-12 |
| Template version, knowledge content version, ruleset version | Get by ID and version. List the latest versions | AP-13 |
| Every user-owned entity | List all records of an owner by type, for export and deletion | AP-15 |

## 5. Observations that shape the keys

1. **AP-10 touches every mutable entity.** The delta pull asks for changes since a cursor, per entity type, ordered by server update time. Every mutable and append-only user-owned entity therefore needs an owner-scoped, update-ordered access path. This is the most widely shared pattern, so key design in M3 starts from it.
2. **Display reads are local.** The interface reads from IndexedDB ([offline-and-sync.md](offline-and-sync.md), section 2). Server list queries (AP-01 to AP-07) exist for the first pull, recovery after local data loss and export. They can be served by AP-10 plus a filter on the client, unless M3 finds a reason to add an index for them.
3. **Counts come from counters, never from counting rows** (ENG-BE-023, BR-ENT-004).
4. **AP-09 is the only windowed, paginated read of source events** (BR-ANA-004). Its window is capped by the tier (EP-ANA, US-TIER-007).
5. **A workflow is a bounded document.** Its size limit is set in M3, well below the 400 KB item limit. Task states are separate records so the document does not grow with task activity.
6. **Gap check.** Every pattern AP-01 to AP-15 has at least one entity above. No pattern in the catalog lacks an entity, and no entity lacks a pattern. A profile lookup (get by owner) needs no new pattern because it is a key lookup.

## 6. Local model, schema version 1

Roadmap phase 06, milestone M2. Decisions are proposed in [ADR-0044](../adr/0044-local-data-model-decisions.md) and build on [ADR-0040](../adr/0040-single-record-atomic-local-writes.md) and [ADR-0041](../adr/0041-timer-ordering-takeover-and-heartbeat.md). The database layout is in [offline-and-sync.md](offline-and-sync.md), section 2.

### 6.1 Stores

The stores of section 2.2 of that document, plus one that was missing: `profiles` (owner `identity`), holding the engineer's profile as an entity record. Local schema version 1 is the first version, so there is no migration yet.

| Store | Key | Indexes |
|---|---|---|
| Entity stores (`profiles`, `clients`, `projects`, `songs`, `notes`, `workflows`, `task_states`) | `id` | `firstSequence` and `lastSequence`, both present only while the record has pending operations. A parent index per child type (`projectId` on songs, notes and workflows, `workflowId` on task states) and `flagged` on task states |
| `timer_events` | `id` | `session` plus device sequence, and `syncState` plus device sequence for delivery |
| `timer_session`, `heartbeat`, `meta`, `coordination` | fixed keys | none |
| `conflicts` | `id` | `entityId` |
| `templates`, `knowledge`, `entitlements`, `settings` | `id` | none |

The outbox is the union of the `firstSequence` indexes across entity stores and the `syncState` index on timer events.

### 6.2 Entity record

| Field | Purpose |
|---|---|
| `id`, `ownerId` | Identity and owner |
| `schemaVersion` | Shape version of this record (lazy migration, ADR-0044) |
| `serverVersion` | Last version confirmed by the server, and the base for the next operation |
| `data` | The entity's fields, validated by its schema |
| `localRev` | Counter increased by each local write, used to detect changes during a write |
| `pending` | Pending operations in order, each with the envelope of [offline-and-sync.md](offline-and-sync.md), section 4.1 |
| `firstSequence`, `lastSequence` | Sequence of the oldest and newest pending operation. Absent when `pending` is empty |

A timer event is one record that holds its own delivery state, so it needs no separate operation. Its fields follow [timer-reliability.md](timer-reliability.md) and ADR-0041.

### 6.3 Which operations merge

An operation merges into an earlier pending operation only when the earlier one has not been sent. The merged operation keeps the earlier operation's ID and base version.

| Operation | Merge key | Merges |
|---|---|---|
| `note.create`, `note.edit` | The note | Yes. An edit before the first send folds into the create |
| `task.checklist.set` | The task | Yes |
| `task.flag.set`, `task.flag.clear` | The task | Yes |
| `workflow.reorder` | The workflow phase | Yes |
| `workflow.budget.override` | The task | Yes |
| Flat record edits (client, project, song, profile) | The record | Yes, field by field within the same pending operation |
| `task.complete`, `task.reopen`, `task.skip`, `task.unskip` | none | No. Every step counts (BR-TSK-002, BR-TSK-004) |
| `workflow.structure.edit`, `conflict.resolve` | none | No |

### 6.4 Limits and configuration

| Key | Default | Source |
|---|---|---|
| `outbox.maxPendingPerEntity` | 50 | ADR-0044 |
| `outbox.maxPendingPerAccount` | 2,000 | ADR-0044 |
| `outbox.warnAtFraction` | 0.8 | ADR-0044 |
| `timer.heartbeatIntervalMs` | 15,000 | ADR-0041 |
| `timer.discrepancyLimitMs` | 300,000 | ADR-0044 |
| `migration.batchSize` | 500 | ADR-0044 |
| `migration.versionChangeBudgetMs` | 1,000 (test threshold) | ADR-0044 |

All values are configuration data (structure steering). They are provisional until production tests and real use confirm them.

### 6.5 Open items from this section

- Starting a timer on a `not started` task also moves the task to `in progress` (BR-TSK-007). The timer event and the task state are two records, so a crash between them can leave the event without the state change. The state is derivable from the events, and the design for repairing it at startup is settled when `workflow-engine` and `time-tracking` are specified.
- The cap values are not measured against real use. A production test reaches each cap and checks that nothing is dropped.
- Whether any browser breaks the one-at-a-time rule for readwrite transactions that the sequence relies on is checked by a production test in three browsers.

## 7. Open items for later milestones

| Item | Milestone |
|---|---|
| Keys and indexes for every query above | M3 |
| Archived and deleted items and counters, history retention (hidden or purged) | M3 |
| Reference data in tables or as versioned files | M3 |
| Refused operations stored on the server (R-77) | M3 |
| Mergeable field sets and coupled groups for client, song and profile | M4 |
| Size limits for notes and workflow documents | M3 |

## 8. Traceability

Business rules: BR-SYN-001, BR-SYN-002, BR-SYN-006, BR-TMR-009, BR-DAT-004, BR-PRJ-001 to BR-PRJ-010, BR-TPL-001 to BR-TPL-003, BR-TSK-001 to BR-TSK-007, BR-ENT-001 to BR-ENT-012, BR-TMR-004. Engineering rules: ENG-BE-001, ENG-BE-020, ENG-BE-023. Roadmap phase 06 plan: `.kiro/specs/phase-06-data-modeling/`.
