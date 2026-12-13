# @studioquest/time-tracking

Timer events, time entries, interrupted-session recovery and time corrections. Timer events are append-only.

**Contains (interface skeleton):** `TIMER_EVENT_TYPES`, `TimerEvent`, `TimerStore`, `HeartbeatStore`.

**Rules:** BR-TMR-001 to BR-TMR-016, BR-REC-001 to BR-REC-011. Design: `docs/architecture/timer-reliability.md`.

May import only `shared-kernel`. This is a skeleton from roadmap phase 04. No elapsed-time or recovery logic yet.
