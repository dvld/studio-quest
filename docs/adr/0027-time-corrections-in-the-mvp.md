# ADR-0027: Include time corrections as immutable adjustment events in the MVP

- Status: Accepted (the prior version is recorded as a parent adjustment ID, ADR-0041)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 review, approval of PC-04
- Amends: ADR-0010 (the consequence that corrections are "a later capability")

## Context

ADR-0010 made timer activity append-only and said corrections to recorded time need new events and are a later capability. The project owner does not approve a design in which recorded time can never be corrected. Original events must stay immutable, and users must be able to correct inaccurate time, with the original and adjusted values auditable and analytics using the effective time.

## Decision

Time corrections are **included in the MVP**.

- Original timer events are immutable.
- A correction is a separate, immutable, append-only **adjustment event**. It states a **replacement effective duration**, not an additive change. It identifies its target event, the prior version it builds on (recorded as the ID of its parent adjustment since Spike 3, ADR-0041), the proposed duration, a reason, the actor, a timestamp and an idempotency identifier.
- Successive corrections keep a complete audit history. Nothing is removed. Restoring an earlier value is a new adjustment.
- **Concurrent corrections** based on the same prior version are all preserved. The entry's effective duration is held at its last server-confirmed value until the engineer resolves the conflict. Latest-write-wins is not used. An overlap between entries that appears only after synchronization holds every adjustment involved, derived from the whole set received, so the result does not depend on which device synchronizes first (Spike 4, ADR-0043).
- **Overlapping corrections** need explicit user confirmation after the overlap and its effect are shown. Overlap is never accepted silently, so time is not double-counted without confirmation.
- Adjustments work offline. **Pending** and **server-confirmed** adjustments are distinguishable.
- Adjustments are **never rejected because of subscription entitlement limits**.
- Analytics calculate time from effective durations.

The rules are BR-TMR-013 to BR-TMR-016 and BR-ANA-007, and the stories are US-TMR-011 to US-TMR-014 and US-ANA-009. The design is in `docs/architecture/timer-reliability.md`, section 13.

## Consequences

- Trust in time data improves, because mistakes can be fixed without rewriting history.
- The time-tracking model gains an adjustment event, versions per entry, a derived held state and an overlap check, which need thorough tests.
- A new kind of conflict exists, handled with the same principles as other conflicts (preserve both, explicit resolution).
- Five more stories are in the MVP, so the MVP grows from 96 to 101 stories.
- Several details remain Proposed (the occupied interval and pause treatment, zero durations, holding overlaps found after synchronization) and are validated in Spikes 3 and 4.

## Alternatives considered

- **Latest adjustment wins:** simple, but changes recorded time silently.
- **Reject overlapping corrections:** safe, but blocks legitimate corrections that the engineer understands.
- **Additive corrections:** not idempotent-friendly and prone to drift if delivered twice or out of order.
- **Defer corrections after the MVP:** rejected by the project owner.

## Related

BR-TMR-002, BR-TMR-013 to BR-TMR-016, BR-ANA-007, BR-CNF-008, BR-SYN-007, US-TMR-011 to US-TMR-014, US-ANA-009, ADR-0010, ADR-0022, ENG-BE-012, ENG-A11Y-021.

## Review trigger

Spike 3 or Spike 4 results, or user feedback on the correction flow.
