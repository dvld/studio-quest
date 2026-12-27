# Data Model

Status: roadmap phase 06, milestone M1 (entities and queries). **Draft for approval.** Keys, indexes, counters and transaction shapes are not decided here. They come in milestones M2 to M4 of [the Phase 06 plan](../../.kiro/specs/phase-06-data-modeling/tasks.md). Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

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

## 6. Open items for later milestones

| Item | Milestone |
|---|---|
| Keys and indexes for every query above | M3 |
| Local record shapes, device sequence, pending operations cap | M2 |
| Archived and deleted items and counters, history retention (hidden or purged) | M3 |
| Reference data in tables or as versioned files | M3 |
| Refused operations stored on the server (R-77) | M3 |
| Mergeable field sets and coupled groups for client, song and profile | M4 |
| Size limits for notes and workflow documents | M3 |

## 7. Traceability

Business rules: BR-DAT-004, BR-PRJ-001 to BR-PRJ-010, BR-TPL-001 to BR-TPL-003, BR-TSK-001 to BR-TSK-007, BR-ENT-001 to BR-ENT-012, BR-TMR-004. Engineering rules: ENG-BE-001, ENG-BE-020, ENG-BE-023. Roadmap phase 06 plan: `.kiro/specs/phase-06-data-modeling/`.
