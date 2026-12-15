# ADR-0041: Order timer events by device sequence, link corrections to their parent, and size heartbeats, takeover and leases for throttled tabs

- Status: Accepted
- Date: 2026-12-15
- Deciders: Project owner
- Source: Roadmap phase 05, Spike 3 ([findings](../architecture/spikes/spike-3-findings.md))

## Context

Spike 3 tested the timer design (ADR-0009, ADR-0010, ADR-0027) with a pure model, generated sequences and a manual measurement in Chrome 159, Firefox 162 and Safari 18.6 on macOS. The design held, except for these points:
- Ordering events by wall time gave wrong results after a backward clock change (48 of 961 sessions).
- The integer prior version of an adjustment is ambiguous once a conflict is resolved.
- A Chrome background tab ran its timers once a minute, so heartbeats and lease renewals came every 60 s instead of every 15 s. Safari stopped a background tab's timers for 3.1 hours while the computer was awake.
- The monotonic clock stopped during sleep in all three browsers on macOS, so the planned sleep detection works there.

## Decision

1. **Timer events are ordered by the device sequence number** within a session, which increases per session and device and is kept across runtimes in IndexedDB. Wall time is used for display and evidence, not for order.
2. **An adjustment records the ID of the adjustment it builds on** (none for the original events). Its version is its depth in that chain. A held duration also records which adjustment it comes from, so a confirmed overlap stays confirmed while the entry is in conflict.
3. **The heartbeat interval is 15 seconds.** The heartbeat is also written when the tab becomes hidden and when it becomes visible again.
4. **Suspension is detected by the wall clock moving more than two heartbeat intervals beyond the monotonic clock.** A rule based on long gaps between timer ticks is not used, because it would interrupt every long Safari background session.
5. **The adoption bound is 2 minutes**, and **the sync leader and timer owner leases last at least 2 minutes**. The Web Locks API, where available, is used to notice a closed holder quickly. Fencing is unchanged.
6. **The recovery trigger comparison is "at or past"**: a gap of exactly 12 hours counts as exceeding the trigger.
7. **Every runtime change is still an interruption.** No rule changes.

## Consequences

- The derived result does not depend on clock changes or delivery order.
- A Chrome background tab can lose up to 60 seconds at an interruption with the default option, and an adoption can count up to 2 minutes without a prompt.
- In Safari, a background tab that is closed while stopped can leave a last heartbeat that is hours old. The prompt shows the gap and the engineer decides, so nothing is counted or dropped silently, but the default option can drop real work. The prompt should say when the gap is unusually long. This is R-74.
- Sleep detection is verified on macOS only. Windows is checked before launch (R-73).
- A leader or owner that crashes is replaced after up to 2 minutes when Web Locks are not available.

## Alternatives considered

- **Order by wall time with a tie-breaker:** wrong after a backward clock change.
- **Keep integer versions and add a branch counter:** still ambiguous after nested resolutions.
- **A 30-second heartbeat:** no gain in Chrome background tabs, and larger losses in visible tabs and in Firefox.
- **Detect suspension by long tick gaps as well:** caps errors on a platform whose monotonic clock runs during sleep, but interrupts long Safari background sessions. Revisit if Windows shows that behavior.
- **Keep the adoption bound at two heartbeat intervals:** most adoptions from Chrome background tabs would be refused and every tab close would prompt.

## Related

BR-TMR-001 to BR-TMR-016, BR-REC-001 to BR-REC-011, ADR-0009, ADR-0010, ADR-0022, ADR-0027, ADR-0040, `docs/architecture/timer-reliability.md`, `docs/architecture/offline-and-sync.md`, `docs/architecture/spikes/spike-3-findings.md`.

## Review trigger

Measurements on Windows, Linux or mobile browsers, a browser change to background timer throttling, or the data modeling roadmap phase.
