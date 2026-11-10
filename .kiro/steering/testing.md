---
inclusion: fileMatch
fileMatchPattern: '**/*.spec.ts'
---

# Testing Standards (summary)

Full rules: `docs/development/testing-standards.md`.

- Categories: `unit` (pure logic with in-memory ports), `integration` (real adapters or the backend called directly), `e2e` (Playwright). Vitest for the first two.
- Test files are `*.spec.ts` next to the code. End-to-end tests live in `tests/e2e`.
- Test names cite the rule or story ID, for example `BR-REC-006: ...` or `US-TMR-004: ...`.
- Deterministic: use the fake `Clock` (wall and monotonic) and fake `IdGenerator`. No real time, randomness, network or test-order dependence. No `setTimeout` for waiting.
- Synthetic data only, built with builders. Never production data.
- Every bug fix gets a regression test.
- Domain libraries need at least 90% line coverage. Coverage is a floor, not a goal.
- Component tests must work zoneless (no `fakeAsync`). Cover key flows only: recovery prompt, conflict compare, task checklist, sync status.
- Required scenarios exist for six priority areas: workflow transitions, estimation, timer calculations and recovery, offline sync (lost response, duplicate delivery, outage and retry, crash points, migration with pending operations), conflicts, and authorization and entitlements (tier by capability by operation, limits at N-1, N and N+1, direct backend calls, offline grace).
- Time corrections are tested: replacement (not additive) durations, immutable originals, audit history, pending versus confirmed, overlap confirmation, concurrent adjustments held and resolved in either order, acceptance regardless of tier.
- Recovery gap boundaries are tested at 11 hours 59 minutes, exactly 12 hours and 12 hours 1 minute, plus a three-day gap, no heartbeat and a changed trigger value.
- End-to-end journeys are few: the eleven MVP steps with an offline segment, interrupted session recovery, notes conflict across two contexts, Free tier rejection, offline task and workflow edit. Use Playwright clock and offline controls. Include an accessibility check.
