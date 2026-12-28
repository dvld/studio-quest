# Data Model

Status: roadmap phase 06, milestones M1 to M4. The decisions behind it are accepted in [ADR-0044](../adr/0044-local-data-model-decisions.md) and [ADR-0045](../adr/0045-server-data-model.md). Roadmap phase 06 is closed (the merge groups are in [offline-and-sync.md](offline-and-sync.md), section 12.3, and the plan is in [the Phase 06 tasks](../../.kiro/specs/phase-06-data-modeling/tasks.md)). Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

This document lists each entity, who owns it, how it is versioned and authorized, and the queries it must serve. Following ENG-BE-020, queries (sections 2 to 5) come before keys (section 7), so keys are chosen to serve them.

## 1. Rules that apply to every model

- Every user-owned record carries `ownerId` (the Cognito subject, [ADR-0024](../adr/0024-ownership-model.md)), so export, deletion and authorization never scan (BR-DAT-004, ENG-BE-001).
- Authorization is default-deny with an owner-based rule on each model. Reference data has no owner and is read through a function that applies the tier (EP-KNW, EP-EST), or is bundled when it is open to every tier (section 7.7).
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
| Entitlement record | `entitlements` | One record | By administrators only | The engineer's tier and any limit overrides (BR-ENT-007). Stored as an item of `UserControl`. Written by the tier administration function, never by the client |
| Usage counter | `entitlements` | One counter per limited quantity | By the gateway only | Active projects, clients and, later, custom templates (BR-ENT-004). Counting rules are in section 7.6 |
| Operation marker | `sync` | One operation | No | Idempotency record with the stored result. Expires after 90 days ([offline-and-sync.md](offline-and-sync.md), section 6) |

Conflicts have no server entity. The conflict record with both versions stays on the detecting device ([ADR-0043](../adr/0043-conflict-policy-after-spike-4.md)), and refused operations are not stored on the server (section 7.11).

Time entries are not stored. They are derived from timer events and adjustment events (glossary, "Time entry"), so a stored entry could disagree with its events. M2 and M3 may revisit this only with a measured reason.

## 3. Reference data

Reference data has no owner. It is versioned and immutable once published.

| Entity | Owner module | Notes |
|---|---|---|
| Template version | `workflow-engine` | Built-in templates by ID and version (BR-TPL-001, BR-TPL-002). Custom templates are outside the MVP experience, and their limits are reserved in the entitlement keys |
| Knowledge content version | `knowledge` | Structured content by task and level, stored separately from workflows (BR-KNW) |
| Ruleset version | `estimation-engine` | Estimation rules stored as data, tagged with the ruleset version (BR-EST) |
| Entitlement configuration | `entitlements` | Tier limits and capabilities as configuration data (BR-ENT-002) |

Where each kind lives is decided in section 7.7: templates are bundled, knowledge and rulesets are read through a function that withholds content from Free.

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
| Conflicts | None on the server. AP-12 is not served in the MVP | none |
| Operation marker | Get by owner and operation ID | AP-11 |
| Template version, knowledge content version, ruleset version | Get by ID and version. List the latest versions | AP-13 |
| Every user-owned entity | List all records of an owner by type, for export and deletion | AP-15 |

## 5. Observations that shape the keys

1. **AP-10 touches every mutable entity.** The delta pull asks for changes since a cursor, per entity type, ordered by server update time. Every mutable and append-only user-owned entity therefore needs an owner-scoped, update-ordered access path. This is the most widely shared pattern, so key design in M3 starts from it.
2. **Display reads are local.** The interface reads from IndexedDB ([offline-and-sync.md](offline-and-sync.md), section 2). Server list queries (AP-01 to AP-07) exist for the first pull, recovery after local data loss and export. M3 serves them by a query of the owner's partition with a filter, and adds no index (section 7.3).
3. **Counts come from counters, never from counting rows** (ENG-BE-023, BR-ENT-004).
4. **AP-09 is the only windowed, paginated read of source events** (BR-ANA-004). Its window is capped by the tier (EP-ANA, US-TIER-007), so the read goes through a function and not through a generated query.
5. **A workflow is a bounded document.** Its size limit is set in section 7.9, well below the 400 KB item limit. Task states are separate records so the document does not grow with task activity.
6. **Gap check.** Every pattern AP-01 to AP-15 has at least one entity above, except AP-12, which no story needs on the server and which is dropped for the MVP (section 7.3). No entity lacks a pattern. A profile lookup (get by owner) needs no new pattern because it is a key lookup.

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

## 7. Server model

Roadmap phase 06, milestone M3. Decisions are proposed in [ADR-0045](../adr/0045-server-data-model.md). The write path is [ADR-0042](../adr/0042-lambda-write-gateway.md). Keys cannot be changed in place, so any later change to this section needs an ADR (ENG-BE-009).

### 7.1 Principles

1. **The owner is part of every key.** Every user-owned table has the partition key `ownerId`. A record is found by owner and ID, so one engineer can never collide with or probe another engineer's IDs, and every query is bounded by one owner (ADR-0024, BR-DAT-004).
2. **One table per model.** Amplify Data creates one table per model (Spike 2). A single-table design is not used.
3. **Clients read, the gateway writes.** Generated create, update and delete mutations are disabled for clients (ADR-0042).
4. **Reads that need a tier decision go through a function.** Timer event history, knowledge content and rulesets are read through a Lambda reader that calls the `entitlements` library. Generated queries would let the client choose its own window or content, which would make the UI the enforcement (BR-ENT-001).
5. **Time keys are fixed-width UTC text** (`2026-12-27T10:15:30.123Z`), so text order is time order.

### 7.2 Models and keys

| Model | Partition key | Sort key | Secondary indexes | Client reads |
|---|---|---|---|---|
| `Profile`, `Client`, `Project`, `Song`, `ProjectNote`, `Workflow`, `TaskState` | `ownerId` | `id` | `byOwnerUpdated`: `ownerId`, `updatedKey` (`receivedAt#id`) | Yes, by owner rule |
| `TimerEvent` | `ownerId` | `id` (the event or adjustment ID) | `byOwnerUpdated`: `ownerId`, `updatedKey`. `bySession`: `ownerId`, `sessionKey` (`sessionId#deviceId#sequence`, sequence padded to 12 digits). `byEventTime`: `ownerId`, `eventKey` (`deviceTimestamp#id`) | No. Only through the reader function |
| `UserControl` | `ownerId` | `itemKey` | none | Yes, read only |
| `OperationMarker` | `ownerId` | `operationId` | none. Time to live on `expiresAt` | No |
| `KnowledgeContent` | `contentKey` (`taskId#level`) | `version` (number) | none | No. Only through the reader function |
| `Ruleset` | `rulesetId` | `version` (number) | none | No. Only through the reader function |

Items of `UserControl`: `entitlement` (tier and limit overrides), `counter#activeProjects`, `counter#clients` and `timerLock` (the active session of the user: session ID, device ID, start time).

Every mutable record also holds `serverVersion`, `receivedAt` (server clock), `updatedKey`, `lastOperationId` (used by the retention policy check for operations older than 90 days, [offline-and-sync.md](offline-and-sync.md), section 6), `deletedAt` (reserved for tombstones, unused in the MVP) and its `schemaVersion`. The projection of every secondary index is all attributes, because the pull returns whole records.

Built-in template versions are not a table. See section 7.7.

### 7.3 Access patterns

| Pattern | Served by | Notes |
|---|---|---|
| AP-01, AP-02 projects and clients of an owner | Query of the owner's partition in `Project` or `Client` | Counting uses the counters, never the rows |
| AP-03, AP-04, AP-05, AP-06, AP-07 children of a project, song or workflow | Query of the owner's partition in the child table, filtered by the parent ID | Bounded by one owner. Used for the first pull and recovery only, because the interface reads locally. No index is added unless usage shows it is needed, and then by ADR |
| AP-08 events of a session, and the active session | `TimerEvent.bySession` through the reader. The active session is the `timerLock` item | The reader clamps the window to the tier (EP-ANA) |
| AP-09 events of an owner in a date window | `TimerEvent.byEventTime` through the reader, paginated | The window start is never earlier than now minus `history.retentionDays` for the tier |
| AP-10 changes since a cursor | `byOwnerUpdated` of each model. For `TimerEvent` through the reader | See section 7.4 |
| AP-11 operation lookup | Get of `OperationMarker` by owner and operation ID | Gateway only |
| AP-12 open conflicts of an owner | **Not served by the server in the MVP** | Conflicts are local (ADR-0043, ADR-0045). `US-CNF-009` needs only the local status |
| AP-13 reference data | Templates: bundled. Knowledge and rulesets: Query of the reader by key, newest version first | See section 7.7 |
| AP-14 entitlement and counters | Query of the owner's partition in `UserControl` | One read returns all items |
| AP-15 all records of an owner, for export and deletion | Query of the owner's partition in each table, paginated | No scan. Deletion removes in batches |

### 7.4 Pull cursor

- The cursor of an entity type is the last `updatedKey` received. A page is a Query on `byOwnerUpdated` with a key greater than the cursor, `pull.pageSize` items at most.
- The gateway takes `receivedAt` before the transaction commits, so a record can commit slightly after a later one. The client therefore asks from the cursor minus `pull.overlapMs` and ignores a record whose ID and `serverVersion` it already has. The overlap must exceed the gateway timeout.
- A timer event pull applies the tier window to `deviceTimestamp` as a filter, so a Free engineer on a new device does not receive history outside the window.

### 7.5 Transactions per operation

One DynamoDB transaction per operation (limit 100 items). The largest operation here uses four items. The marker is a conditional put on `(ownerId, operationId)`, and a failed condition becomes `DUPLICATE_OPERATION`.

| Operation | Items in the transaction | Conditions | Typed errors |
|---|---|---|---|
| Create client | Put client. Update `counter#clients`. Put marker | ID is new. Counter below the limit | `DUPLICATE_OPERATION`, `ENTITLEMENT_EXCEEDED` |
| Create project (active) | Put project. Update `counter#activeProjects`. Put marker | ID is new. Counter below the limit | same |
| Create song, create workflow | Put the record. Put marker | ID is new. The parent exists and belongs to the owner | `DUPLICATE_OPERATION`, `NOT_FOUND`, `CAPABILITY_NOT_ALLOWED` |
| Edit client, song, profile, note | Update the record. Put marker | `serverVersion` equals the base version | `STALE_VERSION` |
| Edit project | Update the record. Put marker. Update `counter#activeProjects` when the status changes between active and archived | Version. When becoming active, the counter is below the limit | `STALE_VERSION`, `ENTITLEMENT_EXCEEDED` |
| Edit workflow | Update the record. Put marker | Version. Structure valid for the tier (library) | `STALE_VERSION`, `CAPABILITY_NOT_ALLOWED`, `VALIDATION_FAILED` |
| Change task state | Put or update the task state. Put marker | Version, or the record does not exist yet and the base version is 0 | `STALE_VERSION` |
| `timer.start` | Put event. Put `timerLock` | Event ID is new. No lock exists | `DUPLICATE_OPERATION`, `ACTIVE_TIMER_EXISTS` |
| `timer.pause`, `timer.resume`, `timer.adopt` | Put event | Event ID is new | `DUPLICATE_OPERATION` |
| `timer.stop`, `timer.recover` that ends the session | Put event. Delete `timerLock` | Event ID is new. The lock belongs to this session | `DUPLICATE_OPERATION` |
| `timer.adjust` | Put event. Check the target event | Adjustment ID is new. The target event exists with this session ID | `DUPLICATE_OPERATION`, `NOT_FOUND` |
| Tier change (development and staging) | Put `entitlement` | none | `FORBIDDEN` |

Notes:

- Timer events and adjustments need no marker because their own ID is the idempotency key and never expires (offline-and-sync.md, section 6). Adjustments are never refused for entitlement or staleness (BR-TMR-016).
- The lock is released only by a `stop` event or a `recover` that ends the session, including one made from another device after the first device was lost. This is the path of [timer-reliability.md](timer-reliability.md).
- A task state record exists only after its first change, and an absent record means `not started` with no flag. Creating a workflow therefore writes one record, not one per task, and stays inside the transaction limit.
- Starting a timer on a task that is `not started` also moves it to `in progress` (BR-TSK-007). The gateway may apply that change inside the `timer.start` transaction. The client side stays two records, see section 6.5.

### 7.6 Counting, history retention and deletion

- **Counted quantities.** The active project counter counts projects whose status is `active`. Archiving decrements it. Making an archived project active again increments it and is refused over the limit, because it adds an active project. The client counter counts clients that exist. Deleted records do not count. Counters are updated for every tier, so a downgrade finds the right number, and the limit is read from configuration (BR-ENT-002). A counter above the limit after a downgrade blocks creation only, and edits and reads continue (BR-ENT-003).
- **Counter repair.** A counter is derived data. A maintenance function recounts one owner's partition and corrects the counter. It runs per owner and never scans a table.
- **History retention is hiding, not purging.** Nothing is deleted by retention. The reader limits what a tier can see to `history.retentionDays` (Free 90 days, provisional), on the event time. Moving to Pro shows the older history again. Export is never gated (BR-DAT-001), so an export contains all records.
- **Tombstones** are reserved with `deletedAt`. No flow deletes records in the MVP. Account deletion removes every record of the owner by AP-15 and is a future flow (US-DAT-002).

### 7.7 Reference data

| Data | Where it lives | Why |
|---|---|---|
| Built-in template versions | Versioned data files in the `workflow-engine` library, shipped with the app and the gateway. A published version is never edited, and a test compares each file to its recorded hash | Available to every tier (BR-TPL-005), needed only to create or validate a workflow, and immutable. A workflow holds a complete copy of its structure, so an old workflow needs no template at read time |
| Knowledge content | `KnowledgeContent`, read through the reader. The reader returns only the core library to Free (EP-KNW, BR-KNW-006). The client caches content for tasks in active workflows (BR-KNW-007) | Free must not receive the full library, so it cannot ship with the app |
| Rulesets | `Ruleset`, read through the reader. Only entitled tiers receive the full ruleset (EP-EST) | Same reason |
| Entitlement configuration (tier limits and capabilities) | A configuration file deployed with the backend, read through the `EntitlementConfigSource` port | Configuration data (BR-ENT-002). Limits are provisional and change by deployment |

### 7.8 Estimate detail for Free (EP-EST, R-17)

A Free client never receives the ruleset, so it cannot compute per-step estimates. The gateway computes the total estimate with the `estimation-engine` library when it creates a workflow and when an operation changes the total, and stores the total and its ruleset version on the workflow as server-written fields. Pro and Studio clients receive the full ruleset and compute locally, with explanations, including offline. The cost: a Free engineer's total updates only when connected, and the total shown offline can be stale. No story requires estimates offline (BR-EST-006, US-EST-004).

### 7.9 Size limits and configuration

| Key | Default | Reason |
|---|---|---|
| `limits.noteMaxChars` | 20,000 | At most about 80 KB in UTF-8 |
| `limits.workflowMaxTasks` | 300 | Keeps the workflow document small |
| `limits.workflowMaxWorkflowPhases` | 40 | Same |
| `limits.customTaskTitleMaxChars` | 200 | Same |
| `limits.workflowDocumentMaxBytes` | 150,000 | Under the 400 KB item limit with room for growth |
| `pull.pageSize` | 200 | One page is well under the response size limit |
| `pull.overlapMs` | 60,000 | Longer than the gateway timeout |
| `marker.ttlDays` | 90 | Approved retention policy |
| `history.retentionDays` | Free 90, others unlimited | BR-ENT-010, provisional |

All values are configuration data and are provisional until production tests and real use confirm them.

### 7.10 Authorization per model

Every model has an explicit rule (ENG-BE-001). Owner read rules use `ownerId`. Write access is granted to the gateway function only. `OperationMarker`, `TimerEvent`, `KnowledgeContent` and `Ruleset` have no client rule, and the reader and gateway functions have resource access. The way Amplify stores the owner value for a custom owner field is confirmed when the schema is written, and a test proves that another owner's records are refused (US-TIER-005, US-DAT-004).

### 7.11 Refused operations (R-77)

A refused operation is not stored on the server in the MVP. The losing version stays on the detecting device until the engineer resolves the conflict. No story needs a second device to see it, and a stored copy would need a new table, expiry and a recovery flow that no story describes. If real use shows lost conflicts, the decision is reopened by ADR.

### 7.12 Open items from this section

- The project statuses and the meaning of "active project" are not defined in the glossary or the business rules. This section assumes `active` and `archived`, with an end date required for `archived` (ADR-0043). The owner decides the wording.
- Whether the Amplify schema syntax supports every key here (composite identifiers, custom owner field, secondary index with a computed sort key) is checked when the schema is first written. A gap is a new ADR.
- The reader's and gateway's latency and cold starts are unmeasured (R-78).
- Counter repair needs a test against concurrent creations.

## 8. Open items for later roadmap phases

| Item | Milestone |
|---|---|
| Latency and cold starts of the gateway and the reader (R-78) | First backend implementation roadmap phase |
| Windows sleep check (R-73) | Roadmap phase 15, or earlier if the owner runs it |
| Wording of "active project" and the project statuses (section 7.12) | Owner decision, then product documents |

## 9. Traceability

Business rules: BR-ENT-003, BR-ENT-010, BR-EST-006, BR-KNW-006, BR-SYN-001, BR-SYN-002, BR-SYN-006, BR-TMR-009, BR-DAT-004, BR-PRJ-001 to BR-PRJ-010, BR-TPL-001 to BR-TPL-003, BR-TSK-001 to BR-TSK-007, BR-ENT-001 to BR-ENT-012, BR-TMR-004. Engineering rules: ENG-BE-001, ENG-BE-020, ENG-BE-023. Roadmap phase 06 plan: `.kiro/specs/phase-06-data-modeling/`.
