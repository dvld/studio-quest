# Spike 3: Interrupted Timer Recovery

Status: **Done (roadmap phase 05, M2). Recommendation: adjust**, see [spike-3-findings.md](spike-3-findings.md). Part of the [spike program](README.md). Terms are defined in the [glossary](../../product/glossary.md). Design under test: [timer-reliability.md](../timer-reliability.md). Related decisions: [ADR-0027](../../adr/0027-time-corrections-in-the-mvp.md), [ADR-0009](../../adr/0009-configurable-recovery-trigger.md), [ADR-0010](../../adr/0010-append-only-timer-events.md), [ADR-0022](../../adr/0022-sync-protocol-and-conflict-resolution.md).

Needs no AWS. Uses a fake server.

## Objective

Prove that the timer model gives correct, confirmed and non-inflating results across every interruption, and that no code path accumulates unconfirmed time.

## Scope

In scope:
- A pure TypeScript timer event model with fake wall and monotonic clocks, the heartbeat, the derived `interrupted` state, the recovery options and the recovery trigger.
- A browser harness that injects restarts, tab discards, sleep and wake, clock jumps, throttled background tabs and duplicate events.
- Timer ownership and takeover across tabs using leases (from Spike 1) and `adopt` events.
- Detection of device sleep inside one runtime.

Out of scope: real AppSync, the final UI, and the design system.

## Technical questions

1. Is elapsed time correct for all pause and resume sequences, derived only from events?
2. How do wall-clock jumps (forward, backward, user changes, time sync) affect results, and what does the monotonic reading add inside a runtime?
3. How accurate is the heartbeat when tabs are throttled, frozen or discarded, or when the device sleeps? What is the maximum error between the last heartbeat and the true stop time?
4. Does the proposed sleep detection (wall delta minus monotonic delta above twice the heartbeat interval) work on target browsers and operating systems, and does the monotonic clock stop during sleep (**Unverified**)?
5. Do the four recovery options, the safe default and the trigger behave correctly at the boundaries: 11 hours 59 minutes, exactly 12 hours, 12 hours 1 minute, several days, and no heartbeat?
6. Can the recovery prompt be forced to wait for the engineer so that no code path completes a session without a decision?
7. How are duplicate events (double click, two tabs, retries) and events arriving out of order handled?
8. How does takeover work when the owner tab closes while another tab is open, and is the `adopt` event with a bounded gap safe?
9. How are two devices with running timers detected and preserved?
10. What heartbeat interval in the 15 to 30 second range is best, and what discrepancy limit is reasonable?
11. Does treating every runtime change as an interruption (including reloads) feel acceptable, or does it argue for a rule clarification? Any proposal would be shown to you first.
12. Do adjustment events derive the effective duration correctly as replacements (with pauses, chains and restored originals), and what is the right occupied interval for overlap checks?
13. Do pending and server-confirmed adjustments stay distinguishable through restarts, retries and duplicate delivery?
14. Is the overlap check correct at the boundaries (touching, one minute of overlap, containing, and several overlapping entries), and does the offered non-overlapping duration come out right?

## Acceptance criteria

- A suite of at least 500 generated event and interruption sequences yields no negative durations, no double counting and no time beyond the confirmed end.
- In every interrupted scenario the recovery prompt is required, and a test confirms that no path appends `recover` or `stop` without an engineer decision.
- The gap boundary cases behave as specified, and changing the trigger configuration changes behavior with no code change.
- Delivering duplicate or reordered events never changes the derived result.
- Heartbeat behavior and sleep detection are measured on Chromium, Firefox and WebKit, and the limits are documented.
- Takeover never produces an unconfirmed gap larger than the bound.
- Across at least 200 generated sequences of adjustments, the effective duration is always the replacement of the latest line, original events stay unchanged, nothing is double-counted without a recorded confirmation, and the history is complete.
- Duplicate or reordered adjustment delivery never changes the effective duration or the held duration.

## Exit criteria

- **Go:** all criteria pass and the maximum heartbeat error is acceptable.
- **Adjust:** change the interval, add page lifecycle and visibility signals, or change the takeover bound if throttling is too coarse.
- **Stop and escalate:** any path inflates time without confirmation.

## Expected deliverables

- Findings document.
- The final timer state machine and failure table.
- Recommended heartbeat interval and discrepancy limit, and the confirmed boundary semantics at the trigger.
- A reusable scenario catalog for roadmap phase 09.
- Updates to `timer-reliability.md`, ADR-0009, ADR-0010 and the risk register (R-13, R-20).

## Risks

- Browsers throttle or freeze background tabs unpredictably.
- Sleep and wake behavior differs across operating systems.
- Simulated clocks may hide real-world drift.
- Property-based testing would need an unapproved package (hand-written generators are the fallback).
- Over-fitting to one browser.
