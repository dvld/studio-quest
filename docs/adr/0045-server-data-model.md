# ADR-0045: Key every user-owned table by owner, read tier-limited data through a reader function, hide old history instead of purging it, and keep refused operations off the server

- Status: Accepted
- Date: 2026-12-27
- Deciders: Project owner
- Source: Roadmap phase 06, milestone M3 ([data-model.md](../architecture/data-model.md), section 7)

## Context

[ADR-0042](0042-lambda-write-gateway.md) fixed how writes reach DynamoDB, and [ADR-0024](0024-ownership-model.md) fixed owner-prefixed partitioning. The exact keys, indexes, counters, retention behavior, the home of reference data and the way estimate detail is withheld from Free were left to this roadmap phase (`mvp.md` open items 10 and 12, R-17, R-77). DynamoDB keys cannot be changed in place (ENG-BE-009).

## Decision

1. **Every user-owned table has the partition key `ownerId`.** The sort key is the record ID (the entity ID, the event ID, the operation ID or an item key). Each mutable table has one index, `byOwnerUpdated`, whose sort key is `receivedAt#id`, and it serves the delta pull for every entity type. `TimerEvent` also has `bySession` and `byEventTime`. Parent lookups (songs of a project, task states of a workflow) are a query of the owner's partition with a filter, and get no index unless usage shows a need.
2. **The pull reads from the cursor minus an overlap** (60 seconds, longer than the gateway timeout) and ignores records it already has by ID and version, so a record that commits late is not missed.
3. **A reader function serves timer event history, knowledge content and rulesets.** It calls the `entitlements` library and clamps the window and content to the tier. These models have no client read rule. This narrows decision 1 of ADR-0042 ("models are readable by their owner only") for those three models.
4. **Per-user singletons live in one `UserControl` table**: the entitlement, the active project and client counters and the active timer lock. One query returns them all.
5. **Counters** count active projects and existing clients for every tier. Archiving decrements. Reactivating an archived project is a creation and is refused over the limit. Counters are repaired by a per-owner recount, never a table scan.
6. **Task state records are created on first change.** An absent record means `not started` with no flag. A workflow creation then writes one record, and every operation stays far below the 100-item transaction limit.
7. **History retention hides and does not purge.** The reader limits Free to `history.retentionDays` on event time. Nothing is deleted, upgrading restores the view and export is never gated.
8. **Reference data:** built-in template versions are bundled data files (open to every tier, immutable, checked by a hash test). Knowledge and rulesets are tables behind the reader. Tier limits are a deployed configuration file.
9. **Estimates for Free are computed by the gateway.** It stores the total and its ruleset version on the workflow. A Free client never receives the ruleset. Entitled tiers receive the ruleset and compute locally, including offline.
10. **Refused operations are not stored on the server in the MVP, and AP-12 (open conflict metadata) is not served.** Conflicts stay local (ADR-0043).
11. **Size limits** (configuration data): note 20,000 characters, workflow 300 tasks, 40 workflow phases, 200-character custom task titles and 150,000 bytes for the workflow document.

## Consequences

- No query can cross owners, and export and deletion are queries of one partition per table.
- Each mutable write pays for its `byOwnerUpdated` entry, which about doubles write cost for those tables. Volumes per engineer are small.
- Parent lookups on the server read a whole owner partition and filter. This is bounded by one owner and used rarely.
- A Free engineer's estimate total updates only when connected, and can be stale offline.
- The reader function is a second function to build, deploy and measure (R-78).
- A device lost with unresolved conflicts loses the losing versions (R-77, accepted).
- The Amplify schema syntax for the keys here is checked when the schema is written. A gap is a new ADR.

## Alternatives considered

- **A single table with an entity-type sort key:** fewer tables, but Amplify Data creates one table per model, so this needs custom infrastructure.
- **Partition by entity ID with an owner index:** a record could be probed across owners, and every read needs an index.
- **Indexes for every parent lookup:** each doubles write cost for lookups the interface never makes online.
- **Purging history older than the window:** loses data on a downgrade and contradicts the over-limit rule that data stays readable (BR-ENT-003).
- **Shipping the full ruleset to every client:** a Free client could compute per-step estimates, so the withholding would be only in the interface.
- **A server-side copy of refused operations:** needs a table, expiry and a recovery flow that no story describes.
- **A counter incremented for unlimited tiers only when needed:** a downgrade would find a wrong count.

## Related

BR-ENT-001 to BR-ENT-006, BR-ENT-010, BR-DAT-004, BR-EST-006, BR-KNW-006, BR-TPL-001, BR-TSK-007, BR-TMR-016, US-TIER-002, US-TIER-003, US-TIER-007, US-EST-004, US-KNW-005, ADR-0023, ADR-0024, ADR-0042, ADR-0043, ADR-0044, ENG-BE-009, ENG-BE-020, ENG-BE-023, [backend-and-aws.md](../architecture/backend-and-aws.md).

## Review trigger

A measured latency problem in the gateway or reader (R-78), a schema syntax gap, a query that needs an index, real conflict losses (R-77), or a story that needs server-side conflict metadata.
