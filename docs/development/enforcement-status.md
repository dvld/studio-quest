# Enforcement Status

Status: roadmap phase 04, milestone M11. Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md).

This table classifies every engineering rule that carries an automated tag (`ci`, `test` or `lint`) by how it is enforced at the end of roadmap phase 04. The 109 rules tagged `review` only are enforced by code review and are not listed. The documentation checker fails when a rule is missing here, listed twice, listed without an automated tag, or given a status not defined below, and when the counts line is wrong.

| Status | Meaning |
|---|---|
| Active | A configured check fails the build when the rule is broken, and a test or fixture proves the check fires |
| Validation | Exercised by the compatibility validation suite, which runs on every pull request |
| Harness | The tool and the first tests exist. Coverage grows with the features that the rule is about |
| Convention | No tool can enforce it on the current GitHub plan. Enforced by the owner, with the help of a local hook (ADR-0039) |
| Later | Needs feature code that does not exist yet |

Counts: Active 56, Validation 1, Harness 18, Convention 1, Later 33. Total 109.

Changes from the roadmap phase 04 plan: the four rules planned as **Settings** became three Active rules (ENG-SEC-010, ENG-BE-050, ENG-DOC-009, the secret scan) and one Convention rule (ENG-GIT-001), because GitHub Free offers neither branch protection nor secret scanning for this repository (ADR-0039). ENG-NG-054 and ENG-SEC-033 became Active, and ENG-A11Y-004, ENG-A11Y-005, ENG-A11Y-020, ENG-SEC-005, ENG-SEC-040, ENG-SEC-051 and ENG-SEC-052 moved from Later to Harness, because their first tests were written.

| Rule | Tag | Status | How it is enforced |
|---|---|---|---|
| ENG-A11Y-001 | lint, review | Active | angular-eslint template accessibility rules; ESLint, proven by `tools/lint-fixtures` |
| ENG-A11Y-002 | test, review | Harness | Playwright keyboard tests in `tests/e2e/a11y.spec.ts` (tab order, skip link, focus indicator); feature screens later |
| ENG-A11Y-004 | test | Harness | Dialog, drawer and confirm dialog focus tests in `tests/e2e/validation/overlays.spec.ts`; the recovery prompt is feature work |
| ENG-A11Y-005 | test | Harness | Live region tests for notifications and connectivity (`shell.spec.ts`, `online-status.service.spec.ts`); sync and timer states later |
| ENG-A11Y-006 | test, review | Later | Needs the timer |
| ENG-A11Y-007 | test | Harness | axe `color-contrast` on the shell in both themes; the token contrast check comes with the design system |
| ENG-A11Y-008 | review, test | Later | Needs sync status, task state and conflict UI |
| ENG-A11Y-009 | review, test | Harness | Reduced-motion test in `tests/e2e/a11y.spec.ts`; PrimeNG overlay animations not yet covered |
| ENG-A11Y-011 | test | Later | Needs task and workflow phase reordering |
| ENG-A11Y-012 | test | Harness | Reflow at 320, 768 and 1440 px, 200 percent text, target size (`tests/e2e/a11y.spec.ts`) |
| ENG-A11Y-013 | test, review | Later | Needs product forms; the validation form proves the pattern |
| ENG-A11Y-015 | test | Later | Needs offline editing |
| ENG-A11Y-016 | test | Later | Needs the conflict compare view |
| ENG-A11Y-017 | review, test | Later | Needs analytics |
| ENG-A11Y-019 | test | Harness | Title, language, landmarks and focus after navigation (`tests/e2e/smoke.spec.ts`) |
| ENG-A11Y-020 | test | Harness | Offline and update states announced and operable (`pwa.spec.ts`, `shell.spec.ts`); install prompt not tested |
| ENG-A11Y-021 | test, review | Later | Needs time corrections |
| ENG-NG-001 | lint | Active | angular-eslint `prefer-standalone`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-002 | ci | Active | zone.js import, dependency and config refused by `tools/arch-check` and ESLint; `Zone` absence asserted in unit and browser tests |
| ENG-NG-003 | lint | Active | angular-eslint `prefer-on-push-component-change-detection`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-004 | lint | Active | angular-eslint `prefer-inject`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-005 | lint | Active | angular-eslint `prefer-signals`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-006 | lint | Active | angular-eslint `prefer-control-flow`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-022 | lint | Active | `no-restricted-imports` per feature; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-024 | review, lint | Active | `no-restricted-imports` for adapters and persistence in UI code; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-025 | lint | Active | `no-restricted-imports` and `no-restricted-globals` in features and shared; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-030 | lint | Active | local rule `studioquest/template-signal-reads-only`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-031 | lint | Active | angular-eslint template accessibility rules; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-032 | lint | Active | `click-events-have-key-events`, `interactive-supports-focus`; ESLint, proven by `tools/lint-fixtures` |
| ENG-NG-051 | test, review | Validation | The compatibility suite (`tests/e2e/validation`) runs on every pull request in Chromium; each new component is added to it before first use |
| ENG-NG-054 | test | Active | Layer order checked in source and build by `tools/css-check`, and in a real browser by `tests/e2e/styles.spec.ts` |
| ENG-NG-061 | test | Later | Needs the sync status service |
| ENG-NG-062 | test | Later | Needs offline-capable actions |
| ENG-NG-064 | test | Later | Needs the timer |
| ENG-ARC-001 | lint, ci | Active | ESLint per library and for the app and backend; `tools/arch-check` against the matrix; `tsc -b` references |
| ENG-ARC-002 | lint | Active | ESLint and `tools/arch-check`; ESLint, proven by `tools/lint-fixtures` |
| ENG-ARC-003 | ci | Active | `tsc -b` and the cycle check in `tools/arch-check` |
| ENG-ARC-004 | lint | Active | deep-path patterns in ESLint and `tools/arch-check`; ESLint, proven by `tools/lint-fixtures` |
| ENG-ARC-005 | lint, review | Active | ESLint adapter boundaries; ESLint, proven by `tools/lint-fixtures` |
| ENG-ARC-007 | test | Harness | shared-kernel fakes for `Clock`, `IdGenerator`, `Logger`, and app test ports; each new port adds its fake |
| ENG-ARC-008 | test, review | Later | Needs the sync engine |
| ENG-ARC-012 | review, test | Later | Needs configurable rules (rulesets, limits, recovery trigger) |
| ENG-ARC-013 | test | Later | Needs domain entities |
| ENG-BE-001 | test, review | Later | Needs the real data schema (Phase 06) and a deployed backend |
| ENG-BE-002 | test | Later | Needs a deployed backend |
| ENG-BE-004 | test | Later | Needs backend boundaries |
| ENG-BE-005 | test | Later | Needs the sync engine and backend |
| ENG-BE-006 | test | Later | Needs versioned entities |
| ENG-BE-007 | test, review | Later | Needs the real data schema (Phase 06) |
| ENG-BE-008 | test | Later | Needs timer events on the backend |
| ENG-BE-022 | test | Later | Needs analytics queries |
| ENG-BE-023 | test | Later | Needs entitlement counters |
| ENG-BE-024 | test | Later | Needs the active timer rule |
| ENG-BE-010 | test | Later | Needs backend operations |
| ENG-BE-011 | test | Later | Needs backend operations |
| ENG-BE-012 | test | Later | Needs timer events on the backend |
| ENG-BE-050 | review, ci | Active | The `secrets` CI job and the pre-push hook (`tools/secret-scan`, ADR-0039); `tools/amplify-check` refuses literals and `process.env` in backend definitions |
| ENG-BE-052 | review, test | Later | Needs backend logging |
| ENG-DOC-001 | review, ci | Active | Terminology check in `tools/docs-check` (`docs` job) |
| ENG-DOC-006 | ci | Active | Traceability checks in `tools/docs-check` (`docs` job) |
| ENG-DOC-009 | ci, review | Active | The `secrets` CI job (`tools/secret-scan`) |
| ENG-DOC-010 | ci | Active | Link check in `tools/docs-check` (`docs` job) |
| ENG-GIT-001 | review, ci | Convention | No branch protection on GitHub Free (ADR-0039): CI on every pull request, merge only when green, the pre-push hook refuses pushes to `master` and `staging` |
| ENG-GIT-010 | ci | Active | `pr-title` job, proven by probe PR #6 |
| ENG-GIT-011 | ci | Active | `pr-title` job, proven by probe PR #6 |
| ENG-GIT-018 | ci | Active | `branch-name` job, proven by probe PR #6 |
| ENG-GIT-021 | ci | Active | `tools/ci-check` (Node from `.nvmrc`, `npm ci`, npm cache) |
| ENG-SEC-001 | test | Later | Needs a deployed backend |
| ENG-SEC-002 | test | Later | Needs a deployed backend |
| ENG-SEC-005 | review, test | Harness | Storage inspection test in `tests/e2e/smoke.spec.ts`; extends to Amplify Auth sessions with authentication |
| ENG-SEC-010 | ci | Active | The `secrets` CI job and the pre-push hook (`tools/secret-scan`, ADR-0039) |
| ENG-SEC-013 | review, ci | Active | `tools/ci-check` workflow lint |
| ENG-SEC-020 | ci | Active | `audit` job |
| ENG-SEC-021 | ci, review | Active | `npm ci` in every job, enforced by `tools/ci-check`; install scripts reviewed per milestone |
| ENG-SEC-030 | test | Later | Needs boundaries with untrusted input |
| ENG-SEC-031 | lint | Active | `no-restricted-properties` for `bypassSecurityTrust*`; ESLint, proven by `tools/lint-fixtures` |
| ENG-SEC-033 | test | Active | Header check in `tests/e2e/smoke.spec.ts` against the deployed header set; CSP profiles counted in `tests/e2e/validation/csp.spec.ts` |
| ENG-SEC-040 | test, review | Harness | Redaction tests for the app error handler (`app-error-handler.spec.ts`, smoke test); backend logs later |
| ENG-SEC-042 | test | Later | Needs the real data schema (Phase 06) |
| ENG-SEC-051 | review, test | Harness | Storage inspection test in `tests/e2e/smoke.spec.ts`; extends with authentication and local data |
| ENG-SEC-052 | test | Harness | Two-user isolation on the IndexedDB adapter proof (`tests/e2e/validation/indexeddb.spec.ts`); the real data layer later |
| ENG-SEC-053 | test | Later | Needs the sync engine |
| ENG-TST-003 | ci | Active | `tools/rule-coverage` in the `lint` job, in warning mode until the MVP exit criteria |
| ENG-TST-004 | test, review | Harness | Fake ports for clock, IDs and logging; end-to-end waits banned by ESLint (`waitForTimeout`) |
| ENG-TST-005 | lint | Active | `no-restricted-globals` in test files; ESLint, proven by `tools/lint-fixtures` |
| ENG-TST-009 | ci | Active | Vitest coverage thresholds per library (`unit` job) |
| ENG-TST-021 | test | Harness | All component tests run zoneless with no `fakeAsync`; no tool forbids it yet |
| ENG-TST-023 | test | Harness | axe in `tests/e2e/a11y.spec.ts` and on validation overlays; every new journey adds it |
| ENG-TST-024 | test | Harness | `waitForTimeout` banned by ESLint; `context.setOffline` used; Playwright clock not needed yet |
| ENG-TS-001 | ci | Active | `tsc` per project and `tools/compat-check` (every flag effective in every project) |
| ENG-TS-002 | ci | Active | `tools/arch-check` (`TSCONFIG_WEAKENED`) and `tools/compat-check` |
| ENG-TS-003 | ci | Active | `tsc -b` with references checked by `tools/arch-check` |
| ENG-TS-010 | lint | Active | typescript-eslint unsafe-any rules; `tools/compat-check` refuses `any`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-011 | lint | Active | typescript-eslint; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-014 | lint | Active | `switch-exhaustiveness-check`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-015 | lint | Active | `no-restricted-syntax` for enums; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-016 | lint, review | Active | `prefer-readonly`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-018 | lint | Active | `no-floating-promises`, `no-misused-promises`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-019 | review, test | Harness | Time types and unit tests in shared-kernel; timer rules later |
| ENG-TS-020 | lint | Active | ESLint and `tools/arch-check` forbidden globals; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-021 | lint | Active | `no-console` in libraries; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-030 | lint | Active | deep-path patterns; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-031 | lint | Active | `no-restricted-exports`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-032 | lint | Active | `consistent-type-imports`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-033 | lint | Active | `naming-convention` and the kebab-case file check in `tools/arch-check`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-042 | lint | Active | `no-warning-comments`; ESLint, proven by `tools/lint-fixtures` |
| ENG-TS-050 | ci | Active | `format` job |
| ENG-TS-051 | ci | Active | `save-exact` in `.npmrc`; `npm ci` fails when the lockfile disagrees |
| ENG-TS-054 | ci | Active | `engine-strict` in `.npmrc`; `npm ci` fails on an older Node |
