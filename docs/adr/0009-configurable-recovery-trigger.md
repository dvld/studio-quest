# ADR-0009: Make the interrupted-session recovery trigger configurable

- Status: Accepted (boundary comparison confirmed by ADR-0041)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 01 refinements

## Context

When a timer is interrupted (browser crash, closed laptop), the application cannot know how long the engineer really worked. The application must never silently accumulate multiple days of work. Different thresholds were considered: 12 hours, 24 hours, and a calendar-day rule.

## Decision

- The recovery prompt appears after every interrupted session, regardless of the gap.
- The preselected option is always "keep time up to the last heartbeat".
- The **recovery trigger** is a configurable duration with a default of **12 hours**. When the gap exceeds it, "count time through to now" is not preselected, and the engineer must pick an explicit end time or deliberately confirm the full gap.
- There is no calendar-day rule.
- A gap at or past the trigger counts as exceeding it, so exactly 12 hours exceeds it (confirmed in Spike 3, ADR-0041).
- The trigger is configuration data, so changing it needs an ADR but no logic change.

## Consequences

- Overnight gaps (for example a timer left running at 5 pm and reopened at 7 am) require a deliberate choice.
- Late-night sessions that cross midnight do not cause false alarms.
- A rare legitimate long gap (more than 12 hours of work in another application while the browser was closed) needs one extra confirmation.

## Alternatives considered

- **24 hours:** matches "a full day", but lets 8 to 16 hour overnight gaps through with a single click.
- **Calendar-day boundary:** raises false alarms for work around midnight.

## Related

BR-REC-001 to BR-REC-011, US-REC-001 to US-REC-011, ADR-0010.

## Review trigger

Users report the trigger as too strict or too lenient.
