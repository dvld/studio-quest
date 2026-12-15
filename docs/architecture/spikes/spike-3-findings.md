# Spike 3 Findings: Interrupted Timer Recovery

Status: roadmap phase 05, milestone M2. **Recommendation: adjust** (approved by the project owner on 2026-12-15). Part of the [spike program](README.md). Plan: [spike-3-timer-recovery.md](spike-3-timer-recovery.md). Terms are defined in the [glossary](../../product/glossary.md). Decision that follows: [ADR-0041](../../adr/0041-timer-ordering-takeover-and-heartbeat.md).

The spike code and the raw results are on the branch `spike/phase-05-s3-timer` (commit `e353f5a`), which is never merged.

## Summary

- **The timer model never inflates time.** Across 600 generated sequences (961 sessions) with crashes, restarts, sleep, clock jumps from 3 hours back to 3 hours forward, a second tab and duplicate events, no session counted time beyond its true running time plus the time the engineer explicitly chose, no duration was negative, and no recover or stop event was created without an engineer decision.
- **The monotonic clock stops while a Mac sleeps** in Chrome 159, Firefox 162 and Safari 18.6, so the planned sleep detection works there. Other operating systems are not verified.
- **Background tabs throttle heartbeats very differently.** Chrome wrote one heartbeat per minute instead of every 15 seconds. Firefox kept 15 seconds. Safari stopped the tab's timers for 3.1 hours while the Mac was awake.
- **Four design details change** (ADR-0041): events are ordered by the device sequence number, not wall time; corrections point at their parent correction; the takeover bound and the lease length are at least 2 minutes; and the heartbeat is 15 seconds, also written when the tab is hidden and shown.
- **Corrections behave as designed** with those changes: across 300 generated two-device sequences (3,235 adjustments), both devices always derived the same result, every history was complete and no overlap was counted twice without a confirmation.

## Environment

The model and the generated sequences are pure TypeScript, run with Vitest on Node 24.22.3. Random inputs come from `fast-check` 4.11.0 with fixed seeds (20261215, 20261216 and 20261222).

Playwright reports every page as visible, headless and headed, and minimizing a window through DevTools did not change that. Throttling and sleep were therefore measured by hand: the project owner ran a measurement page in Chrome 159, Firefox 162 and Safari 18.6 on macOS (Apple M2), with the tab mostly in the background for about 3.2 hours of awake time and about 5.4 hours of sleep, from 2026-12-14 22:45 to 2026-12-15 07:24 UTC. Not tested: Windows, Linux, ChromeOS, iPadOS and Android, installed web apps, battery saver modes, and tab discarding.

## Acceptance criteria

| Criterion | Result |
|---|---|
| At least 500 generated event and interruption sequences: no negative durations, no double counting, no time beyond the confirmed end | Met: 600 sequences, 961 sessions |
| Every interrupted scenario requires the prompt, and no path appends `recover` or `stop` without an engineer decision | Met: 0 automatic `recover` or `stop` events. A runtime that is still alive cannot recover its own session unless it detected a suspension |
| Gap boundaries behave as specified, and changing the trigger changes behavior with no code change | Met at 11 h 59 min, exactly 12 h, 12 h 1 min, 3 days and with no heartbeat. A trigger of 8 hours set in configuration changed the result |
| Duplicate or reordered events never change the derived result | Met when events are ordered by device sequence. Not met when ordered by wall time: 48 sessions differed after a backward clock change |
| Heartbeat and sleep detection measured on Chromium, Firefox and WebKit, limits documented | Met on macOS by hand (below). Other operating systems not measured |
| Takeover never produces an unconfirmed gap larger than the bound | Met in the model. The bound of two heartbeat intervals is too small for Chrome background tabs, so it becomes 2 minutes (ADR-0041) |
| At least 200 generated adjustment sequences: replacement durations, originals unchanged, no double counting without confirmation, complete history | Met: 300 sequences, 3,235 adjustments |
| Duplicate or reordered adjustment delivery never changes the effective or held duration | Met |

## Measurements in real browsers (macOS)

| Measure | Chrome 159 | Firefox 162 | Safari 18.6 |
|---|---|---|---|
| Wall time minus monotonic time over the whole run | 323.6 min | 323.6 min | 323.6 min |
| Heartbeat gaps in the background (15 s timer) | 194 of 198 gaps were 60 s, maximum 60.1 s | All 691 gaps at most 15.8 s | 10 gaps at most 16 s, 8 between 16 and 61 s, then one gap of 3.1 hours of awake time |
| 1-second probe timer in the background, median / maximum | 60 s / 60.1 s | 1 s / 5 s | 6.4 s / 3.1 h |
| Heartbeats recorded | 204 | 775 | 20 |

The same 323.6 minutes in all three browsers match the sleep periods in the macOS power log, so `performance.now()` did not advance during sleep. Every sleep segment showed up as a gap where the wall clock moved more than 30 seconds beyond the monotonic clock, which is what the detection rule looks for.

## Answers to the technical questions

### Q1. Is elapsed time correct for all pause and resume sequences, derived only from events?

**Verified.** The worked example in `timer-reliability.md` section 4 gives 2,090 s, and "count through to now" adds exactly the gap. In the generated sequences, the counted time never exceeded the true running time plus explicit choices.

### Q2. How do wall-clock jumps affect results, and what does the monotonic reading add?

**Verified.** Inside one runtime, elapsed time comes from the monotonic clock only, so jumps of several hours either way change nothing. A wall clock behind the last heartbeat is flagged, and no duration or gap goes negative.

Ordering is the exception. With events sorted by wall time, a backward clock change put a `resume` before its `pause`, so the derived result changed in 48 sessions. The device sequence number, which already increases per session and device, gives the right order (ADR-0041).

### Q3. How accurate is the heartbeat in throttled, frozen or discarded tabs, or during sleep?

**Verified on macOS.** The maximum error between the last heartbeat and the true stop time is the heartbeat gap at the moment of interruption: 15 s in a visible tab and in Firefox, 60 s in a Chrome background tab, and in Safari, potentially hours. Tab freezing and discarding were not tested.

In the generated sequences, "keep time up to the last heartbeat" lost at most 58 s per interruption with up to 45 s of simulated throttling.

### Q4. Does sleep detection work, and does the monotonic clock stop during sleep?

**Verified on macOS: yes, in all three browsers.** The rule (wall-clock change minus monotonic change above twice the heartbeat interval) detects sleep there.

**Unverified elsewhere.** If a platform's monotonic clock kept running during sleep, the rule would miss sleep. In the simulation one sequence then counted 135 hours. A second rule (any gap between ticks above 2 minutes is a suspension) would cap that at about 1.5 minutes per sleep, but it would also stop every long Safari background session, because Safari stops background timers for hours while the computer is awake. It is not adopted. Windows is checked before launch (R-73).

### Q5. Do the recovery options, the safe default and the trigger behave correctly at the boundaries?

**Verified.** "Keep time up to the last heartbeat" is always preselected. At a gap of 11 h 59 min, "count through to now" needs only the normal confirmation. At exactly 12 h, 12 h 1 min and 3 days, it is refused without a deliberate confirmation of the full gap. A custom end outside the session is refused. With no heartbeat, the session start is the last alive time. The comparison "at or past the trigger" was confirmed by the owner (ADR-0009).

### Q6. Can the prompt be forced to wait for the engineer?

**Verified.** Only an engineer decision creates `recover`. The derivation refuses a `recover` from a runtime that is still alive unless that runtime detected a suspension, and refuses decisions that break the option rules. Starting a new session is refused while one is interrupted. Across the generated sequences, the automatic paths (startup, ticks, wake, takeover) appended only `adopt` events within the bound.

### Q7. How are duplicate and out-of-order events handled?

**Verified.** Duplicates by event ID are ignored, and the same ID with different content is flagged. Shuffled delivery with 30% duplicates never changed a result when ordered by device sequence.

### Q8. Is takeover with an `adopt` event and a bounded gap safe?

**Verified in the model.** Within the bound, the adopting tab counts the gap and continues. Past the bound, the adoption is refused and the session is interrupted, so the engineer decides. The bound of two heartbeat intervals (30 s) is smaller than the 60 s between heartbeats in a Chrome background tab, so most adoptions would have been refused. The bound becomes 2 minutes. The lease must outlive the throttled renewal too: Spike 1 used a 1-second lease, and a Chrome background tab renews only once a minute. Leases become at least 2 minutes, with Web Locks to notice a closed holder quickly where available (ADR-0041).

### Q9. How are two devices with running timers detected and preserved?

**Partly verified.** The model keeps both sessions' events and reports them as concurrent. The server rejection (`ACTIVE_TIMER_EXISTS`) and the resolution are tested in Spikes 2 and 4.

### Q10. Which heartbeat interval, and what discrepancy limit?

**Interval: 15 seconds** (approved, ADR-0041). It costs under 5 ms per write with 10,000 pending operations (Spike 1), and a longer interval would not help in Chrome background tabs, which run timers at most once a minute anyway. The heartbeat is also written when the tab becomes hidden and when it becomes visible again, so the last alive time is fresh at the moments a background tab is most likely to be stopped.

**Discrepancy limit: Unverified.** It compares device time with the server receipt time and is measured in Spike 2.

### Q11. Is treating every runtime change as an interruption acceptable?

**Kept, no rule change.** After a reload the default option loses at most one heartbeat gap (15 s, or 60 s in a Chrome background tab), and the prompt is fast to confirm. R-30 stays Open until the design system roadmap phase tests the prompt with users.

### Q12. Do adjustments derive the effective duration correctly, and what is the occupied interval?

**Verified, with two changes.**
- The effective duration is the replacement in the latest adjustment of the line, restoring a value is a new adjustment, and concurrent adjustments are held at the last confirmed duration of the version they share.
- **An adjustment points at its parent adjustment** (ADR-0041). The design's integer prior version is ambiguous after a resolution: a resolving adjustment and the two proposals it resolves all have the same version, so a later child's "prior version 2" matches all three.
- **A held duration remembers the adjustment it came from.** Without that, the first generated run counted 8 overlaps as unconfirmed that had been confirmed on the older adjustment.
- The occupied interval (start, plus effective duration, plus paused time) behaved as expected in the tests. Touching entries do not overlap. A zero duration is accepted.

### Q13. Do pending and confirmed adjustments stay distinguishable through restarts, retries and duplicates?

**Verified.** Confirmations are keyed by adjustment ID, so duplicates and any delivery order give the same status, effective duration and held duration.

### Q14. Is the overlap check correct at the boundaries?

**Verified** for touching entries, one minute of overlap, a correction that contains another entry, several overlaps at once, and an entry that already covers the start (no offer is possible). The offered duration is the longest one that overlaps nothing.

In the two-device sequences, an overlap that appears only after synchronization was held for every adjustment involved, not only the later-synchronized one. Holding all of them keeps the result independent of synchronization order. Which of the two is held is left to Spike 4.

## Deliverables

### State machine and failure table

The state machine in `timer-reliability.md` section 3 holds as written. Updates to the failure table (section 7): S2 is verified on macOS, S9 orders by device sequence, and S16 records the measured background cadences and Safari's long stops.

### Recommended values

| Setting | Value |
|---|---|
| Heartbeat interval | 15 s, plus a write on `visibilitychange` (hidden and visible) |
| Suspension threshold | Wall-clock change minus monotonic change above 2 heartbeat intervals (30 s) |
| Adoption bound | 2 minutes |
| Lease length for the sync leader and the timer owner | At least 2 minutes, with Web Locks where available |
| Recovery trigger | 12 hours, gaps at or past it count as exceeding it |
| Discrepancy limit | Unverified, from Spike 2 |

### Scenario catalog for roadmap phase 09

The unit cases in `spikes/spike-3/src/model.spec.ts` and `adjust.spec.ts`, and the generator in `sim.ts` and `property.spec.ts` (actions: start, pause, resume, stop, wait, crash between heartbeats, restart, sleep, clock jump, second tab, owner close, engineer decision, double click), are the catalog. Roadmap phase 09 rewrites them against the real `time-tracking` library with the fake `Clock` port.

## Documents updated

- [timer-reliability.md](../timer-reliability.md): sections 2, 4, 5, 6.4, 7, 8 and 13.
- [offline-and-sync.md](../offline-and-sync.md): section 13 (lease length).
- [ADR-0041](../../adr/0041-timer-ordering-takeover-and-heartbeat.md) (new), [ADR-0009](../../adr/0009-configurable-recovery-trigger.md), [ADR-0010](../../adr/0010-append-only-timer-events.md) and [ADR-0027](../../adr/0027-time-corrections-in-the-mvp.md).
- [risk-register.md](../risk-register.md): R-13, R-20, R-30, R-32, and the new R-73 and R-74.
