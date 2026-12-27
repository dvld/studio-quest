# Timer Reliability

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Related design: [offline-and-sync.md](offline-and-sync.md). Decisions: [ADR-0009](../adr/0009-configurable-recovery-trigger.md), [ADR-0010](../adr/0010-append-only-timer-events.md), [ADR-0022](../adr/0022-sync-protocol-and-conflict-resolution.md).

Time tracking is the data most worth protecting. This document defines how the timer behaves in normal use and in every way it can be interrupted. Items marked **Proposed** are validated in [Spike 3](spikes/spike-3-timer-recovery.md). Nothing here is implemented.

## 1. Principles

1. Time is recorded as append-only events. Elapsed time is derived, never stored as a counter (BR-TMR-002, BR-TMR-008).
2. A timer is never silently reset, lost or extended (BR-TMR-010).
3. Interrupted time is never accumulated automatically. Every interrupted session needs an engineer decision (BR-REC-001).
4. The device wall clock is evidence, the monotonic clock is a measurement inside one runtime, and the server receipt time is a separate record (BR-TMR-003 to BR-TMR-005).
5. All timer logic is a pure function of events, configuration and the `Clock` port, so it is testable with a fake clock.
6. Recorded time can be corrected, but only through separate, immutable adjustment events that replace an entry's effective duration. Original events are never altered, and the original and every adjustment stay auditable (section 13).

## 2. Event model

| Event | Meaning | Recorded fields |
|---|---|---|
| `start` | A session begins on one task | event ID, session ID, task ID, device ID, runtime ID, sequence, UTC wall-clock timestamp, monotonic reading |
| `pause` | The session is paused | same |
| `resume` | The session resumes | same |
| `stop` | The session ends | same |
| `recover` | The engineer's recovery decision | same, plus the chosen option, the effective end time and the last heartbeat used |
| `adopt` | Another runtime takes over a running session (**Proposed**, section 8) | same, plus the previous runtime ID and the measured gap |
| `adjust` | A correction of one time entry's effective duration (section 13) | adjustment ID (the idempotency identifier), target event ID, prior version, proposed duration, reason, actor, UTC timestamp, device ID, runtime ID, sequence; optionally the adjustments it resolves and an overlap confirmation. The server receipt timestamp is stored separately |

- Event IDs are client-generated and idempotent. The sequence is increasing per session and device, kept across runtimes in IndexedDB, and it is the order in which a session's events are applied. Wall time is never used for order: after a backward clock change it put a `resume` before its `pause` in Spike 3 (ADR-0041).
- The server receipt timestamp is added by the backend and stored separately (BR-TMR-005). The device timestamps are never overwritten.
- A session is attached to exactly one task (BR-TMR-011). There is at most one active session per user (BR-TMR-001, BR-TMR-012).

## 3. State machine

<!-- STATES:timer-session: running, paused, interrupted, stopped -->

*Diagram: Timer session states*

```mermaid
stateDiagram-v2
  [*] --> running: start
  running --> paused: pause
  paused --> running: resume
  running --> stopped: stop
  paused --> stopped: stop
  running --> interrupted: runtime ends or suspend detected
  interrupted --> stopped: recover with end time
  interrupted --> running: recover and resume from now
  stopped --> [*]
```

`interrupted` is a derived state: a session whose last event is `start` or `resume` and whose runtime is no longer alive. A paused session is not interrupted, because no time is accumulating, and it simply remains paused until the engineer acts.

<!-- TRANSITIONS:timer-session -->
| From | Event | To |
|---|---|---|
| running | pause | paused |
| paused | resume | running |
| running | stop | stopped |
| paused | stop | stopped |
| running | runtime ended or suspension detected | interrupted |
| interrupted | recover with an end time | stopped |
| interrupted | recover by discarding the gap and resuming from now | running |

Invalid transitions (for example `start` while a session is running, `resume` when running, or any event after `stop`) are rejected locally and by the backend. A rejected duplicate has no effect (US-TMR-004).

## 4. Clocks

| Clock | Used for | Limits |
|---|---|---|
| UTC wall-clock timestamp | Durable ordering, display, evidence of when events happened | The user, the operating system or time sync can change it |
| Monotonic reading | Elapsed time during one uninterrupted runtime | Restarts at each runtime, so readings from different runtimes are never compared (BR-TMR-004). It stopped during sleep in Chrome 159, Firefox 162 and Safari 18.6 on macOS (Spike 3). Other platforms are **Unverified** (R-73) |
| Heartbeat (last known alive) | Bounding how long a session truly ran after the runtime ends | Accuracy depends on how often the runtime could write it |
| Server receipt time | Reconciliation | Added by the server, never replaces the device time |

**Elapsed time derivation (pure function of events):**
- Inside one runtime: for each running interval, elapsed is the difference of monotonic readings between the starting event (`start` or `resume`) and the ending event (`pause` or `stop`) or the current reading.
- Across runtimes: an interval that crosses a runtime boundary is capped at the last heartbeat of the earlier runtime until a recovery decision exists. After a decision, the interval ends at the effective end time chosen.

Worked example. A session starts at 09:00:00 (monotonic 1000 s), pauses at 09:10:00 (monotonic 1600 s), resumes at 09:15:00 (monotonic 1900 s), and the browser crashes at 09:40:00 with a last heartbeat at 09:39:50. Elapsed before the crash is 600 s + 25 minutes up to 09:39:50 = 600 s + 1490 s = 2090 s, shown as "needs confirmation". The engineer reopens at 10:30:00 and chooses "keep time up to the last heartbeat", so the total is 2090 s. If they chose "count through to now", elapsed would instead include 50 minutes 10 seconds, and only after an explicit confirmation.

## 5. Heartbeat

- While a session is running, the timer owner writes a local-only "last known alive" wall-clock timestamp to IndexedDB. No network call is made, so it works offline (BR-TMR-007, US-TMR-008).
- The interval is configurable. The default is **15 seconds** (Spike 3, ADR-0041). The heartbeat is also written when the tab becomes hidden and when it becomes visible again.
- A heartbeat write is a tiny single-record update, separate from the event log. The event log stays append-only. The heartbeat is one record that each write replaces, with no history. After the `stop` event is saved it is cleared in a second write. A heartbeat found for a session that the events show as stopped is ignored and cleared at startup. The server never receives heartbeats, and a `recover` event carries the last heartbeat it used (ADR-0044).
- If a heartbeat write fails (for example a quota error), the app warns the engineer, keeps the session running, and uses the last successful heartbeat for recovery.
- Background tabs are throttled by the browser, so heartbeats arrive less often than configured. Measured in Spike 3 on macOS: Chrome 159 wrote one every 60 seconds in a background tab, Firefox 162 kept 15 seconds, and Safari 18.6 stopped the tab's timers for 3.1 hours while the computer was awake. The recovery prompt therefore shows the gap relative to the last heartbeat and the engineer decides, and it says when the gap is unusually long (R-74). The error at an interruption is the heartbeat gap at that moment: 15 seconds in a visible tab, 60 seconds in a Chrome background tab, possibly hours in Safari.

## 6. Interrupted-session recovery

### 6.1 Detection

Browsers cannot reliably tell a clean shutdown from a crash, because the closing events do not always fire. The design therefore treats **any change of runtime** as an interruption: when a new runtime starts and finds a session whose last event is `start` or `resume` and whose runtime is not alive, the session is `interrupted` (BR-REC-001). This includes a page reload or a closed tab, and it avoids guessing. It does not apply when another live tab holds the timer owner lease (section 8). A device sleep inside one runtime is also detected (section 7, scenario S2).

### 6.2 The recovery prompt

The prompt appears on every interrupted session, before any other timer action (BR-REC-001). It shows the task, the start time, the last heartbeat and the gap (BR-REC-002). It works without connectivity (BR-REC-011). It is modal, keeps focus, never closes by timeout, and if dismissed without a decision it reappears on the next start (US-REC-001). Starting a new timer is blocked until the interrupted session is resolved, so there is never more than one active session.

### 6.3 Options

| Option | Effect | Preselected | Confirmation |
|---|---|---|---|
| Keep time up to the last heartbeat | `recover` with effective end = last heartbeat, then `stop` | **Always** (BR-REC-004) | none |
| Set a custom end time | `recover` with an end time chosen between the start time and now | no | the chosen time |
| Count time through to now | `recover` with effective end = now | no | **Explicit confirmation always** (BR-REC-003); when the gap exceeds the recovery trigger, a deliberate confirmation of the full gap, shown as a duration (BR-REC-006) |
| Discard the unrecorded gap and resume from now | `recover` with effective end = last heartbeat, then a new session `start` on the same task now | no | none |

### 6.4 The recovery trigger

- The recovery trigger is a configurable duration with a default of **12 hours** (BR-REC-005, [ADR-0009](../adr/0009-configurable-recovery-trigger.md)). Changing it goes through an ADR and needs no code change.
- When the gap exceeds the trigger, "count time through to now" is not preselected, and the engineer must pick an explicit end time or deliberately confirm the full gap (BR-REC-006).
- There is no calendar-day rule (BR-REC-007).
- Boundary behavior: a gap of 11 hours 59 minutes uses the standard rules, and a gap of exactly 12 hours or more is treated as exceeding the trigger. The comparison is "greater than or equal" and is tested at 11:59, 12:00 and 12:01 (confirmed by you after Spike 3, ADR-0009 and ADR-0041).

### 6.5 Preventing silent accumulation

Multiple days of work can never be added without a confirmation, by construction:

1. While a session is `interrupted`, its derived elapsed time is capped at the last heartbeat. The UI shows it as "needs confirmation".
2. The only events that can extend a session past the last heartbeat are `recover` events created by an explicit engineer decision.
3. "Count through to now" always asks for confirmation, and past the trigger it asks for a deliberate confirmation of the full duration.
4. No background process, synchronization step or analytics calculation creates `recover` or `stop` events.
5. This is verified by tests that attempt every code path and assert that no time beyond the last heartbeat appears without a `recover` event (Spike 3, US-REC-007).

If no heartbeat was ever written, the session start time is used as the last known alive time (BR-REC-009, US-REC-011). A recovery decision is stored as an event, so it synchronizes and can be audited (BR-REC-008).

*Diagram: Interrupted-session recovery*

```mermaid
flowchart TD
  A["App starts a new runtime"] --> B{"Session last event is start or resume, runtime not alive?"}
  B -- no --> Z["Normal start"]
  B -- yes --> C{"Another live tab owns the timer?"}
  C -- yes --> Y["Show state from the other tab"]
  C -- no --> D["Mark session interrupted, cap elapsed at last heartbeat"]
  D --> E["Show recovery prompt with safe option preselected"]
  E --> F{"Engineer decision"}
  F --> G["Keep up to last heartbeat"]
  F --> H["Custom end time"]
  F --> I["Count through to now with confirmation"]
  F --> J["Discard gap and resume from now"]
  G --> K["Append recover event and stop"]
  H --> K
  I --> K
  J --> L["Append recover event, then new start"]
```

## 7. Failure scenarios

| ID | Scenario | Detection | Behavior | Stories |
|---|---|---|---|---|
| S1 | Browser restart, crash or tab discard | New runtime finds a running session from a dead runtime | Interrupted, recovery prompt, elapsed capped at last heartbeat | US-REC-001, US-TMR-007 |
| S2 | Device sleep and wake inside one runtime | After waking, wall-clock delta minus monotonic delta exceeds twice the heartbeat interval (verified on macOS in Spike 3, ADR-0041) | Treated as a suspension: the session becomes interrupted, with the gap measured from the last heartbeat | US-REC-001 |
| S3 | Device restart or power loss | Same as S1, with no further heartbeats | Same as S1 | US-REC-001, US-REC-011 |
| S4 | Wall clock moved forward | Wall delta exceeds monotonic delta (see S2), or the first heartbeat after a new runtime is later than expected | Inside a runtime, elapsed uses monotonic time and ignores the jump. Across runtimes, it shows as a larger gap and needs a decision | US-TMR-006, US-REC-006 |
| S5 | Wall clock moved backward | A heartbeat or event timestamp earlier than the previous one | Flag the session for review, never produce a negative duration, keep elapsed from the monotonic clock, and require confirmation across runtimes | US-TMR-006 |
| S6 | Time zone or daylight saving change | None needed | No effect, because all timestamps are UTC | US-TMR-006 |
| S7 | Clock skew between device and server | Receipt timestamp differs from the device timestamp beyond the discrepancy limit | Flag the entry for review, never adjust silently (BR-TMR-009) | US-TMR-010 |
| S8 | Duplicate events (double click, two tabs, retry) | Event ID already seen, or an invalid transition | Ignored with no effect | US-SYN-007, US-TMR-004 |
| S9 | Events arriving out of order | Sort key (device ID, device sequence), never the device timestamp (ADR-0041) | Derived state is computed from the sorted events, not arrival order | US-SYN-005 |
| S10 | Delayed synchronization | Events arrive hours or days later | Stored with their device timestamps, analytics recalculate after arrival, entitlements are decided at sync (timer events are not rejected) | US-TIER-006, US-ANA-008 |
| S11 | Two devices each running a session | Backend returns `ACTIVE_TIMER_EXISTS` for the second `start` | The second session's events are held on its device, none is deleted. The engineer settles it by new events: the held events appended with a stop if it was still running, then a replacement interval or an explicit confirmation for any overlap. Overlapping time is counted once without a confirmation (verified in Spike 4, ADR-0043) | US-CNF-008 |
| S12 | Offline for days with a running session | Same as S1 on the next start | Gap exceeds the trigger, so "count through to now" is not preselected | US-REC-006, US-REC-007 |
| S13 | Two tabs open | Timer owner lease and the single-session transaction | One tab owns heartbeats, the other displays state, and starting a second session fails locally | US-TMR-004 |
| S14 | Heartbeat write failure | A write error | Warn, continue, recover from the last successful heartbeat | US-TMR-008 |
| S15 | Event write fails mid-transition | The transaction aborts | Neither the event nor the projection changes, and the UI reports the failure | US-TMR-009 |
| S16 | Background tab throttling | Heartbeats less frequent than configured (measured: 60 s in Chrome, 15 s in Firefox, hours in Safari) | Recovery uses the last heartbeat, the prompt shows the gap and says when it is unusually long | US-TMR-008 |
| S17 | Correction made offline | Adjustment recorded while offline | Stored locally and shown as pending. It is distinguishable from server-confirmed adjustments and synchronizes exactly once | US-TMR-011, US-TMR-012 |
| S18 | Two devices correct the same entry from the same prior version | Two adjustments with the same target and prior version | Both preserved, the entry is held at its last server-confirmed duration, the engineer resolves it, and the result is the same in either synchronization order | US-TMR-014 |
| S19 | Correction would overlap another entry | Overlap detected when the correction is saved, or after synchronization when two devices' corrections together overlap | The overlap and its effect are shown, the correction takes effect only after explicit confirmation (or the offered non-overlapping duration is used). An overlap that appears only after synchronization holds every adjustment involved until it is confirmed (13.5, ADR-0043) | US-TMR-013 |
| S20 | Correction synchronized after a downgrade | Entitlement decided at sync | Accepted. Adjustments are never rejected because of entitlement limits | US-TMR-011 |

## 8. Timer ownership across tabs

- The timer owner lease (section 13 of [offline-and-sync.md](offline-and-sync.md)) designates which tab writes heartbeats. Events are always appended in an IndexedDB transaction that checks the session projection, so the single-session rule does not depend on the lease.
- If the owner tab closes while another tab is open, the other tab can take over after confirming by BroadcastChannel that the owner is gone. The takeover is recorded as an `adopt` event with the measured gap. If the gap is within the bound (**2 minutes**, ADR-0041), the session continues. Two heartbeat intervals were too short, because a Chrome background tab writes a heartbeat only once a minute (Spike 3). If it is larger, the session is treated as interrupted, so there is never an unconfirmed long gap.
- Epoch fencing makes sure a tab that lost ownership cannot write heartbeats or timer events.

## 9. Server reconciliation

- On synchronization, the backend stores the receipt timestamp separately and compares it with the device timestamps (BR-TMR-005, BR-TMR-009).
- Events whose device time is later than the receipt time (a clock ahead), or earlier by more than the discrepancy limit for an event with no offline period, are flagged for review. The discrepancy limit is configurable (`timer.discrepancyLimitMs`) and is proposed as 5 minutes in [ADR-0044](../adr/0044-local-data-model-decisions.md). The earlier-than-receipt check applies only to operations whose `createdOffline` is false.
- The server enforces one active session per user (EP-TMR) and idempotency by event ID (EP-IDM).

## 10. Display model

- The UI shows a ticking elapsed time by re-rendering on an interval, but the value comes from the `time-tracking` library using the `Clock` port (ENG-NG-064). The interval owns no time.
- Screen readers are told about timer state changes (started, paused, resumed, stopped, recovery needed), and not about every second. Elapsed time can be read on demand (ENG-A11Y-005, ENG-A11Y-006).
- The recovery prompt is keyboard operable and its focus handling follows ENG-A11Y-004.

## 11. Interpretation notes

- BR-REC-001 says "without a clean shutdown". Because clean shutdown cannot be detected reliably, the design treats every runtime change as an interruption, except an adoption by a live tab. This is a more cautious reading and does not change the rule. If you prefer a different interpretation (for example to skip the prompt for a reload within seconds), that would be a rule change and would be shown to you first.
- The comparison at exactly the trigger (greater than or equal) was confirmed after Spike 3 (ADR-0041).
- Time corrections through adjustment events are approved (PC-04, ADR-0027). Section 13 describes the design. The details listed there as Proposed are validated in Spikes 3 and 4.
- `adopt` events and the suspension threshold were validated in Spike 3 and settled by ADR-0041 (adoption bound 2 minutes, suspension threshold twice the heartbeat interval). See the [findings](spikes/spike-3-findings.md).

## 12. Rule traceability

| Rule | Design element |
|---|---|
| BR-TMR-001 | Single session: section 2, scenario S13, EP-TMR |
| BR-TMR-002 | Append-only events: section 2 |
| BR-TMR-003 | Event fields: section 2 |
| BR-TMR-004 | Clocks: section 4 |
| BR-TMR-005 | Receipt time stored separately: sections 2 and 9 |
| BR-TMR-006 | Persisted on every event: sections 2 and 4 of [offline-and-sync.md](offline-and-sync.md) |
| BR-TMR-007 | Heartbeat: section 5 |
| BR-TMR-008 | Derived elapsed time: section 4 |
| BR-TMR-009 | Reconciliation: section 9 |
| BR-TMR-010 | Principles and scenarios S1 to S16 |
| BR-TMR-011 | One task per session: section 2 |
| BR-TMR-012 | Second timer refused: sections 3 and 6.2 |
| BR-TMR-013 | Adjustment events: section 13 (fields, replacement durations, immutability, offline, no entitlement rejection) |
| BR-TMR-014 | Effective duration, audit history, pending versus confirmed: section 13 |
| BR-TMR-015 | Validation and overlap confirmation: section 13, scenario S19 |
| BR-TMR-016 | Concurrent adjustments held and resolved: section 13, scenario S18 |
| BR-REC-001 | Detection and prompt: sections 6.1 and 6.2 |
| BR-REC-002 | Prompt content: section 6.2 |
| BR-REC-003 | Options: section 6.3 |
| BR-REC-004 | Safe default: section 6.3 |
| BR-REC-005 | Configurable trigger: section 6.4 |
| BR-REC-006 | Long gap handling: sections 6.3 and 6.4 |
| BR-REC-007 | No calendar-day rule, no silent accumulation: sections 6.4 and 6.5 |
| BR-REC-008 | Decisions stored as events: sections 2 and 6.5 |
| BR-REC-009 | No heartbeat: section 6.5 |
| BR-REC-010 | Two running timers: scenario S11 |
| BR-REC-011 | Works offline: section 6.2 |

Related requirements: REQ-TMR, REQ-REC. Related engineering rules: ENG-TS-019, ENG-TS-020, ENG-NG-064, ENG-A11Y-004 to ENG-A11Y-006, ENG-TST-004.

## 13. Time corrections through adjustment events (approved)

Approved by the project owner (PC-04, [ADR-0027](../adr/0027-time-corrections-in-the-mvp.md)): time corrections are in the MVP. Recorded time can be corrected without altering any original event. Items marked **Proposed** are details to validate in Spikes 3 and 4.

### 13.1 Principles

1. Original timer events are immutable.
2. A correction is a separate, immutable, append-only **adjustment event**.
3. An adjustment states a **replacement effective duration**, not an additive change. Replacement is preferred because it is idempotent, easy to audit, and cannot drift when an adjustment is delivered twice or out of order.
4. Successive corrections keep a complete audit history. Nothing is removed. Restoring an earlier value is a new adjustment.
5. Adjustments are never rejected because of subscription entitlement limits (BR-TMR-013).
6. Overlap is never accepted silently, so time is not double-counted without the engineer's confirmation (BR-TMR-015).
7. Concurrent adjustments from the same prior version are preserved and held, never resolved by latest-write-wins (BR-TMR-016).

### 13.2 The adjustment event

| Field | Meaning |
|---|---|
| `adjustmentId` | Client-generated ID. It is the idempotency identifier and is applied once |
| `targetEventId` | The event that closes the entry's session (the `stop` event, or the `recover` event that stopped it). It identifies the entry |
| `priorVersion` | The adjustment this one builds on, recorded as the **ID of the parent adjustment** (none means the original events). The version is the depth in that chain. Spike 3 showed an integer alone is ambiguous after a resolution (ADR-0041) |
| `proposedDuration` | The replacement effective duration |
| `reason` | A required, non-empty text explaining the correction |
| `actor` | The account and the device that made the adjustment |
| `createdAt` | UTC wall-clock timestamp, with the monotonic reading, runtime ID and sequence as for every timer event |
| `resolves` | The adjustments this one resolves, only for a resolving adjustment |
| `overlapConfirmation` | Present only when the engineer confirmed an overlap: the overlapped entries and the overlapping time |

The server receipt timestamp is added by the backend and stored separately. It is what marks an adjustment as **confirmed**.

### 13.3 Versions and the effective duration

- The entry's chain starts at version 0, the duration derived from the original events.
- Each adjustment names its parent. Adjustments that build on each other form a line. Two adjustments with the same target and the same parent that do not resolve each other are **concurrent**. A resolving adjustment has the shared parent and lists the adjustments it resolves.
- **Effective duration:** with no concurrent adjustments, the effective duration is the `proposedDuration` of the latest adjustment in the line. With an unresolved conflict, it is the **held duration**: the last server-confirmed duration of the version they were both based on. The derived result also records which adjustment the effective or held duration comes from, so an overlap confirmed on that adjustment stays confirmed (Spike 3).
- A correction is applied on this device immediately and is labelled **pending**. The server-confirmed value is always available next to it.
- **Occupied interval (Proposed):** an entry occupies the time from its original start to the original start plus its effective duration plus its originally recorded paused time. Overlap is evaluated on occupied intervals. Spike 3 validates this definition and the treatment of pauses.
- A duration of zero is allowed with a reason (an accidental start). **Proposed.**

*Diagram: Time correction*

```mermaid
flowchart TD
  A["Original timer events (immutable)"] --> C["Derived duration, version 0"]
  B["Adjustment events (append-only)"] --> D{"Concurrent adjustments with the same prior version?"}
  C --> D
  D -- no --> E["Effective duration is the latest proposed duration"]
  D -- yes --> F["Held duration: last server-confirmed value"]
  E --> G["Time history and analytics"]
  F --> G
  A --> H["Audit view: originals, every adjustment, status, effective duration"]
  B --> H
```

### 13.4 Status: pending, confirmed, conflict

| Status | Meaning | Shown as |
|---|---|---|
| Pending | Recorded here, not yet acknowledged by the server | Text label "pending". The last confirmed duration is also shown |
| Confirmed | Acknowledged by the server | Text label "confirmed" with the confirmation time |
| In conflict | Concurrent adjustments are unresolved | Text label "conflict". The entry shows the held duration and both proposals |

None of these states is shown by color alone (ENG-A11Y-021). Pending adjustments count as pending operations in the sync status, and an unresolved adjustment conflict counts as a conflict.

### 13.5 Validation and overlap confirmation

- A duration must not be negative, and the occupied interval must not end in the future. The backend repeats the checks.
- If the occupied interval overlaps another entry of the same engineer, the correction is not accepted until the engineer sees the overlap and its effect and explicitly confirms.

*Diagram: Overlapping correction confirmation*

```mermaid
flowchart TD
  A["Engineer enters a corrected duration and a reason"] --> B{"Valid: not negative, not in the future?"}
  B -- no --> X["Rejected with a message"]
  B -- yes --> C{"Overlaps another of the engineer's entries?"}
  C -- no --> R["Adjustment recorded as pending"]
  C -- yes --> D["Show the overlapping entry, the overlapping time and the effect on totals"]
  D --> E{"Engineer chooses"}
  E --> F["Confirm the overlap"]
  E --> G["Use the offered duration that avoids the overlap"]
  E --> H["Cancel"]
  F --> R2["Adjustment recorded with the confirmation, both entries marked overlapping"]
  G --> R
  H --> N["Nothing recorded, totals unchanged"]
```

- **Overlap that appears only after synchronization.** If two devices each correct a different entry and the corrections together overlap, **every adjustment involved** is held at its last confirmed duration until the engineer sees the overlap and confirms or corrects it. Which entries are held is derived from the whole set of adjustments the server has received, so it does not depend on which device synchronized first. It is then treated like any other overlap confirmation. Holding only the later arrival was tested and rejected: it gave a different result depending on the order and left unconfirmed overlaps (Spike 4, ADR-0043). An adjustment that the server already reported as confirmed can later show as held.
- Confirmed overlaps stay visible: both entries are marked, and analytics identify the overlapping time instead of hiding it (US-ANA-009).

### 13.6 Concurrent adjustments

- Two or more adjustments with the same target and the same parent adjustment are all stored. The server never rejects them as stale. The entry is derived as in conflict (BR-TMR-016).
- The **proposals** to compare are the latest adjustments of each branch. Every adjustment, its reason, actor and timestamp remain in the audit history.
- The entry counts at the held duration until the engineer resolves it.
- Resolution is a **resolving adjustment**: it chooses one proposal's duration or states a new one, with a reason, lists the adjustments it resolves, and builds on the version they shared. After it, the line continues from the resolving adjustment, and the preserved proposals stay in the history.
- Synchronization order does not matter: the same set of adjustments always gives the same held duration and the same preserved proposals.

*Diagram: Concurrent adjustment resolution*

```mermaid
stateDiagram-v2
  [*] --> confirmed
  confirmed --> pending: local adjustment recorded
  pending --> confirmed: server acknowledges
  pending --> conflict: concurrent adjustment with the same prior version
  confirmed --> conflict: concurrent adjustment synchronized
  conflict --> confirmed: resolving adjustment confirmed
```

### 13.7 Audit history

The history shows the original values, every adjustment in order with its prior version, proposed duration, reason, actor, timestamp and status, any overlap confirmation, any conflict and its resolution, and the effective duration. No operation removes an original event or an adjustment.

### 13.8 Interaction with other parts of the design

| Part | Interaction |
|---|---|
| Recovery | A recovery decision happens before a session is stopped (section 6). An adjustment applies to an entry after it exists, including one created by recovery |
| Offline and sync | `timer.adjust` is an offline-capable operation. It is idempotent by adjustment ID with no expiry, and it is never rejected for entitlement reasons |
| Analytics | Measures use effective durations. An entry in conflict counts at its held duration, and the screen says so. Pending adjustments are included only where the screen says so (BR-ANA-007) |
| Export and deletion | Adjustments are timer events owned by the engineer, so export and deletion cover them (BR-DAT-001, BR-DAT-004) |
| Backend | Stored by conditional put on the adjustment ID (EP-IDM). Validation is repeated on the server (ENG-BE-012) |

### 13.9 Details still Proposed (and one decided)

- The occupied-interval definition and the treatment of pauses (13.3). They behaved as expected in the Spike 3 tests (touching, one minute, containing and several overlaps), and stay Proposed until you approve them.
- Allowing a zero duration (13.3). Accepted by the Spike 3 model, still Proposed.
- Decided after Spike 4 and no longer Proposed: an overlap that appears after synchronization holds every adjustment involved (13.5, ADR-0043).
- The wording and layout of the correction flow, decided in the design system roadmap phase.
