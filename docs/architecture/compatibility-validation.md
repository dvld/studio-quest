# Compatibility Validation

Status: roadmap phase 04, milestone M8. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

This document records the evidence for risks R-01, R-04 and R-05 in the [risk register](risk-register.md), and for the IndexedDB adapter proof. The decisions that follow from it are [ADR-0036](../adr/0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md) and [ADR-0037](../adr/0037-content-security-policy-profile.md).

## Evidence standard

A risk is Verified only when an automated test or a recorded build produced the result in a named environment, with the commit SHA and a CI run or log reference. Package metadata, documentation and "it compiles" never count. The generated record is [phase-04-compatibility-results.md](evidence/phase-04-compatibility-results.md), with the full per-case data in [phase-04-compatibility-results.json](evidence/phase-04-compatibility-results.json). It names the commit tested, the operating system, Node.js, Playwright and the exact build of each browser.

The record in the repository comes from the cross-browser CI job (`compat` in `ci.yml`), [run 49066823433](https://github.com/dvld/studio-quest/actions/runs/49066823433), on Linux, against commit `ddcaba4` on `master` from a clean tree. 447 runs passed, none failed and none were skipped. The earlier local run on macOS (commit `44476b8`, 441 passed and 3 skipped) gave the same dispositions.

## What was built

- **A validation build.** `npm run build:validation` builds `apps/web/src/validation` with its own entry point, its own `tsconfig.validation.json` and its own output folder. The product build excludes it. It renders every component case below on five pages.
- **A static server** that serves either build with one of the content security policy (CSP) profiles in `tests/e2e/support/csp-profiles.mjs`.
- **An end-to-end suite** in `tests/e2e`. Every test fails on a console error, an uncaught exception, or a CSP violation (except under the strict profile P1, where violations are the thing counted). That catches `ExpressionChangedAfterItHasBeenChecked` and blocked styles without each test looking for them.
- **Source checks** in `tools/compat-check`.

CSP profiles. All of them with a policy also set `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `worker-src 'self'`, `manifest-src 'self'` and a `connect-src` for the Cognito and AppSync hosts in us-east-2.

| Profile | Script and style directives |
|---|---|
| P0 | none, the baseline |
| P1 | `script-src 'self'; style-src 'self'` |
| P2 | `script-src 'self'; style-src 'self' 'unsafe-inline'` |
| P3 | `script-src 'self'; style-src 'self'; style-src-elem 'self' 'unsafe-inline'` |

The component and storage cases run under P0, P2 and P3. The policy case runs under all four. The product application runs under P3.

To reproduce:

```
npm run build && npm run build:validation
E2E_JSON=1 E2E_BROWSERS=chromium,firefox,webkit npm run e2e
npm run evidence
```

## Dispositions

| Risk | Disposition | Basis |
|---|---|---|
| R-01 strict TypeScript flags | Verified. Closed | Every ENG-TS-001 flag and Angular strict templates are effective in the application, the validation build, the application tests, the end-to-end tests and all ten libraries. Both production builds pass. No source uses `any`, `ts-ignore`, `ts-expect-error` or `ts-nocheck`. `tools/compat-check` proves each of those, and fails if one changes. No flag needed an exception, so no ADR for an exception was written |
| R-04 PrimeNG zoneless | Verified for the tested components. Mitigated, with the wrapper requirements in ADR-0036 | All cases below pass in Chromium, Firefox and WebKit with no `Zone`, no zone script, no console error, no manual change detection. The defects found are accessibility and typing gaps that the wrappers close |
| R-05 PrimeNG styles and CSP | Profile P3 accepted (ADR-0037). Closed after gate G2 confirmed the deployed headers (2026-12-13) | The strict profile P1 fails with 288 violations, all inline style elements. P2 and P3 report zero in all three browsers. P3 is accepted. At gate G2 the deployed sites served P3 with no violations on a licensed build |

## Component cases (R-04)

Every case ran in Chromium, Firefox and WebKit. The result for each is in the generated record.

| Case from the design | Test |
|---|---|
| Button, input, select update signals | `zoneless-and-controls.spec.ts`: button click, typing, select by mouse and by keyboard |
| Reactive form, synchronous and asynchronous validators | `forms-and-data.spec.ts`: error messages, pending state, submit, keyboard only |
| Dialog: focus trap, Escape, focus return | `overlays.spec.ts`: dialog, with the wrapper behavior for focus return |
| Menu and popup menu | `overlays.spec.ts`: mouse, keyboard, Escape, focus return |
| Toast from an asynchronous callback | `overlays.spec.ts`: a toast added from a timer |
| Table sort and pagination | `forms-and-data.spec.ts`: five rows per page, both sort directions, `aria-sort`, keyboard |
| Tabs | `zoneless-and-controls.spec.ts`: mouse and arrow keys |
| Drawer | `overlays.spec.ts`: open, Escape, focus return |
| Tooltip | `zoneless-and-controls.spec.ts`: hover and keyboard focus |
| Confirm dialog | `overlays.spec.ts`: accept, reject, Escape, focus return |
| Theme toggle | `zoneless-and-controls.spec.ts`: PrimeNG tokens change without a reload |
| Values changed by timers, `fetch` and RxJS | `zoneless-and-controls.spec.ts`: reach the screen with no interaction |
| `window.Zone` undefined and no zone script | `zoneless-and-controls.spec.ts` and `check-compat-sources.mjs` |
| Axe and keyboard checks for dialogs and menus | `overlays.spec.ts`: axe on the page, the open dialog and the open popup menu |

## Findings

The full list, with the wrapper requirement for each, is in [ADR-0036](../adr/0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md). In short: `p-button` is deprecated, three overlays do not return focus, two close buttons have no name, the select's label is not part of its name, tooltips ignore the keyboard, and a signal made from form status misses updates.

The suite found three defects in this repository's own code, all fixed:

- the IndexedDB adapter left pending writes unhandled when a transaction aborted, which showed as unhandled promise rejections;
- a form message derived from status alone did not update;
- Angular's default production build inlines a `<style>` block and a loader script into `index.html`, and the milestone M7 product build did that. A CSP without `unsafe-inline` for scripts blocks the script. `inlineCritical: false` in `angular.json` removes both, for the product build and the validation build.

## IndexedDB adapter proof

Tested in real Chromium, Firefox and WebKit, with no fake IndexedDB (decision D-08). The cases are in `tests/e2e/validation/indexeddb.spec.ts`:

- a new database opens at the current schema version, with its stores and index;
- an older version upgrades in place and keeps its data, and the new index works;
- a database written by a newer schema is refused with a typed error and left unchanged;
- a transaction round trip stores, reads back, lists by kind and overwrites;
- a batch with one record that cannot be stored stores nothing;
- data survives a page reload;
- unsafe user IDs are refused;
- one user cannot read, list or write another user's records, and each user has a separate database (ENG-SEC-052);
- the product shell stores only the theme preference on the device, and nothing that looks like a credential (ENG-SEC-005).

## Correction after the first CI runs

The evidence above was produced on a machine that had the PrimeNG license key. In CI the key was not set, and from milestone M8 on the `e2e` job failed: every product test reported a blocked inline style attribute (`style-src-attr`), 184 times in one run. The cause is PrimeNG's "Invalid PrimeUI License" banner, which only an unlicensed build shows, and which uses inline `style` attributes. Rebuilding locally without the key reproduced it (73 failed). The dispositions stand for a licensed build, which is the only kind deployed. The suite now requires the key and stops early with one message when it is missing.

## What this does not show

- **Components not listed above.** Each needs the same verification before first use (ENG-NG-051). Date pickers, multi-selects, trees, file upload, the editor and the charts were not tested.
- **Real devices.** The browsers are the ones Playwright ships, on one macOS machine and on the Linux CI runner. Safari on a Mac or iPhone, Windows, and Android Chrome were not run.
- **The deployed headers.** The suite sends the CSP from a test server. The real headers come from Amplify Hosting in a later milestone, and the suite should run against them then.
- **WebKit keyboard tests on macOS.** Three keyboard tests are skipped in WebKit on macOS, because Safari on a Mac does not Tab to links and buttons unless a system setting is on. They passed in WebKit on Linux in the CI run.
- **Firefox and reconnection.** In Playwright's Firefox, a page that loaded while offline sees `navigator.onLine` return to true without an `online` event. The app listens for the event, as the specification describes, so reconnection is tested in a document that stayed open.
- **Screen readers and WCAG 2.2 AA.** Axe finds part of the problems. Manual testing with assistive technology and expert review are still needed.
- **Reduced motion for PrimeNG overlays.** The product shell honors it. PrimeNG overlay animations were not tested against `prefers-reduced-motion`. That is open for the wrapper work (ENG-A11Y-009).
