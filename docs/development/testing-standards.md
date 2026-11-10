# Testing Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md). Rule and story IDs refer to [business-rules.md](../product/business-rules.md) and [user-stories.md](../product/user-stories.md).

Testing is proportional to complexity. The most thorough testing goes to the logic that is hard to get right and expensive to get wrong: workflow transitions, estimation, timer calculations, offline synchronization, conflict handling, and authorization and entitlements. Plain UI plumbing gets lighter testing.

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Tools

- **Vitest** for unit, integration and component tests. Domain libraries run Vitest directly. The Angular application runs component tests through the Angular build's Vitest support.
- **Playwright** for end-to-end tests, including offline and time-control scenarios.
- Supporting packages (a DOM environment for component tests, a coverage provider, an IndexedDB test strategy, and an accessibility engine for Playwright) are new dependencies. They are chosen and approved in roadmap phase 04. They are not approved today.

## Pyramid and categories

| Category | Scope | Where | Tool |
|---|---|---|---|
| `unit` | Pure domain logic with in-memory ports and no I/O | `libs/*/src/**/*.spec.ts` | Vitest |
| `integration` | A module with real adapters (IndexedDB, backend data layer, Lambda handlers), or the backend called directly | `libs/*`, `apps/web`, `amplify` | Vitest |
| `e2e` | A user journey in a real browser | `tests/e2e` | Playwright |

These categories are the same labels used on every business rule and story. The `Test` column in the product documents tells you which categories a rule needs.

## General rules

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TST-001 | Test files sit next to the code they test as `*.spec.ts`. End-to-end tests live in `tests/e2e`. | review | Code review |
| ENG-TST-002 | Test names include the business rule or story ID they verify, for example `describe('BR-REC-006: long gap')` or `it('US-TMR-004: second timer is rejected')`. | review | Code review |
| ENG-TST-003 | A rule coverage check lists every business rule whose `Test` column includes `unit` or `integration` and fails if no test file cites its ID. It starts as a warning and becomes an error before the MVP exit criteria are evaluated. | ci | Script in `tools/` (written in roadmap phase 04) |
| ENG-TST-004 | Tests are deterministic. There is no real time, no real randomness, no network and no reliance on test order. Time comes from the fake `Clock`. IDs come from a fake `IdGenerator`. | test, review | Fake ports; code review |
| ENG-TST-005 | `setTimeout`, `setInterval` and `Date` are not used for waiting in tests. Use the fake clock, Vitest fake timers or Playwright's clock control. | lint | ESLint `no-restricted-globals` in test files |
| ENG-TST-006 | Test data comes from builders, not shared mutable fixtures. Data is synthetic. No real user, client or project data is used. | review | Code review |
| ENG-TST-007 | Every bug fix includes a regression test that fails without the fix. | review | Code review |
| ENG-TST-008 | A flaky test is fixed or quarantined with an issue. Silent retries are not used to hide flakiness. | review | Code review, CI configuration |
| ENG-TST-009 | Domain libraries (`libs/*`) require at least 90% line coverage, enforced per library. There is no numeric coverage target for UI code. Coverage is a floor, not a goal, and does not replace the required scenarios below. | ci | Vitest coverage thresholds |
| ENG-TST-010 | Tests do not call production services. Integration tests use a developer sandbox, a staging deployment or local fakes, never production. | review | Process |

## Required coverage for the six priority areas

Each area lists the rules and stories it covers, the required test types and the scenarios that must exist. The scenarios are a minimum.

### 1. Workflow transitions

- **Rules:** BR-TSK-001 to BR-TSK-007, BR-TPL-001 to BR-TPL-006, BR-WFC-001 to BR-WFC-006, BR-PRJ-004 to BR-PRJ-006.
- **Stories:** US-TSK-001 to US-TSK-006, US-TPL-002, US-TPL-003, US-WFC-001 to US-WFC-004.
- **Types:** `unit`, `integration`.
- **Scenarios:**
  - A table-driven test of every task state against every event, asserting that valid transitions succeed and all others are rejected (US-TSK-004).
  - Templates are immutable: operations on a workflow never change the source template version, checked by freezing the template object (BR-TPL-004).
  - Publishing template version 2 leaves a workflow on version 1 (US-TPL-002).
  - Composition records every source template and version (US-WFC-004).
  - Free-tier adjustments allow only skip, reorder within a workflow phase, budget override and notes, and reject everything else (BR-WFC-002).
  - Reopening increments revisions (US-TSK-002).

### 2. Time estimation

- **Rules:** BR-EST-001 to BR-EST-007.
- **Stories:** US-EST-001 to US-EST-007.
- **Types:** `unit`, `integration`.
- **Scenarios:**
  - The same inputs and ruleset give an identical estimate across repeated runs (BR-EST-004).
  - Every estimate contains an explanation listing the rules and inputs used, and the ruleset version (BR-EST-001, BR-EST-003).
  - Changing a ruleset value changes the estimate with no code change (US-EST-007).
  - Engineer level changes the applied rules (US-EST-006).
  - Golden tests for the built-in templates, so unintended rule changes are visible in review.
  - Free receives a total only, and Pro and Studio receive per-step detail (BR-EST-006), checked against the backend delivery filter.

### 3. Timer calculations and recovery

- **Rules:** BR-TMR-001 to BR-TMR-012, BR-REC-001 to BR-REC-011.
- **Stories:** US-TMR-001 to US-TMR-010, US-REC-001 to US-REC-011.
- **Types:** `unit`, `integration`, `e2e`.
- **Scenarios:**
  - Start, pause, resume and stop sequences produce correct elapsed time, derived from events (BR-TMR-008).
  - The wall clock jumps forward and backward while the monotonic clock does not, and elapsed time is unaffected (US-TMR-006).
  - Monotonic readings from different runtimes are never combined (BR-TMR-004).
  - Heartbeats are written at the configured interval, offline and online (US-TMR-008).
  - Recovery gap boundaries around the trigger: 11 hours 59 minutes, exactly 12 hours and 12 hours 1 minute (US-REC-006).
  - A three-day gap never counts without confirmation (US-REC-007).
  - No heartbeat written: the start time is used (US-REC-011).
  - A different trigger value (24 hours) changes behavior without a code change (US-REC-009).
  - Each of the four recovery options yields the expected time entry, and the safe option is always preselected (US-REC-002).
  - Closing the browser mid-session, reopening and recovering, in a real browser (Playwright).
  - A second `start` is rejected locally and by the backend (US-TMR-004).
  - Adjustments replace the effective duration and are never additive (US-TMR-011).
  - Original events stay byte-for-byte unchanged after any number of adjustments, and the history lists every adjustment (US-TMR-012).
  - Pending versus confirmed adjustments are distinguishable, and the status changes when the server acknowledges (US-TMR-012).
  - Negative duration, future time, overlap confirmation, and the offered non-overlapping duration (US-TMR-013).
  - Duplicate delivery of an adjustment has no effect, and adjustments are accepted for Free and after an offline downgrade (US-TMR-011).

### 4. Offline synchronization

- **Rules:** BR-SYN-001 to BR-SYN-010.
- **Stories:** US-SYN-001 to US-SYN-013.
- **Types:** `unit`, `integration`, `e2e`.
- **Scenarios**, run against an in-memory outbox and a fake server whose faults can be injected:
  - A lost response followed by retry applies the operation once (US-SYN-007).
  - Duplicate delivery of the same operation is ignored.
  - A server outage keeps operations in the outbox with `failed` status, then retries with backoff (using the fake clock) and succeeds (US-SYN-006).
  - Operations for one entity apply in order (BR-SYN-008).
  - A crash between the local write and the outbox enqueue never loses a change, and a crash after enqueue and before acknowledgement never duplicates one (BR-SYN-001, BR-SYN-002).
  - A local schema migration with pending operations keeps all of them, and a failing migration preserves the outbox (US-SYN-010).
  - Status transitions `synced`, `pending`, `syncing`, `failed` and `conflict` follow the defined state machine (BR-SYN-005).
  - The sync library runs entirely on in-memory ports with no browser and no network (US-SYN-012).
  - In a real browser: go offline, start and stop a timer, complete a task, edit a note, go online, and verify synchronization (Playwright).

### 5. Conflict handling

- **Rules:** BR-CNF-001 to BR-CNF-010, BR-REC-010.
- **Stories:** US-CNF-001 to US-CNF-010.
- **Types:** `unit`, `integration`, `e2e`.
- **Scenarios:**
  - Two edits from the same base version: the second is rejected as stale and a conflict record holds both versions (US-CNF-001).
  - Different fields merge automatically, and the same field produces a conflict record (US-CNF-006, US-CNF-007).
  - Neither version is lost at any point, including after restart.
  - Compare, choose and manual merge each produce a normal versioned update (US-CNF-003, US-CNF-004).
  - Conflicting workflow edits preserve both versions and leave the template unchanged (US-CNF-005).
  - Two devices running a timer for one user raise a conflict and no timer event is deleted (US-CNF-008).
  - Unresolved conflicts do not block timers or tasks (US-CNF-009).
  - A stale write is rejected by the backend with `STALE_VERSION` and nothing changes (US-CNF-010).
  - Adjustments based on the same prior version are both preserved, the entry is held at its last confirmed duration, the result is identical in either synchronization order, and a resolving adjustment closes the conflict. An adjustment that builds on another does not conflict (US-TMR-014).

### 6. Authorization and entitlements

- **Rules:** BR-ENT-001 to BR-ENT-012, BR-WFC-001, BR-WFC-005, BR-CTP-001 to BR-CTP-006, BR-KNW-006, BR-EST-006, BR-ANA-005.
- **Stories:** US-TIER-001 to US-TIER-008, US-WFC-003, US-CTP-003 to US-CTP-005, US-EST-004, US-KNW-005, US-ANA-006.
- **Types:** `unit` (decision logic), `integration` (backend called directly).
- **Scenarios:**
  - A matrix of tier by capability by operation, written as data, asserting the expected allow or reject result.
  - Quantity limits at N-1, N and N+1 for projects, clients and custom templates, including two concurrent creations at the limit (US-TIER-002).
  - Over-limit: existing data remains readable and editable, and only creation is blocked (US-TIER-003).
  - A modified client sending requests directly to the backend gets the same result as the real client (US-TIER-005).
  - Owner-based authorization: user A cannot read or write user B's data, for every model (EP-AUTH).
  - Offline grace: timer events are accepted at sync time after a downgrade (US-TIER-006).
  - Entitlement limits changed in configuration data take effect with no code change (US-TIER-004).

## Component and end-to-end tests

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TST-020 | Component tests cover key flows only: the recovery prompt, the conflict compare view, the task checklist and the sync status. Other components are covered by the end-to-end journeys. | review | Code review |
| ENG-TST-021 | Component tests work under zoneless change detection. They do not rely on `fakeAsync` or zone.js behavior. | test | Vitest with Angular testing utilities |
| ENG-TST-022 | End-to-end tests are few and valuable. The planned journeys are listed below. New journeys need a reason. | review | Code review |
| ENG-TST-023 | Every end-to-end journey includes an automated accessibility check on its main screens. | test | Playwright with an accessibility engine (approved in roadmap phase 04) |
| ENG-TST-024 | End-to-end tests control time with Playwright's clock support and control connectivity with its offline support. They never wait on real time. | test | Playwright |

### Planned end-to-end journeys

| # | Journey | Covers |
|---|---|---|
| J1 | The eleven MVP steps in sequence, including an offline segment and synchronization | MVP exit criterion 2 |
| J2 | Interrupted session recovery: running timer, browser closed, reopened after a short gap, after a gap beyond the trigger, and after several days | US-REC-001 to US-REC-007 |
| J3 | Notes conflict on two browser contexts: compare, choose and merge | US-CNF-001 to US-CNF-004 |
| J4 | Free tier rejection: a limit reached, and composition attempted | US-TIER-002, US-WFC-003 |
| J5 | Offline task completion and workflow edit, with a backend rejection shown to the user | US-SYN-003, US-SYN-011 |

## Where tests run

- **Local:** unit, component and integration tests run in watch mode during development (`vitest`). CI always runs once, never in watch mode.
- **CI on pull requests:** unit and component tests, rule coverage check, coverage thresholds.
- **After deployment to staging:** integration tests against the deployed backend, and the end-to-end journeys.
- **Production:** no automated tests write to production.

The CI configuration is defined in the [Git workflow](git-workflow.md).
