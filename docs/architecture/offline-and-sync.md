# Offline-First Architecture and Synchronization

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Timer behavior is in [timer-reliability.md](timer-reliability.md), security in [security-and-authentication.md](security-and-authentication.md), and the validation plans in [spikes](spikes/README.md).

Items marked **Proposed** are design details that need validation or your approval. Items marked **Unverified** depend on facts that have not been tested. Nothing here is implemented.

## 1. Decisions this design rests on

| Decision | Source |
|---|---|
| IndexedDB through `idb`, a custom outbox, no Amplify DataStore | [ADR-0003](../adr/0003-offline-first-idb-outbox.md) |
| Adapters in `apps/web` core adapters, free of Angular imports; revisit after Spike 1 | [ADR-0017](../adr/0017-indexeddb-adapter-placement.md) |
| Schemas as the single source of truth at boundaries (package chosen in roadmap phase 04) | [ADR-0018](../adr/0018-boundary-validation-with-schemas.md) |
| Command-style operations, per-entity versions, explicit conflict resolution, BroadcastChannel and IndexedDB coordination | [ADR-0022](../adr/0022-sync-protocol-and-conflict-resolution.md) |
| AppSync GraphQL mutations, derived analytics, roll-ups deferred | [ADR-0023](../adr/0023-appsync-mutations-and-derived-analytics.md) |
| Append-only timer events with two clocks and a heartbeat | [ADR-0010](../adr/0010-append-only-timer-events.md) |
| Local data handling and no application-level encryption in the MVP | [ADR-0020](../adr/0020-local-data-handling.md), [ADR-0021](../adr/0021-local-data-encryption.md) |

## 2. IndexedDB persistence architecture

### 2.1 Databases and namespaces

- **Registry database** (`sq-registry`): a small database listing the account namespaces on this browser profile. Each entry holds the account's opaque ID (the Cognito subject), the last active time, the pending operation count and the schema version. A masked display label for the account chooser is **Proposed**. It holds no credentials, tokens or note content.
- **Account database** (`sq-<accountId>`): one IndexedDB database per account. This is the account namespace. Deleting the database removes everything for that account. One account's code path can only open its own database, and opening requires the matching authenticated session (ADR-0020).

### 2.2 Object stores in an account database

| Store | Content | Written by |
|---|---|---|
| `meta` | Schema version, device ID, sync cursors per entity type, last successful sync time | `sync` |
| (outbox) | Since Spike 1, not a store of its own: each entity record holds its pending operations with state and attempt data, and the outbox is read through an index over records with pending operations (ADR-0040) | `sync` |
| `conflicts` | Conflict records holding both versions | `sync` |
| `coordination` | Leases (sync leader, timer owner) with epoch tokens | `sync`, `time-tracking` |
| `timer_events` | Append-only timer events, including recovery decisions | `time-tracking` |
| `timer_session` | Projection of the current session (one active session) | `time-tracking` |
| `heartbeat` | The single "last known alive" record for the running timer | `time-tracking` |
| `profiles` | The engineer profile (added in roadmap phase 06) | `identity` |
| `projects`, `clients`, `songs`, `notes` | Project hierarchy records and notes | `projects` |
| `workflows` | Workflow configuration documents | `workflow-engine` |
| `task_states` | One record per task: state, checklist, review flag, revision count | `workflow-engine` |
| `templates` | Cached built-in and custom template versions (read only) | `workflow-engine` |
| `knowledge` | Cached content for tasks in active workflows (read only) | `knowledge` |
| `entitlements` | The last entitlement snapshot, used for display only | `entitlements` |
| `settings` | Local settings | app |

Entity records have the shape `{ id, ownerId, serverVersion, data, localRev, pending }`. `serverVersion` is the last version confirmed by the server, and it is the base version for the next operation. `pending` holds the entity's operations awaiting delivery, in order, and an indexed sequence field on the record orders the outbox across entities (ADR-0040). The record shapes, the sequence number, the merging of repeated edits and the caps on pending operations are proposed in [ADR-0044](../adr/0044-local-data-model-decisions.md) and set out in [data-model.md](data-model.md), section 6.

### 2.3 Transaction rules

- **Entity change and its operation in one record.** A local change and its outbox operation are one record written by one request, so there is never a change without an operation or an operation without a change (BR-SYN-001, BR-SYN-002). Spike 1 showed that a transaction across two stores is not enough: Firefox sometimes commits part of it when the tab closes during it (ADR-0040, [findings](spikes/spike-1-findings.md)).
- **Timer projection rebuilt from events.** A timer event is a single record. The session projection is derived from the events and recomputed at startup and whenever a check finds a difference, instead of being trusted to stay in step.
- **Reads first, then every write in one synchronous step** for transactions that write several records, with data that tolerates a partial commit after a tab closes.
- **Encode before the transaction opens.** An asynchronous codec awaited inside a transaction ends it in Firefox and WebKit (Spike 1).
- **Lease checks inside the transaction.** A write that needs a lease reads the lease record in the same transaction and aborts if the epoch has changed (section 13).
- **Short transactions.** Transactions do not wait on network or user input. IndexedDB auto-commits transactions that wait on other asynchronous work, so no `await` of non-IndexedDB work occurs inside one.
- **Reads for display come from IndexedDB** and are published to the UI as signals by core services.

### 2.4 Durability, quota and eviction

- On first use, the app requests persistent storage (`navigator.storage.persist()`) and records the answer. Browsers may still evict storage. WebKit may remove script-writable storage for sites not used for several days unless the app is installed (**Unverified**: Spike 1 could not test eviction, which needs real devices over several days). In Spike 1 the request returned `false` in Chromium and WebKit, and Firefox asked the user. The reported quota was 10 GiB in Chromium and Firefox and 1,000 MiB in WebKit, and 10,000 pending operations used 3 to 7 MB.
- The app monitors `navigator.storage.estimate()`. Near quota it warns and stops accepting non-essential cached content before it ever blocks timer events or outbox writes. Writes that fail with a quota error are reported to the engineer and never dropped silently.
- Because eviction can lose unsynchronized work, the app synchronizes early and often, and warns when the oldest pending operation is old (threshold **Proposed**).
- Everything the engineer can lose by eviction is either synchronized, or visible as pending.

## 3. Entities, versions and conflict granularity

The version unit decides what a conflict is. A smaller unit means fewer conflicts but more complexity. The units below were validated in Spike 4 ([findings](spikes/spike-4-findings.md)) and are kept (ADR-0043).

| Entity | Version unit | Notes |
|---|---|---|
| Project note | One note | Whole-note conflict detection |
| Workflow configuration | One workflow instance | Structure, source template references, time budget overrides |
| Task state | One task | State, checklist, review flag with note, revision count. A separate entity so that independent work on different tasks never conflicts |
| Client, project, song, profile | One record | Flat records with field-level merge of non-overlapping changes (BR-CNF-006) |
| Timer event | One event (immutable) | Append-only, idempotent by event ID |
| Template version | One version (immutable) | Never modified |
| Conflict record | One record | Created by `sync` |

## 4. The outbox and operation types

### 4.1 Operation envelope

| Field | Purpose |
|---|---|
| `operationId` | Client-generated ID. It is the idempotency key (BR-SYN-003). |
| `accountId`, `deviceId` | Owner and origin |
| `entityType`, `entityId` | Target entity |
| `operationType` | The command (section 4.2) |
| `baseVersion` | The entity version the operation was made on (absent for appends) |
| `payload`, `payloadSchemaVersion` | The command data, validated by its schema (ADR-0018) |
| `sequence` | Local outbox sequence read inside the write (ADR-0044). Orders delivery across entities. It replaces the per-entity `clientSequence`, is never sent to the server and restarts when the outbox is empty |
| `createdOffline` | True when connectivity was missing at creation or any delivery attempt failed. Used for the discrepancy check (ADR-0044) |
| `createdAt` | UTC wall-clock timestamp |
| `state`, `attemptCount`, `nextAttemptAt`, `lastError` | Delivery state |
| `dependsOn` | Operation IDs that must be applied first (optional) |

### 4.2 Supported operation types (MVP)

| Operation | Entity | Works offline | Notes |
|---|---|---|---|
| `timer.start`, `timer.pause`, `timer.resume`, `timer.stop` | Timer event | Yes | Append-only (BR-SYN-007) |
| `timer.recover` | Timer event | Yes | Records a recovery decision (BR-REC-008) |
| `timer.adjust` | Timer event | Yes | A correction of recorded time as a separate immutable adjustment event with a replacement duration (BR-TMR-013). Never rejected for entitlement reasons |
| `task.complete`, `task.reopen`, `task.skip`, `task.unskip` | Task state | Yes | Reopen records a revision |
| `task.checklist.set` | Task state | Yes | |
| `task.flag.set`, `task.flag.clear` | Task state | Yes | |
| `note.create`, `note.edit` | Project note | Yes | |
| `workflow.reorder`, `workflow.budget.override` | Workflow configuration | Yes | Basic adjustments, all tiers |
| `workflow.structure.edit` (add or remove workflow phases and tasks, composition changes) | Workflow configuration | Yes, validated at sync | Pro and Studio. Rejected by the backend if beyond the tier (BR-WFC-005) |
| `conflict.resolve` | Conflict record and target entity | Yes | A normal versioned operation (BR-CNF-010) |

Online-only in the MVP (BR-SYN-010, approved PC-03): creating clients, projects and songs, and creating or composing a workflow from templates. The backend must validate limits, tier and templates when these entities are created. The interface states that connectivity is required. **No entity is created locally, nothing is queued for creation, and no success state is shown for an offline creation attempt.** Existing synchronized projects and workflows remain fully usable offline, including task completion, notes and time tracking. The limitation is not extended to any other creation operation without identifying the affected requirements and obtaining approval. Editing client, project and song fields is not listed in BR-SYN-007, so it is not offline-capable in the MVP (**Proposed**, to be confirmed with the data model). Online edits to flat records can still conflict when two devices edit from stale views.

## 5. Ordering

- Operations for one entity are delivered strictly in `sequence` order. A later operation is not sent until the earlier one is applied.
- When an earlier operation is applied and returns a new version, later operations on the same entity are rebased onto that version, because they were made on top of the earlier result.
- Operations on different entities are delivered in parallel (concurrency **Proposed**: 4), unless `dependsOn` links them.
- If an operation is `conflicted`, `rejected` or `failed`, later operations on the **same entity** wait, because they depend on it. Operations on other entities continue.
- Timer events are ordered by session and device sequence. Across devices, derived time uses the sort key (device timestamp, device ID, device sequence) and never the arrival order.

## 6. Idempotency

- Every operation carries an `operationId`. The backend records `(accountId, operationId)` with the result, in the same transaction as the write (EP-IDM). A repeated operation returns the stored result without applying again, which makes a lost response harmless (US-SYN-007).
- Timer events, including adjustment events, are also idempotent by their event ID or adjustment ID as a conditional put, which does not expire.
- **Idempotency retention policy (approved after Spike 2, 2026-12-15).** This satisfies the gate below.
  - **Retention:** operation markers expire after **90 days**, through DynamoDB time to live. Ninety days is well beyond a realistic offline period, and the refresh token (30 days) forces a sign-in before that anyway.
  - **Older than 60 days:** the client warns, and the operation is not sent automatically. The engineer chooses to send it or export it.
  - **Older than 90 days:** the marker may be gone, so a repeat could be refused as `STALE_VERSION` instead of `DUPLICATE_OPERATION`. Before sending such an operation, or when it is refused, the client reads the entity: if the entity's last operation ID is this operation's ID, the operation was applied. It is never applied blindly a second time.
  - **Timer events and adjustments** are idempotent by their event or adjustment ID, which never expires.
  - **Evidence:** in Spike 2, creations were idempotent by their client ID, updates by their version and marker, and timer events by their event ID. 2,000 replayed operations with lost responses and duplicate deliveries were each applied once. The marker expiry path itself was not exercised.
- **Gate:** a documented idempotency retention policy is required before the outbox is implemented. It states the retention period and its reasoning, how an operation older than the period is handled, how timer events (idempotent by event ID with no expiry) differ, and the Spike 2 evidence. Met by the policy above.

## 7. Retries, backoff and failure handling

### 7.1 Failure classification

| Outcome | Class | Action |
|---|---|---|
| Network error, timeout, offline | Retryable | Pause while offline (attempts are not counted), retry when online |
| Server error, throttling | Retryable | Backoff, count the attempt |
| Authentication expired | Authentication | Pause synchronization, keep operations queued, ask the engineer to sign in again |
| `DUPLICATE_OPERATION` | Success | Treat as applied using the stored result |
| `STALE_VERSION` | Conflict | Create a conflict record, state `conflicted` (BR-CNF-001) |
| `ACTIVE_TIMER_EXISTS` | Conflict | Create a timer conflict (BR-REC-010) |
| `ENTITLEMENT_EXCEEDED`, `CAPABILITY_NOT_ALLOWED` | Rejection | State `rejected`, with the reason shown. Timer events are never rejected for entitlement reasons (BR-ENT-006) |
| `VALIDATION_FAILED`, `FORBIDDEN`, `NOT_FOUND` | Rejection | State `rejected`, shown to the engineer and logged |

### 7.2 Backoff

Exponential backoff with full jitter: the delay is a random value between zero and `min(cap, base × 2^attempt)`. Starting values are **Proposed** and configurable: base 2 seconds, cap 5 minutes. After 10 consecutive failed attempts against a reachable server, or 24 hours without success, the operation moves to `failed` and is shown to the engineer. It is retried again on request and at application start. Starting values are validated in Spike 2.

### 7.3 Guarantees

- No operation is ever dropped silently (BR-SYN-004). `failed` and `rejected` operations keep their payload until the engineer acknowledges them, and an export of the payload is offered before any discard.
- A `rejected` operation does not change local data silently: the local change that produced it is shown as rejected with a reason, and the engineer chooses what to do (for example undo the local change).

## 8. Operation state machine

<!-- STATES:op-state: queued, sending, retry_wait, applied, conflicted, rejected, failed, closed -->

*Diagram: Outbox operation lifecycle*

```mermaid
stateDiagram-v2
  [*] --> queued
  queued --> sending
  sending --> applied
  sending --> retry_wait
  sending --> conflicted
  sending --> rejected
  retry_wait --> sending
  retry_wait --> failed
  failed --> queued
  failed --> closed
  conflicted --> closed
  rejected --> closed
  applied --> [*]
  closed --> [*]
```

<!-- TRANSITIONS:op-state -->
| From | Event | To |
|---|---|---|
| queued | delivery starts | sending |
| sending | server confirms or reports a duplicate | applied |
| sending | retryable failure | retry_wait |
| sending | stale version or active timer exists | conflicted |
| sending | permanent rejection | rejected |
| retry_wait | backoff elapsed and online | sending |
| retry_wait | retry limit reached | failed |
| failed | engineer retries | queued |
| failed | engineer discards after the export offer | closed |
| conflicted | conflict resolved | closed |
| rejected | engineer acknowledges | closed |
`applied` and `closed` are terminal states. Old records in these states are removed after a retention period, which is not a state change.

## 9. Synchronization status

The engineer sees one aggregate status plus counts, derived from the operation states and the conflict records. Connectivity is shown as a separate offline indicator and is not a status. The highest severity wins: `conflict`, then `failed`, then `syncing`, then `pending`, then `synced`.

<!-- STATES:sync-status: synced, pending, syncing, failed, conflict -->

*Diagram: Synchronization status*

```mermaid
stateDiagram-v2
  [*] --> synced
  synced --> pending
  pending --> syncing
  pending --> failed
  syncing --> synced
  syncing --> pending
  syncing --> failed
  syncing --> conflict
  failed --> pending
  failed --> synced
  failed --> conflict
  conflict --> synced
  conflict --> pending
  conflict --> failed
```

<!-- TRANSITIONS:sync-status -->
| From | Event | To |
|---|---|---|
| synced | local change enqueued | pending |
| pending | delivery starts | syncing |
| pending | an operation reaches the retry limit | failed |
| syncing | all operations applied | synced |
| syncing | remaining operations are waiting | pending |
| syncing | an operation is rejected or fails | failed |
| syncing | a conflict is detected | conflict |
| failed | engineer retries | pending |
| failed | failed operations closed and nothing else is left | synced |
| failed | a conflict is detected | conflict |
| conflict | all conflicts resolved and nothing is left | synced |
| conflict | all conflicts resolved and operations remain | pending |
| conflict | all conflicts resolved and failed operations remain | failed |

Pending time adjustments count as pending operations, and an unresolved adjustment conflict counts as a conflict.

Accessibility: every transition is announced through a polite live region, and each status has text and an icon in addition to color (ENG-A11Y-005, ENG-A11Y-008, US-SYN-009).

## 10. Pull: receiving changes

Delta reads use queries, not subscriptions (no real-time subscriptions in the MVP).

- The client keeps a cursor per entity type in `meta`, and asks the backend for records changed since the cursor, using the owner-keyed `byOwnerUpdated` index of each model ([data-model.md](data-model.md), section 7.4). The client asks from the cursor minus an overlap of 60 seconds and ignores records it already has by ID and version. Deleted records arrive as tombstones.
- Pull runs at application start, on reconnect, after a successful push, at an interval while the app is active and visible (**Proposed**: 60 seconds with backoff when nothing changes), and on request.
- A pulled record is applied to a local entity only if the entity is not `dirty`. For a dirty entity, the pulled version is held until the local operations are delivered, and the stale check on the server produces any conflict.
- Cost: every pull is a query. The interval and backoff are tuned in Spike 2 against measured cost.

## 11. Local schema versioning and migration

- The IndexedDB database version is the local schema version. Each version has an upgrade step. Steps are idempotent and run inside the single version-change transaction, so a failure aborts the upgrade and leaves the previous version readable.
- **Record shapes change lazily** (ADR-0044): the version change creates stores and indexes only, records carry a `schemaVersion`, and a background job rewrites old records in batches of 500, one record per write.
- **Migrations never drop outbox entries** (BR-SYN-006). Pending operations (held in entity records since ADR-0040) and the `conflicts` store are never deleted or cleared by a migration.
- Operation payloads carry `payloadSchemaVersion`. The app contains decoders for every payload version that may still be queued: the current version and the previous two (**Proposed**). Older queued payloads are upgraded during the migration.
- If an upgrade fails, the app keeps the old data, shows an error and offers an export of the raw outbox.
- Opening a newer database with an older app fails with a version error. The app then shows "update required" and triggers the service worker update. Another tab with an older version receives `versionchange` and closes its connection and asks to reload.
- A pre-migration export of pending operations is **Proposed** as a safety net.
- Tests: a migration with at least 100 pending operations keeps all of them, and an injected failure keeps the previous version readable (US-SYN-010, Spike 1).
- Spike 1 verified in Chromium, Firefox and WebKit: 250 pending operations kept, an injected failure and a tab closed during the upgrade both left the previous version intact, a tab that does not close its old connection blocks the upgrade until it closes, and old code gets `VersionError`. Rewriting 20,000 entries one at a time took 3.6 to 9.6 seconds, so migrations should run with little queued data and a batched rewrite is measured in the data modeling roadmap phase.

## 12. Conflict detection and resolution

### 12.1 Detection

Every operation on a mutable entity carries its base version. The backend applies it only if the current version equals the base version (EP-VER). Otherwise it returns `STALE_VERSION`, and `sync` creates a **conflict record** holding the base state, the local version and the server version. Both versions are preserved on the device and, once the engineer resolves it, the result is applied as a new operation. No path overwrites an entity without a matching base version (BR-CNF-001, BR-CNF-005).

### 12.2 Policy per entity type

| Entity | Overlap rule | Automatic merge | What is preserved | Resolution |
|---|---|---|---|---|
| Project note | Any concurrent edit of the same note | None | Both complete texts | Compare side by side, choose one, or edit a merged text (BR-CNF-002) |
| Workflow configuration | Any concurrent change to the same workflow, except a pair in an approved class | C2, C3 and C4 (approved, 12.3), each enabled once its tests pass | Both complete configurations | Compare differences, choose one, or build a merged configuration (BR-CNF-003) |
| Task state | Any concurrent change to the same task, except a flag change against a state or checklist change | C1 (approved, 12.3), enabled once its tests pass | Both states | Choose one, or combine (for example keep the completion and the flag) |
| Client, project, song, profile fields | The same field changed on both sides, or a change to a field outside the record type's mergeable set | Only combinations in the record type's mergeable set that cannot violate relationships, ownership or invariants and have passing tests (BR-CNF-006). The sets start empty | Both values | Choose per field (BR-CNF-007) |
| Timer event | None. Events are append-only and idempotent | Not applicable | All events | Not applicable (BR-CNF-008) |
| Active timer | Two running sessions for one user | None | Both sessions' events | The engineer resolves (BR-REC-010) |
| Time adjustment | Two or more adjustments with the same target and prior version | None. Latest-write-wins is never used | All adjustments and the original events | The engineer chooses a proposal or enters a new duration, and the entry is held at its last server-confirmed duration meanwhile (BR-TMR-016) |
| Template version | None. Immutable | Not applicable | Not applicable | Not applicable |

Notes on the policy:
- **Notes** are treated as whole-note conflicts. A suggested text merge is a possible later assist and is not part of the MVP, because an automatic merge could combine text incorrectly.
- **Workflow configuration and task state are different entities.** Completing task A on one device and task B on another never conflicts. This is a result of the entity granularity, not an automatic merge.
- **Automatic merge scope (approved PC-02).** Automatic merging applies only to flat records (client, project, song, profile), and only to combinations of independent fields in the record type's **mergeable field set** that cannot violate relationships, ownership or business invariants and have passing tests (BR-CNF-006). The sets are defined in the data modeling roadmap phase and **start empty**, so until a combination has a passing test, a concurrent change to a flat record is a conflict. Notes, workflow configuration and task state are never merged automatically (BR-CNF-002, BR-CNF-003). Timer events stay append-only and idempotent. Templates stay immutable and versioned.

### 12.3 Safe-merge classes (approved after Spike 4, enabled behind tests)

Automatic workflow merges are permitted only when demonstrably safe. A class becomes enabled only after (1) a written argument that the operations commute, (2) validation against an oracle in Spike 4, (3) automated tests that cover the class, and (4) your explicit approval. Spike 4 supplied (1) and (2), and you approved the four classes below on 2026-12-25 (ADR-0043, PC-05). Each class is **enabled only once its production tests exist and pass**. Until then its changes are conflicts. General element-level automatic merging is not approved.

Evidence: in 7,984 generated pairs in the four classes, the operations commuted, kept both edits and broke no invariant. In 300 random two-device sequences with all four enabled, the oracle found no lost edit. On the same everyday-pace sequences, enabling them cut conflict records by 30% overall and by 63% for workflow configuration ([findings](spikes/spike-4-findings.md)).

| Class | Description | Why it may be safe | Status |
|---|---|---|---|
| C1 | Review flag or flag note change versus a state or checklist change on the same task | Disjoint fields of one task (BR-TSK-005: the flag is independent of the state) | Approved, enabled once its tests pass |
| C2 | Time budget overrides on different tasks of one workflow | Disjoint targets, no ordering effect | Approved, enabled once its tests pass |
| C3 | Reordering inside different workflow phases of one workflow | Disjoint lists | Approved, enabled once its tests pass |
| C4 | A time budget override against a reorder in one workflow (added in Spike 4) | Different targets: a budget and an order | Approved, enabled once its tests pass |

Not classes: adding or removing workflow phases or tasks, reordering within the same workflow phase, overriding the same task's budget twice, composition changes, anything that changes which tasks exist, and a state or checklist change against another state or checklist change (a checklist change against a completion broke a rule in all 48 pairs tested, because completion depends on the checklist, BR-TSK-001).

**Flat records** merge across coupled groups only (ADR-0043). A project's groups are name, tempo, and status with end date: merging by field instead of by group broke the rule that an archived project has an end date. The groups for client, song and profile records are below.

#### Flat record groups (roadmap phase 06, M4)

Rule for building a group. Two fields are in the same group when a documented rule or an estimate input ties them together, so that merging one without the other could break the rule. Every other field is its own group. Merging is allowed only across different groups of one record, and two changes to the same group, or to the same field, are a conflict resolved per group (ADR-0043). A group is enabled for automatic merging only once the tests below pass for it, as for C1 to C4.

The product documents name few fields for these records. The table lists the fields they name and the fields Spike 4 modelled. A field added later declares its group in the same pull request, and a test fails if a field of a flat record has no declared group. The groups are declared by the owning module through its `ConflictPolicy` (domain-modules.md), as code with tests, and not as configuration.

| Record | Group | Fields | Why | Status |
|---|---|---|---|---|
| Project | name | name | Independent | Tested in Spike 4 |
| Project | tempo | tempo | Independent | Tested in Spike 4 |
| Project | status and end date | status, end date | An archived project has an end date. Merging by field broke it in 145 of 395 pairs (Spike 4) | Tested in Spike 4 |
| Project | labels | project type, collection | Supported shapes tie them (BR-PRJ-003, BR-PRJ-007) | Production test needed |
| Project | client | client link | Independent. A project type label does not require a client (BR-PRJ-002) | Production test needed |
| Client | name | name | The only field the product documents name. With one group there is no automatic merge, and two edits of the name conflict | Production test needed |
| Song | title | title | Independent | Production test needed |
| Profile | engineer level | engineer level | Independent. One of `beginner`, `intermediate`, `pro` (BR-PRF-001). A level change affects estimates and knowledge depth from then on (BR-PRF-002) and never alters recorded data | Production test needed |

Invariants each record type keeps after any merge: a project that is `archived` has an end date. An engineer level is one of the three values. A song belongs to exactly one project, and no field of a flat record moves it. Test cases, each citing BR-CNF-006:

1. **Different groups, both applied.** For every pair of groups of one record type, changes on two devices merge, keep both changes and keep every invariant, in both arrival orders.
2. **Same group, conflict.** Two changes to one group are a conflict with both versions kept.
3. **Same field, conflict.** The same field changed on both sides is a conflict.
4. **A field with no group.** A flat record field not declared in any group fails a test at build time.
5. **Property run.** Random pairs of edits over each record type, compared with an oracle as in Spike 4, with no invariant break and the same result in both orders.

### 12.4 Resolution flow

*Diagram: Conflict detection and resolution*

```mermaid
flowchart TD
  A["Operation sent with base version"] --> B{"Base version equals server version?"}
  B -- yes --> C["Applied, new version returned"]
  B -- no --> D["STALE_VERSION returned"]
  D --> E["Conflict record created: base, local, server"]
  E --> F["Status becomes conflict, work continues"]
  F --> G["Engineer compares"]
  G --> H{"Choose or merge"}
  H --> I["conflict.resolve operation built on current server version"]
  I --> B
```

- A resolution is a `conflict.resolve` operation based on the **current** server version, fetched at resolution time. If the entity changed again, the resolution is stale and creates a new conflict record linked to the earlier one. The earlier record stays, so both original versions are never lost (BR-CNF-010).
- Unresolved conflicts do not block unrelated work. The status stays `conflict` until they are resolved (BR-CNF-009).
- Conflict records are kept until the engineer resolves them. Resolving keeps the losing version recoverable from the record for a retention period (**Proposed**, to be decided with the data model).
- **Verified in Spike 4** ([findings](spikes/spike-4-findings.md), ADR-0043):
  - A record holds the base, both sides' operations and states, the server version and a link to an earlier record. It survived restarts and later synchronizations, and is never deleted.
  - Edits made while a record is open are added to its local side. The engineer resolves per coupled group: one choice per group, a side that changed alone is preselected, and a group changed on both sides needs a choice.
  - A resolution that is stale creates a linked record. In the busy test workload 14% of records were such stale resolutions and the longest chain was 3.
  - An operation refused for entitlement reasons is decided before the version check. It never becomes a conflict, stays on the device and the rest of its queue continues.
  - The record lives on the device that detected the conflict. The server holds the applied history only, so the refused version is lost if that device is lost first (R-77).

### 12.5 Two running timers

If a device starts a timer offline while another device holds a running session, the backend rejects the `start` with `ACTIVE_TIMER_EXISTS`. The rejected device's events are not deleted. They stay in the outbox as `conflicted` and are preserved in a conflict record. The engineer chooses how to settle the overlap, and the resolution is recorded as new events (details in [timer-reliability.md](timer-reliability.md)). **Verified in Spike 4** in 300 generated scenarios: the held events are appended to the history with a stop if the session was still running, then an overlap with another session is settled by a replacement interval or an explicit confirmation. No event was deleted, overlapping time was counted once without a confirmation, and the result was the same whichever device synchronized first (ADR-0043).

### 12.6 Concurrent time adjustments (approved, PC-04)

Two or more adjustments to the same time entry that are based on the same prior version are both preserved as append-only events. The server stores them all and never rejects them as stale. The entry's effective duration is held at its last server-confirmed value until the engineer resolves the conflict with a resolving adjustment. Latest-write-wins is never used (BR-TMR-016, BR-CNF-008). The synchronization status shows `conflict` while it is unresolved. The full design is in [timer-reliability.md](timer-reliability.md), section 13.

Spike 4 settled how an overlap that appears only after synchronization is held (ADR-0043). Every adjustment involved is held at its last confirmed duration, derived from the whole set the server has received, until the engineer confirms or corrects the overlap. Holding only the later arrival gave a different result depending on which device synchronized first, and left unconfirmed overlaps. An adjustment the server reported as confirmed can later show as held.

## 13. Multi-tab and multi-device coordination

Several tabs of one account can be open. The design must ensure one sync leader and one timer owner without depending only on the Web Locks API, which is optional (ADR-0022).

*Diagram: Lease acquisition and takeover*

```mermaid
sequenceDiagram
  participant T1 as Tab 1
  participant DB as IndexedDB coordination store
  participant BC as BroadcastChannel
  participant T2 as Tab 2
  T1->>DB: transaction: no lease or expired, write lease epoch 1
  T1->>BC: leader-claim epoch 1
  T2->>DB: transaction: lease active, do not take
  loop every heartbeat interval
    T1->>DB: renew lease, same epoch
    T1->>BC: leader-heartbeat
  end
  Note over T1: Tab 1 closes or freezes
  T2->>BC: ping the leader and wait briefly
  T2->>DB: transaction: lease expired, write lease epoch 2
  T2->>BC: leader-claim epoch 2
```

- **Leases** are records `{ role, holder, epoch, expiresAt }` in the `coordination` store for two roles: sync leader and timer owner.
- **Fencing by epoch.** Every write by a leader checks, in the same transaction, that the lease epoch is still its own. A tab that lost its lease cannot write, even if it is slow to notice. This makes at most one effective writer per role regardless of timing.
- **Liveness.** A renewing holder keeps the lease alive. Before taking over an expired lease, a tab pings the holder over BroadcastChannel and waits briefly, because wall-clock expiry can be wrong after a clock change. The Web Locks API releases a lock when its tab closes and can be used as an optimization where supported, never as the only mechanism. Spike 1 measured takeover after the holder closed: the lease length (about 1 second in the test) without Web Locks, and 5 to 13 ms (median) with it. Releasing the lease on `pagehide` did not shorten takeover, so the design does not rely on it. **Lease length:** at least 2 minutes, because a Chrome background tab runs its timers, and so renews its lease, only once a minute (Spike 3, ADR-0041).
- **Verified in Spike 1** without Web Locks in all three browsers: random sequences of 2 to 5 tabs with closes, simulated freezes and clock jumps from 3 seconds back to 5 seconds forward never produced two effective writers, and a tab whose lease was taken over could never commit ([findings](spikes/spike-1-findings.md)).
- **BroadcastChannel** carries notifications only (leader claims, heartbeats, "entity changed"). Authoritative data is always in IndexedDB.
- **Timer exclusivity** does not depend on the lease: starting a timer is an IndexedDB transaction that checks the session projection, so two tabs can never both start a session. The timer owner lease decides which tab writes heartbeats.
- Validation: Spike 1 (transactions and leases) and Spike 3 (timer ownership and takeover).

## 14. Time-tracking events

Timer events are append-only and idempotent by event ID (BR-TMR-002, BR-CNF-008). They are never edited, never deleted, and never need a version check, so they merge across devices and across retries without conflict. The only timer conflict is two running sessions (section 12.5). Time entries and elapsed time are always derived from events. See [timer-reliability.md](timer-reliability.md).

## 15. Invariants: no silent overwrites

| Data | Possible overwrite path | Control |
|---|---|---|
| Project note | Stale local edit pushed over a newer server note | Version check (EP-VER) rejects it, and a conflict record keeps both |
| Project note | Pull replaces a locally edited note | Pull skips dirty entities |
| Workflow configuration | Two devices reorder or edit | Version check, conflict record, no automatic merge enabled |
| Workflow configuration | A rejected structural edit silently reverting local state | Rejected operations are shown with a reason and require acknowledgement |
| Workflow configuration | An edit modifying the source template | Templates are immutable, and EP-WFV rejects any write to a template version (BR-TPL-004) |
| Task state | Concurrent change of the same task | Version check, conflict record |
| Any entity | A resolution overwriting newer data | A resolution is a versioned operation on the current version |
| Any entity | Retry applying twice | Idempotency record (EP-IDM) |
| Any entity | A migration dropping pending changes | Migrations never drop the outbox |
| Timer events | Edit or delete | No such operation exists |

## 16. Analytics recalculation from source records

Analytics are **derived** from source records and never authoritative (ADR-0023).

- **Sources:** timer events and time entries (including adjustment events, so analytics use effective durations, BR-ANA-007), task state (including revisions and skips), and workflow configuration (including order changes).
- **Calculation:** the `analytics` library computes the three measures (time efficiency, workflow consistency, repeated task revisions) as pure functions of source records within a window. The same inputs always give the same results.
- **Where:** the browser calculates from its local, synchronized copy, so analytics work offline. History older than the local copy is fetched with paged, owner-keyed, window-bounded queries into a cache. The backend limits the queryable window by tier (EP-ANA). Neither path scans a table.
- **Recalculation:** results are cached in memory or locally, keyed by the measure definition version and a source watermark (the highest synchronized version). Any change to a source record, including data arriving after synchronization, invalidates the cache and the measures are recalculated. Late offline data therefore appears after it synchronizes (BR-ANA-006, US-ANA-008), and the screen says when some data is still pending.
- **Definitions are versioned.** A change to a measure definition recalculates from source and never edits stored results.
- **Query constraints (BR-ANA-004, ENG-BE-022).** Every analytics query is scoped to the authenticated owner, has a defined date window set by the measure and capped by the tier (EP-ANA), uses pagination with a bounded page size, and is served by a key or secondary index. No unbounded scan is allowed. The query shapes are fixed in the data modeling roadmap phase.
- **Analytics contract.** The `analytics` library exposes `calculateMeasures(query, source)`. The query names the owner, the measure and the window. The result is the measure values and observations. `source` is the `MeasureSource` port. The MVP implementation reads source records and folds them into the measures. A future roll-up implementation of the same port would return the same results, so introducing roll-ups changes an adapter and the backend and never the contract (US-ANA-007 criterion 4).
- **Roll-ups and DynamoDB Streams are deferred.** They are introduced only when measured performance or usage justifies them, recorded in an ADR. Any roll-up is a cache that can be rebuilt from source records by an owner-keyed, window-bounded query. It is never a second source of truth.
- **Conditions that would justify aggregation infrastructure** (thresholds are **Proposed** and are set in the data model). Any of: (a) calculating a typical year of data takes longer than 500 milliseconds on the reference device; (b) fetching the full Pro history for an active engineer takes more than an agreed number of pages or seconds; (c) analytics reads exceed an agreed share of the monthly read budget in a month; (d) the measured 95th percentile latency of analytics queries exceeds an agreed threshold; (e) a deferred capability needs cross-owner aggregation, for example team roll-ups for Studio. Meeting a condition starts an ADR. It does not introduce infrastructure automatically.
- **Rule status:** BR-ANA-004 and US-ANA-007 were revised to match this design (approved PC-01).

## 17. Interfaces of the `sync` library

All have in-memory implementations in the library for tests (ENG-ARC-007, US-SYN-012).

| Interface | Responsibility |
|---|---|
| `OutboxStore` | Durable operations, state updates, atomic enqueue with the entity change |
| `SyncTransport` | Send operations and receive results; delta reads |
| `ConnectivityMonitor` | Online and offline events and reachability checks |
| `ConflictPolicy` (registered per entity type) | Overlap detection, comparison model, merge construction, resolution payload |
| `Coordinator` | Leases, epochs and cross-tab notifications |
| `Clock`, `IdGenerator`, `Logger` | From `shared-kernel` |

## 18. Rule and acceptance-area traceability

| Rule | Design element |
|---|---|
| BR-SYN-001 | Local-first writes, section 2.3 |
| BR-SYN-002 | Outbox, sections 4 and 2.3 |
| BR-SYN-003 | Idempotency, section 6 |
| BR-SYN-004 | Retries and guarantees, section 7 |
| BR-SYN-005 | Sync status, section 9 |
| BR-SYN-006 | Schema versioning and migrations, section 11 |
| BR-SYN-007 | Operation catalog, section 4.2 |
| BR-SYN-008 | Ordering and automatic delivery, sections 5 and 10 |
| BR-SYN-009 | Interfaces and in-memory implementations, section 17 |
| BR-SYN-010 | Online-only creation, section 4.2 |
| BR-CNF-001 | Detection, section 12.1 |
| BR-CNF-002 | Notes policy, section 12.2 |
| BR-CNF-003 | Workflow policy, sections 12.2 and 12.3 |
| BR-CNF-004 | Resolution flow, section 12.4 |
| BR-CNF-005 | Invariants, section 15 |
| BR-CNF-006 | Flat record merge, section 12.2 |
| BR-CNF-007 | Overlapping flat fields, section 12.2 |
| BR-CNF-008 | Time events, section 14 |
| BR-CNF-009 | Unresolved conflicts, section 12.4 |
| BR-CNF-010 | Resolution as a versioned operation, section 12.4 |
| BR-ANA-004 | Derivation from source records with bounded queries, section 16 |
| BR-ANA-005 | Window limits, section 16 |
| BR-ANA-006 | Late offline data, section 16 |
| BR-ANA-007 | Effective durations in analytics, section 16 |

| MVP offline acceptance area | Where designed |
|---|---|
| 1 Timers offline | Sections 4.2, 14 |
| 2 Restart during an active session | Section 2.3 and [timer-reliability.md](timer-reliability.md) |
| 3 Task completion offline | Section 4.2 |
| 4 Notes offline | Sections 4.2, 12.2 |
| 5 Synchronization after reconnect | Sections 5, 9, 10 |
| 6 Retry and visible status | Sections 7, 8, 9 |
| 7 Duplicate prevention | Section 6 |
| 8 Conflict detection and resolution | Section 12 |

Related requirements: REQ-SYN, REQ-CNF, REQ-ANA. Related engineering rules: ENG-ARC-005 to ENG-ARC-008, ENG-NG-061, ENG-NG-062, ENG-TST-006, ENG-SEC-050 to ENG-SEC-054.
