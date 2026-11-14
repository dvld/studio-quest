# ADR-0036: Use PrimeNG 22 through wrappers that supply the behaviors it lacks, and keep local data in one IndexedDB database per user
- Status: Accepted
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 plan approval, decisions D-08 and D-09, milestone M8
## Context
Risks R-01 and R-04 asked whether the strict TypeScript flags and PrimeNG 22 work together under zoneless change detection, and whether PrimeNG components meet the accessibility rules. ENG-NG-051 requires each PrimeNG component to be verified before first use. Decision D-08 asks for the IndexedDB approach to be tested in real browsers. The compatibility validation build, its end-to-end suite and the evidence are described in [compatibility-validation.md](../architecture/compatibility-validation.md).
## Decision
**PrimeNG 22.1.5 is compatible with this repository for the components tested.** The application and the validation build compile with every ENG-TS-001 flag and Angular strict templates, with no `any` and no `ts-ignore`. The tested components update the screen from signals, timers, `fetch` and RxJS streams with no zone and no manual change detection, in Chromium, Firefox and WebKit.
**The planned `shared/ui` wrappers (ENG-NG-050) must supply the following.** Each item was found in the validation suite and has a test that shows the workaround working.

| # | Finding | Wrapper requirement |
|---|---|---|
| 1 | `p-button` is deprecated. The `pButton` directive replaces it, with the label as plain content. The `loading` input is deprecated too | Use `<button pButton>` |
| 2 | Dialog, drawer and confirm dialog do not return focus to the control that opened them. Focus falls to `<body>` (ENG-A11Y-004) | Remember the control that received the click event, and focus it on `onHide`. Do not use `document.activeElement`, because Safari does not focus a button when it is clicked |
| 3 | The close button of the dialog and the confirm dialog has no accessible name, which axe reports as `button-name` | Always set `closeAriaLabel`. For the drawer set `ariaCloseLabel` |
| 4 | The focus target of `p-select` is a `<span role="combobox">` named by its placeholder. A `<label for>` cannot name it, so the visible label is not part of its name | Always set `ariaLabelledBy` to the label element |
| 5 | A tooltip opens on hover only, which fails WCAG 1.4.13 for keyboard users | Set `tooltipEvent="both"` |
| 6 | The drawer is exposed as an unnamed `complementary` landmark. The confirm dialog leaves an empty, unnamed `alertdialog` in the accessibility tree while closed | Name overlays where the component allows it. Find the open confirm dialog by its name in tests |
| 7 | The `options` input of `p-select` is typed as a mutable array, so a `readonly` array fails to compile (TS4104) | Pass a mutable copy at the wrapper boundary |
| 8 | The sort icon selector is `p-sort-icon` | Use the new name |
| 9 | A signal made from `statusChanges` skips a write of an equal value. Typing in an invalid field leaves the status INVALID, so derived messages never update | Derive form messages from `valueChanges` as well as `statusChanges` |
| 10 | PrimeNG 22 resolves theme tokens with `light-dark()` and `color-scheme`, and injects its theme CSS when the application starts | Tests must read resolved colors, not token text. Do not assume theme CSS exists before the first render |

**Components outside the tested list** (the list is in the evidence document) need the same verification before first use, as ENG-NG-051 already says.

**Local data uses one IndexedDB database per user** through the `idb` package (ISC license, 8.0.4).
- The database is named `studioquest:<userId>`. A handle opened for one user has no path to another user's data (ENG-SEC-052). Records also carry their owner ID, and a record with another owner is refused.
- The schema is versioned. Version 1 creates the `records` store. Version 2 adds the `by-kind` index and a `meta` store. An older database upgrades in place and keeps its data. A database written by a newer version is not opened, not downgraded and not changed, and the caller gets a typed `SCHEMA_TOO_NEW` error.
- A batch of writes is all or nothing. A record that cannot be cloned throws before the transaction fails, and that alone does not abort the transaction, so the adapter aborts it explicitly. Pending writes are marked as handled, otherwise each reports an unhandled promise rejection.
- Expected failures are typed results, not exceptions (ENG-TS-013). User IDs that are not safe database names are refused.
- The adapter is a proof of the approach. The stores, outbox, sync metadata and the retention rules are designed in the data modeling roadmap phase.
- The adapter was tested in real Chromium, Firefox and WebKit. There is no fake IndexedDB (D-08).

**Dispositions.** R-01 is Closed. R-04 is Mitigated: it works with the wrapper requirements above for the tested components. R-05 is decided in [ADR-0037](0037-content-security-policy-profile.md).
## Consequences
- Wrapper work has a checklist with tests behind it. Without the wrappers the same defects reach the product.
- PrimeNG updates need the validation suite run again. A changed default (for example focus return) shows up as a failing test.
- The deprecated components in PrimeNG 22 (`p-button`, `pButtonLabel`, `pButtonIcon`) will be removed in a later major release. Using the replacements now avoids a forced migration.
## Alternatives considered
- **Use PrimeNG components directly in features:** repeats the same accessibility fixes in every feature. Rejected by ENG-NG-050.
- **Replace PrimeNG:** nothing found is a reason to. The findings are fixable at the wrapper boundary.
- **A shared IndexedDB database with a user ID field:** a bug in one query could read another user's records. One database per user makes that structurally impossible.
- **`fake-indexeddb` in unit tests:** differs from real browsers in transaction and upgrade behavior, which is what the proof needed to test.
## Related
R-01, R-04, ENG-NG-050, ENG-NG-051, ENG-A11Y-004, ENG-TS-001, ENG-TS-013, ENG-SEC-052, ENG-SEC-053, ADR-0029, ADR-0032, ADR-0037.
## Review trigger
A PrimeNG update, a failing case in the validation suite, or the data modeling roadmap phase.
