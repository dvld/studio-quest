# Changes to Approved Rules

Status: Phase 03 (roadmap phase), with PC-05 added in roadmap phase 05. PC-01 to PC-05 were approved by the project owner and have all been **applied**. No proposal remains open. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

| ID | Rule(s) | Cause | Status |
|---|---|---|---|
| PC-01 | BR-ANA-004, US-ANA-007, ENG-BE-022 | D9: roll-up infrastructure deferred | Approved with refinements, applied |
| PC-02 | BR-CNF-003, BR-CNF-006, BR-CNF-007, US-CNF-005, US-CNF-006 | D7: explicit workflow and task-state resolution, safe automatic merging only | Approved with refinements, applied |
| PC-03 | BR-SYN-010, US-SYN-013 | Offline scope of song and workflow creation | Approved with refinements, applied |
| PC-04 | BR-TMR-013 to BR-TMR-016 (new), BR-ANA-007 (new), BR-CNF-008, BR-SYN-007, US-TMR-003, US-TMR-011 to US-TMR-014 (new), US-ANA-009 (new) | Time corrections must be possible without altering original events | Approved with decisions, applied |
| PC-05 | BR-CNF-003, US-CNF-005 | Spike 4 evidence for the safe-merge classes, and the owner's approval | Approved, applied |

No change adds, removes or renumbers an existing ID. PC-04 adds new IDs only.

## PC-01: Analytics are derived from source records (applied)

**Approved refinements:** no unbounded scans; queries scoped to the authenticated owner; defined date windows and pagination; analytics derive from authoritative source records; the architecture allows future roll-ups without changing the analytics domain contract; the conditions that would justify aggregation infrastructure are documented.

**BR-ANA-004, was:** "Analytics read pre-aggregated roll-ups. Analytics queries never scan raw time entries."

**BR-ANA-004, now:** "Analytics are derived from authoritative source records (timer events, task state and workflow configuration). Analytics queries are scoped to the authenticated owner, have a defined date window and use pagination, and never perform unbounded table scans. The analytics contract does not depend on how source records are read, so pre-aggregated roll-ups can be introduced later without changing it. Roll-ups are not part of the MVP and are introduced only when measured performance or usage justifies them, recorded in an ADR. Any roll-up is a cache that can be rebuilt from source records."
Test category changed from `integration` to `unit, integration` (a contract test with a substitute measure source). Enforcement points: EP-AUTH, EP-ANA.

**US-ANA-007, now** ("Analytics queries are bounded and scoped"), criteria:
1. Every query is scoped to the authenticated owner, has a defined date window and uses pagination, and no operation performs an unbounded table scan.
2. A new time entry that synchronizes is included in the next calculation.
3. A synthetic typical year of data is calculated within the threshold set in the data model on the reference device profile.
4. A substitute measure source (standing in for a future roll-up) returns identical results with an unchanged analytics contract.

**ENG-BE-022, now:** "Analytics are derived from authoritative source records. Queries are scoped to the authenticated owner, have a defined date window and use pagination, and never perform unbounded table scans. The analytics contract does not depend on how records are read, so roll-ups can be added later by ADR as rebuildable caches (BR-ANA-004)."

**Other artifacts changed:** `features.md` (FEAT-08, module table), `tiers.md` (EP-ANA description), `backend-standards.md` (EP-ANA row), `glossary.md` (Roll-up, Measure source), steering files `backend.md` and `product.md`, and the architecture documents (offline-and-sync.md section 16, domain-modules.md, backend-and-aws.md).

**Traceability impact:** no ID changes. BR-ANA-004 keeps owner `analytics`. US-ANA-007 keeps its requirement, owner and dependency, with test categories `unit, integration`. `traceability.md` was regenerated.

## PC-02: Conflicts and automatic merging (applied)

**Approved refinements:** automatic field-level merging is restricted to safe, independent changes to client, project, song and profile records; it never merges changes that could violate relationships, ownership or business invariants; time-tracking events stay append-only and idempotent; notes preserve both versions; workflow configuration and task-state conflicts need explicit resolution; templates stay immutable and versioned; automatic merging must be demonstrably safe and covered by tests before it is enabled; candidate classes C1 to C3 stay disabled until Spike 4 evidence and your explicit approval.

**BR-CNF-003, now:** "Concurrent changes to the same workflow configuration, or to the same task's state, are conflicts that require explicit resolution. A conflict preserves both versions. Concurrent changes are never merged automatically unless the class of change has been demonstrated safe, is covered by tests and has been explicitly approved. No class is approved for the MVP."

**BR-CNF-006, now:** "Non-overlapping changes to different fields of client, project, song and profile records merge automatically only when the changes are independent and cannot violate relationships, ownership or business invariants. This does not apply to notes, workflow configuration or task state. A combination of fields merges automatically only if it is in the record type's mergeable set and is covered by tests." Test category `unit, integration`.

**BR-CNF-007, now:** "Overlapping changes to the same field of a client, project, song or profile record, and concurrent changes to fields that are not in the record type's mergeable set, create a conflict record that preserves both values."

**Stories changed:** US-CNF-005 gains three criteria (different tasks never conflict; the same task conflicts and needs explicit resolution; no approved merge class means a conflict). US-CNF-006 is retitled "Independent changes merge automatically" and gains two criteria (a field outside the mergeable set, or an untested combination, is a conflict).

**Unchanged and already consistent:** BR-CNF-002 (notes preserve both versions), BR-CNF-008 and BR-TMR-002 (timer events append-only), BR-SYN-003 (idempotency), BR-TPL-001 and BR-TPL-002 (templates immutable and versioned).

**Design consequence:** each record type has a **mergeable field set** defined in the data modeling roadmap phase. It starts empty, and a combination is added only with a passing test. Until then, even different fields of the same record produce a conflict. This is the safe default.

**Other artifacts changed:** `features.md` (FEAT-11), `glossary.md` (Non-overlapping change, Overlapping change, Mergeable field set), the architecture documents (offline-and-sync.md section 12, ADR-0022 status, decision register, spike 4).

**Traceability impact:** no ID changes. BR-CNF-003, BR-CNF-006 and BR-CNF-007 keep owner `sync`. US-CNF-005 and US-CNF-006 keep their requirement, owner and dependencies. `traceability.md` was regenerated.

## PC-03: Song and workflow creation is online-only in the MVP (applied)

**Approved refinements:** the interface says connectivity is required; the user is never led to believe an offline creation succeeded; existing synchronized projects and workflows stay usable offline; offline task completion, notes and time tracking stay supported; the limitation is not extended to other creation operations without identifying the affected requirements and approval.

**BR-SYN-010, was:** "In the MVP, creating clients and projects requires connectivity."

**BR-SYN-010, now:** "In the MVP, creating clients, projects and songs, and creating or composing a workflow from templates, requires connectivity. The interface states that connectivity is required and never presents an offline creation attempt as having succeeded. Existing synchronized projects and workflows remain usable offline, including task completion, notes and time tracking. This limitation is not extended to other creation operations without identifying the affected requirements and obtaining approval."

**US-SYN-013, now** ("Creating projects, songs and workflows needs a connection in the MVP"), criteria: a message appears when creating a client, project, song or workflow offline; no item appears as created and no pending creation is shown; existing synchronized projects and workflows remain fully usable; controls that need a connection have an accessible description saying so.

**Other artifacts changed:** `features.md` (FEAT-09), `mvp.md` (postponement row), `offline-and-sync.md` (operation catalog), `frontend-architecture.md` (interface behavior).

**Operations not affected (still offline-capable):** timers, recovery decisions, task state changes, checklists, flags, notes, and edits to the configuration of an existing workflow.

**Traceability impact:** no ID changes. BR-SYN-010 keeps owner `sync` and test category `e2e`. US-SYN-013 now also cites BR-SYN-007. `traceability.md` was regenerated.

## PC-04: Time corrections through adjustment events (applied)

**Approved decisions:** (1) time corrections are in the MVP; (2) concurrent adjustments preserve both proposals and hold the affected entry's effective duration at its last confirmed value until the engineer resolves the conflict, with no latest-write-wins; (3) overlapping adjustments need explicit confirmation, with the overlap and its effect shown before the correction is accepted.

**Approved implementation requirements:** original timer events are immutable; corrections are separate immutable adjustment events; replacement effective durations are preferred over additive corrections; each adjustment identifies its target event, prior version, proposed duration, reason, actor, timestamp and idempotency identifier; successive corrections keep a complete audit history; concurrent corrections from the same prior version trigger conflict resolution; overlapping adjustments never silently create double-counting; offline adjustments are supported and pending and server-confirmed status are distinguishable; adjustments are never rejected because of subscription entitlement limits.

### Rules added

- **BR-TMR-013:** "An engineer can correct recorded time. A correction is a separate, immutable, append-only adjustment event that states a replacement effective duration for one time entry, not an additive change. Each adjustment identifies its target event, the prior version it builds on, the proposed duration, a reason, the actor, a timestamp and an idempotency identifier. Adjustments are idempotent, work offline and are never rejected because of subscription entitlement limits. Original timer events are never modified or deleted." (`time-tracking`, unit and integration, EP-IDM and EP-ENT)
- **BR-TMR-014:** "The effective duration of a time entry is the proposed duration of its latest resolved adjustment, or the duration derived from its original events when it has none. Every adjustment, with its prior version, reason, actor and timestamp, stays in a complete audit history together with the original values, and no adjustment is removed. Restoring an earlier value is a new adjustment. An adjustment that has not been synchronized is shown as pending and is distinguishable from one confirmed by the server." (`time-tracking`, unit, integration and e2e)
- **BR-TMR-015:** "An adjustment must not give an entry a negative duration or place its time in the future. An adjustment that would make the entry overlap another time entry of the same engineer, including an overlap that only becomes apparent after synchronization, requires explicit confirmation after the interface shows the overlap and its effect on totals. Overlap is never accepted silently, so time is not double-counted without the engineer's confirmation." (`time-tracking`, unit, integration and e2e)
- **BR-TMR-016:** "Adjustments to the same entry that are based on the same prior version are a conflict. Both proposals are preserved, the entry's effective duration is held at its last server-confirmed value, and the engineer resolves the conflict explicitly by choosing one proposal or entering a new duration. Latest-write-wins is never used." (`time-tracking`, unit, integration and e2e, EP-IDM)
- **BR-ANA-007:** "Analytics calculate time from effective durations, using original events and applicable adjustments. An entry in adjustment conflict counts at its held duration. Pending adjustments are included only where the screen says so, and confirmed overlaps are identified rather than hidden." (`analytics`, unit and integration)

### Rules and stories amended

- **BR-CNF-008, was:** "Timer events are append-only and merge without conflict. The only timer conflict is two running timers (BR-REC-010)." **Now:** "Timer events, including adjustment events, are append-only and idempotent and merge without conflict. The only timer conflicts are two running timers (BR-REC-010) and adjustments based on the same prior version (BR-TMR-016)."
- **BR-SYN-007** now includes "correcting recorded time" in the offline-capable operations.
- **US-TMR-003, criterion 3, was:** "Given I want to correct the entry, When I look for a way to edit or delete events, Then none exists in the MVP." **Now:** "Given an entry exists, When I look for a way to edit or delete its original events, Then none exists, and corrections are made with adjustments (US-TMR-011)."
- **BR-ENT-006 is not amended.** The entitlement exemption for adjustments is stated in BR-TMR-013 and tested in US-TMR-011.

### Stories added

| Story | Title | Priority | MVP | Explicit acceptance criteria for |
|---|---|---|---|---|
| US-TMR-011 | Correct recorded time | Must | Yes (step 7) | Replacement (not additive) duration, immutable originals, the required adjustment fields, a required reason, **pending adjustments while offline** (stored, labelled pending, synchronized once), acceptance on Free and after a downgrade |
| US-TMR-012 | See the history and status of a time entry | Should | Yes (step 7) | Complete audit history, successive corrections, **pending versus server-confirmed labels** and the change to confirmed, restoring an original as a new adjustment |
| US-TMR-013 | Validate corrections and confirm overlaps | Must | Yes (step 7) | Negative and future rejection, **overlap shown with its effect before acceptance**, no adjustment without confirmation, confirmation recorded, the offered non-overlapping duration, **overlap found only after synchronization held until confirmed**, backend checks |
| US-TMR-014 | Concurrent corrections are preserved and resolved | Must | Yes (step 10) | **Both adjustments preserved and the entry marked in conflict**, held at the last server-confirmed duration, both proposals shown, resolve by choosing or entering a new duration, identical in either synchronization order, no conflict for adjustments that build on each other, work continues while unresolved |
| US-ANA-009 | Analytics use effective durations | Should | Yes (step 11) | Effective duration in time efficiency, originals unchanged, later synchronization changes results, pending corrections labelled, conflicts counted at the held duration, confirmed overlaps identified |

### Traceability impact (verified by the documentation checker)

- New IDs only: BR-TMR-013 to BR-TMR-016, BR-ANA-007, US-TMR-011 to US-TMR-014, US-ANA-009. Existing IDs are preserved. REQ-TMR now has 14 stories and REQ-ANA 9. There are 123 business rules and 111 stories in total, of which 101 are in the MVP. Step 7 gained three stories, step 10 one and step 11 one.
- Every new rule has an owner and a test category and is cited by a story. Every new story cites rules and has Given / When / Then criteria. All new dependencies point to MVP stories (US-TMR-003, US-SYN-005, US-ANA-001), so the MVP set stays closed and acyclic.
- ADR-0027 amends ADR-0010. `traceability.md`, the MVP tables and the rule counts were regenerated.

### Details that remain Proposed

The occupied interval and the treatment of pauses used for overlap checks, allowing a zero duration, holding a later-synchronized correction that creates an overlap after synchronization, and the wording and layout of the correction flow. They are validated in Spikes 3 and 4 and in the design system roadmap phase.

## PC-05: Approved safe-merge classes (applied)

PC-02 kept the candidate classes C1 to C3 disabled "until Spike 4 evidence and your explicit approval". Spike 4 gave the evidence ([findings](spikes/spike-4-findings.md), [ADR-0043](../adr/0043-conflict-policy-after-spike-4.md)) and the owner approved on 2026-12-25 enabling C1, C2, C3 and a new class C4, each behind its tests.

**BR-CNF-003, was** (the last sentence): "No class is approved for the MVP."

**BR-CNF-003, now** (the last sentences): "The approved classes are C1 (a review flag change against a state or checklist change on one task), C2 (time budget overrides on different tasks of one workflow), C3 (reorders in different workflow phases of one workflow) and C4 (a time budget override against a reorder in one workflow). A class is enabled only once its tests pass, and no other class is approved for the MVP."

**US-CNF-005, changed:** criterion 5 now covers pairs outside the approved classes, and two criteria are added: 6 (C2, C3 and C4 changes both apply with no conflict) and 7 (C1 changes both apply with no conflict). Criteria 1 to 4 are unchanged.

**Unchanged:** BR-CNF-006 and BR-CNF-007 (flat records), BR-CNF-002 (notes), and the rule that notes, same-target changes and everything outside the four classes conflict.

**Other artifacts changed:** `offline-and-sync.md` (sections 3 and 12), ADR-0022, and the risk register (R-14).

**Traceability impact:** no ID changes. BR-CNF-003 keeps owner `sync` and US-CNF-005 keeps its requirement, owner and dependencies. `traceability.md` was regenerated.

## Remaining assumptions

| # | Assumption | Status |
|---|---|---|
| 1 | Custom reusable templates stay outside the MVP, and all built-in templates are available in Free | **Confirmed** and recorded in `mvp.md` |
| 2 | Browser storage retention limits per browser profile | Remains **Proposed** pending validation (ADR-0020) |
| 3 | Retry and backoff values | Remain **Proposed** pending Spike 2 |
| 4 | Idempotency retention (Proposed at 90 days, with a 60-day age warning) | Remains **Proposed**, and a **documented policy is required before the outbox is implemented** (a gate in `offline-and-sync.md` and the risk register) |
| 5 | Minimum Free core knowledge library | Must be **defined before launch**. A minimum is Proposed in `mvp.md` item 11 |

## Related edits already applied

- ENG-SEC-054 was updated to match ADR-0020 and ADR-0021, because it was marked as a proposed detail awaiting the Phase 03 decision.

## Interpretation noted, not proposed as a change

BR-REC-001 says a recovery prompt appears for a running timer "without a clean shutdown". Browsers cannot reliably detect a clean shutdown, so [timer-reliability.md](timer-reliability.md) treats any change of runtime as an interruption, except when another live tab takes over. This is a more cautious reading that does not conflict with the rule. A different interpretation would be a rule change and would be shown to you first.
