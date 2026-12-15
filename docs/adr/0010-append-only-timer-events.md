# ADR-0010: Record time as append-only events with two clocks and a local heartbeat

- Status: Accepted (the consequence about corrections is amended by ADR-0027; ordering, the heartbeat interval and takeover are settled by ADR-0041)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 and Phase 01 decisions

## Context

Time tracking is the data most worth protecting. It must survive browser restarts and offline periods, be reliable if the system clock changes, work across devices without conflicts, and be auditable. A monotonic clock is reliable within one runtime but resets on restart. A wall clock survives restarts but can change.

## Decision

- Timer activity is stored as append-only events (`start`, `pause`, `resume`, `stop`) with client-generated IDs. Events are never edited or deleted. Time entries and elapsed time are derived from events.
- Each event records a UTC wall-clock timestamp, a monotonic clock reading (used only within one uninterrupted runtime), a device ID and a runtime ID. Events in a session are ordered by a device sequence number, not by wall time (ADR-0041).
- The server receipt timestamp is stored separately and never replaces the device timestamp. Large discrepancies are flagged for review during reconciliation and never silently adjusted.
- While a timer runs, a local-only heartbeat (last known alive timestamp) is written to IndexedDB at a configurable interval. Spike 3 set the default to 15 seconds, with an extra write when the tab is hidden and when it is shown (ADR-0041).
- Recovery decisions are stored as events (ADR-0009).
- There is at most one active timer per user, enforced locally and by the backend. Two running timers on two devices are a conflict the engineer resolves.

## Consequences

- Time events merge across devices without conflicts, except for the two-timers case.
- Corrections to recorded time need new events and are a later capability.
- Elapsed time computation is more complex than a counter, and it needs thorough unit tests.

## Alternatives considered

- **Stored counters:** lose information on crash, and cannot be merged.
- **Wall clock only:** vulnerable to clock changes.
- **Monotonic clock only:** lost on restart.

## Related

BR-TMR-001 to BR-TMR-012, BR-REC-001 to BR-REC-011, ENG-TS-019, ADR-0003, ADR-0009.

## Review trigger

The data modeling roadmap phase shows the heartbeat or discrepancy limit needs a different design.
