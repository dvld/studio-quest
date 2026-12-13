# Phase 04 Scaffold Tasks

Status: approved. Each milestone is one branch, one pull request squashed into `staging`, and a stop for review. Branch names use the `feature/` prefix (ADR-0028). Promotion to `master` happens once, after M11. Commands run on Node 24.22.3.

## Task M0: Preparation

- **Branch:** `feature/phase-04-m0-spec`
- **Objective:** start from a clean, current `staging` with the decisions and the spec recorded.
- **Covers:** ENG-DOC-004, ENG-DOC-006
- **Files:** `.kiro/specs/phase-04-scaffold/{requirements,design,tasks}.md`
- **Tests:** the documentation checker passes.
- **Done when:** the working tree is clean, `node --version` is 24.22.3, `staging` contains ADR-0028, and the spec cites the engineering rules it covers.

## Task M1: Workspace, tooling baseline and minimal CI

- **Branch:** `feature/phase-04-m1-workspace-tooling`
- **Objective:** a root that installs and checks itself, with CI that guards every later milestone.
- **Covers:** ENG-TS-001, ENG-TS-002, ENG-TS-050, ENG-TS-051, ENG-TS-054, ENG-GIT-010, ENG-GIT-011, ENG-GIT-018, ENG-GIT-021, ENG-DOC-001, ENG-DOC-006, ENG-DOC-010, ENG-SEC-013, ENG-SEC-020, ENG-SEC-021
- **Files:** `package.json`, `package-lock.json`, `.nvmrc`, `.npmrc`, `.gitignore`, `.editorconfig`, `.prettierrc.json`, `.prettierignore`, `tsconfig.base.json`, `LICENSE` (Main Quest Music LLC, 2026, all rights reserved), `README.md`, `.github/workflows/ci.yml`, `.github/PULL_REQUEST_TEMPLATE.md`; formatting of `tools/docs-check`
- **Packages:** typescript 6.0.3, prettier 3.10.1, @types/node 24.19.2
- **Details:** `tsconfig.base.json` carries every ENG-TS-001 flag. Prettier ignores `docs/**/*.md` and `.kiro/**`. The first `ci.yml` has jobs `docs`, `format`, `pr-title`, `branch-name` and `audit`, with actions pinned to SHAs.
- **Tests:** CI on its own pull request; a pull request from a `docs/x` branch fails the branch name check; installing under Node 22 fails because of `engine-strict`.
- **Done when:** `npm ci` passes, `npm ls typescript` shows only 6.0.3, `npm run format:check` and `npm run docs` pass, and CI is green.

## Task M2: Angular application running locally

- **Branch:** `feature/phase-04-m2-angular-app`
- **Objective:** `apps/web` builds, serves and tests, zoneless and strict, without UI libraries.
- **Covers:** ENG-NG-001 to ENG-NG-006 (configuration), ENG-NG-002, ENG-TS-001
- **Method:** generate with the pinned CLI in a temporary directory outside the repository, review every generated file, then copy and adapt. CLI flags are confirmed from the 22.2.7 help first.
- **Files:** `apps/web/{package.json,angular.json,tsconfig*.json,README.md,public/*,src/index.html,src/main.ts,src/styles.css,src/app/app.ts,app.config.ts,app.routes.ts}`; root scripts `start`, `build`, `test:web`
- **Packages:** the Angular packages in `design.md`, rxjs, tslib, vitest, jsdom
- **Tests:** a root component unit test; production build.
- **Done when:** the app serves at `http://localhost:4200`, `ng build` and `ng test` pass, and `window.Zone` is undefined in the browser.

## Task M3: Domain libraries, boundaries and tests

- **Branch:** `feature/phase-04-m3-domain-libraries`
- **Objective:** ten libraries with minimal public APIs, an enforced dependency matrix, and a working library test and type-check loop.
- **Covers:** ENG-ARC-001 to ENG-ARC-004, ENG-ARC-007, ENG-TS-003, ENG-TS-019, ENG-TS-020, ENG-TS-030, ENG-TST-004, ENG-TST-009, ENG-TS-012 (pattern)
- **Files:** `libs/<module>/**` for the ten modules, root `tsconfig.json`, `vitest.config.ts`, `tools/arch-check/**`
- **Packages:** @vitest/coverage-v8, vite, valibot (after the measurement against zod)
- **Tests:** a spec per library; fixture tests proving a library importing `@angular/core`, a deep import, a cycle and a forbidden global are each rejected; an app import of a library.
- **Done when:** `tsc -b` passes, `npm test` runs ten library projects with at least 90% coverage each, `arch-check` passes, and the validation package ADR is written.

## Task M4: Linting, formatting and static enforcement

- **Branch:** `feature/phase-04-m4-lint-gates`
- **Objective:** every "Active" rule that can run now fails the build when broken.
- **Covers:** the 51 Active rules in `requirements.md`
- **Files:** `eslint.config.mjs`, `tools/rule-coverage/**`, `ci.yml` jobs `lint`, `typecheck`, `architecture`, npm scripts `lint`, `typecheck`, `arch`, `verify`
- **Packages:** eslint 10.14.0, @eslint/js 10.0.1, typescript-eslint 8.72.2, angular-eslint 22.6.0, globals 17.14.0
- **Tests:** a fixture suite showing each restricted import, global, property and syntax rule fires; the rule coverage script runs in warning mode.
- **Done when:** `npm run lint` is clean, CI lint takes under 3 minutes, and each Active rule maps to a configured rule.

## Task M5: Tailwind CSS 4 and PrimeNG 22

- **Branch:** `feature/phase-04-m5-tailwind-primeng`
- **Objective:** both libraries work together with a documented CSS layer order and a dark and light theme.
- **Needs from the owner:** the PrimeNG license key placed in `apps/web/.env.local`.
- **Covers:** ENG-NG-050 to ENG-NG-055 (configuration), ENG-SEC-034
- **Files:** `apps/web/.postcssrc.json`, `src/styles.css`, `src/app/app.config.ts`, `src/app/core/theme/*`, `tools/write-runtime-config.mjs`, `apps/web/.env.example`
- **Packages:** tailwindcss, @tailwindcss/postcss, postcss, tailwindcss-primeui, primeng, @primeuix/themes, @angular/cdk
- **Tests:** production build with CSS size recorded; a Tailwind utility overrides a PrimeNG default without `!important`; light and dark switch.
- **Done when:** the above pass and any workaround is documented. If the combination is incompatible, alternatives are presented to the owner before any change.

## Task M6: Application shell

- **Branch:** `feature/phase-04-m6-app-shell`
- **Objective:** a minimal, accessible, responsive shell. No product features.
- **Covers:** ENG-A11Y-001, ENG-A11Y-002, ENG-A11Y-012, ENG-NG-020 to ENG-NG-025, ENG-NG-030 to ENG-NG-032, ENG-SEC-031
- **Files:** `src/app/core/shell/*`, `core/theme/theme.service.ts`, `core/errors/app-error-handler.ts`, `core/notifications/notification.service.ts`, `features/{dashboard,placeholder,not-found}/*`, route files, wordmark SVG
- **Tests:** component tests for the theme service, error handler and navigation configuration.
- **Done when:** the shell works from 320 px to 1440 px, navigation works by keyboard, a thrown error shows a notification and a log entry without personal data, and the theme persists.

## Task M7: Playwright, e2e smoke and the PWA shell

- **Branch:** `feature/phase-04-m7-e2e-pwa`
- **Objective:** a real-browser test loop against the production build, plus an installable offline-capable shell.
- **Covers:** ENG-TST-023, ENG-TST-024, ENG-A11Y-002, ENG-A11Y-009, ENG-A11Y-012, ENG-A11Y-019, ENG-NG-002, ENG-NG-063
- **Files:** `playwright.config.ts`, `tests/e2e/{smoke,a11y}.spec.ts`, `tests/e2e/support/serve-dist.mjs`, `tests/e2e/tsconfig.json`, `apps/web/ngsw-config.json`, manifest, service worker registration, the update service
- **Packages:** @playwright/test 1.65.0, @axe-core/playwright 4.14.0, @angular/service-worker 22.2.6
- **Tests:** shell, navigation, 404, theme persistence, axe in both themes, 320 px reflow, reduced motion, title, `lang` and landmarks, service worker registration, offline reload of the shell.
- **Done when:** `npm run e2e` passes locally in Chromium, the CI job passes, and failure traces are uploaded.

## Task M8: Compatibility validation suite and evidence

- **Branch:** `feature/phase-04-m8-compatibility`
- **Objective:** evidence-backed dispositions for R-01, R-04 and R-05, and a minimal IndexedDB adapter proof.
- **Covers:** ENG-NG-051, ENG-NG-054, ENG-SEC-033, ENG-TS-001, ENG-SEC-005, ENG-SEC-052
- **Files:** `apps/web/src/validation/*` (compiled only in a `validation` build configuration), `apps/web/src/app/core/adapters/indexeddb/*`, `tests/e2e/validation/*`, `docs/architecture/compatibility-validation.md`, risk register and ADR updates
- **Packages:** idb 8.0.4
- **Tests:** every case in `design.md` for R-01, R-04 and R-05 in Chromium, Firefox and WebKit; IndexedDB open, versioned upgrade, transaction round trip, and account isolation.
- **Done when:** each case passes, or the failure is documented with the approved fallback, and the evidence document lists browser versions, commit SHA, CI run link and result per case.

## Task M9: Amplify Gen 2 backend foundation (local code only)

- **Branch:** `feature/phase-04-m9-amplify-backend`
- **Objective:** the backend structure exists and type-checks. It is not synthesized against AWS and not deployed.
- **Covers:** ENG-BE-040 to ENG-BE-043 (conventions), ENG-SEC-011
- **Files:** `amplify/{package.json,tsconfig.json,README.md,backend.ts,auth/resource.ts,data/resource.ts,functions/_template/*}`, `docs/development/environments.md`
- **Packages:** @aws-amplify/backend, @aws-amplify/backend-cli, aws-cdk-lib, constructs
- **Tests:** type-check and lint for the package. No `ampx` command. No AWS credentials.
- **Done when:** the above pass and `amplify_outputs.json` is confirmed ignored by git.

## Task M10: Full CI, hosting drafts and repository hygiene

- **Branch:** `feature/phase-04-m10-ci-hosting-drafts`
- **Objective:** the complete pull request validation workflow and the draft hosting files.
- **Covers:** ENG-GIT-021, ENG-SEC-013, ENG-SEC-020, ENG-SEC-021, ENG-TST-009
- **Files:** `.github/workflows/ci.yml` (final), `amplify.yml` (frontend-only), `customHttp.yml` (header profile from M8), `docs/development/repository-settings.md`
- **Tests:** all jobs pass on a test pull request; a deliberately broken pull request fails the right job.
- **Done when:** the required check names are final and listed for gate G4.

## Task M11: Close-out

- **Branch:** `feature/phase-04-m11-closeout`
- **Objective:** documentation and evidence match reality.
- **Files:** `docs/development/enforcement-status.md`, `docs/architecture/compatibility-validation.md` (final), risk register, decision register, architecture README index, steering (`tech.md`, `structure.md`), constitution open items, ADRs from 0029, root `README.md`, and the documentation checker updated for the new documents
- **Tests:** the full verification run and the final checklist in `design.md`.
- **Done when:** every checklist item has evidence, and a promotion pull request from `staging` into `master` is ready.

## Close-out record

Evidence for the final acceptance checklist in `design.md`, recorded in milestone M11 on 2026-11-15. CI references are runs of `.github/workflows/ci.yml` on `staging`. The last green run before M11 is run 43680021115 (every job passed, 149 browser tests).

| # | Item | Result | Evidence |
|---|---|---|---|
| 1 | The application runs locally at `http://localhost:4200` and shows the shell | Met | `ng serve` answered 200 on `/` and `/projects`; Chromium rendered the title "Dashboard · StudioQuest", the heading and all six navigation links, with no console error and no license banner |
| 2 | The approved structure exists | Met | Ten libraries in `libs/`, `apps/web`, `amplify`, `tests/e2e`, `tools`, `.github/workflows`; `tools/arch-check` fails on an unknown or missing library |
| 3 | Library boundaries are enforced and negative fixtures prove violations fail | Met | `tools/arch-check` with 24 tests on violating temporary repositories; ESLint fixtures in `tools/lint-fixtures` (M3, M4) |
| 4 | Tailwind 4 and PrimeNG 22 work together, with any workaround documented | Met | One layer order checked in source, build and browser (`tools/css-check`, `tests/e2e/styles.spec.ts`); workarounds and wrapper requirements in ADR-0032 and ADR-0036 |
| 5 | Zoneless behavior is verified in three browsers | Met | Compatibility suite in Chromium, Firefox and WebKit in CI, [run 49066823433](https://github.com/dvld/studio-quest/actions/runs/49066823433) on `master`: 447 passed, none skipped (`docs/architecture/evidence/phase-04-compatibility-results.md`); Chromium on every pull request |
| 6 | Strict TypeScript checks pass in every project, with any exception recorded by ADR | Met | `npm run typecheck` and `tools/compat-check`; no exception was needed (R-01 closed) |
| 7 | ESLint and Prettier pass | Met | `lint` and `format` jobs green in CI |
| 8 | Vitest passes for all libraries and the application, with coverage thresholds met | Met | `unit` job green; 90 percent per-library thresholds, proven to fail when raised (M3) |
| 9 | A Playwright smoke test and an axe accessibility test pass | Met | `e2e` job green in CI, 149 tests including axe in both themes |
| 10 | The Amplify Gen 2 structure exists and type-checks, and no `ampx` command was run | Met | `tsc -p amplify/tsconfig.json` and `tools/amplify-check`; no `ampx` command was run in roadmap phase 04 |
| 11 | CI passes on a pull request with no AWS credentials, and the required check names are final | Met | Twelve checks, listed in `docs/development/repository-settings.md`; `tools/ci-check` refuses AWS credentials and renamed jobs. GitHub Free cannot enforce them, so they gate merging by convention (ADR-0039) |
| 12 | The documentation checker, traceability validation and architecture checks pass | Met | `docs` and `architecture` jobs green in CI |
| 13 | Environment and secret-management conventions are documented | Met | `docs/development/environments.md`, `docs/development/repository-settings.md`, ADR-0039 |
| 14 | R-01, R-04 and R-05 have evidence-backed dispositions; R-02 and R-03 per gates | Met | R-01 Closed, R-04 Mitigated, R-05 Mitigated with profile P3 accepted (ADR-0037, decided after the close-out). R-02 and R-03 Unverified: gates G2 and G3 were not run |
| 15 | `docs/development/enforcement-status.md` classifies all 109 automated rules | Met | Active 56, Validation 1, Harness 18, Convention 1, Later 33; the documentation checker fails if a rule is missing or miscounted |
| 16 | No unapproved package is installed and no AWS resource was created or changed | Met | Every direct dependency matches the package table in `design.md`. Recorded deviations: `playwright-core` pinned at the root to keep one copy (ADR-0035), the Amplify packages as development dependencies (ADR-0038), the `minimatch` override (ADR-0033). No AWS command was run |
| 17 | The risk register, decision register and ADRs are updated | Met | R-23, R-63, R-66 and R-67 closed, R-26 updated; decision register D3 and D13 updated; ADR-0029 to ADR-0039 written |

After the promotion, the three-browser CI run was started on `master` and passed ([run 49066823433](https://github.com/dvld/studio-quest/actions/runs/49066823433)). Its record replaced the local one in `docs/architecture/evidence`.

Not done in roadmap phase 04, by design or by decision:

- Gate G2 (the frontend hosting app) and gate G3 (the developer sandbox and the Node 24 Lambda) were not run during this roadmap phase. Gate G2 was verified afterwards, on 2026-12-13: R-02 and R-05 are Closed (see `docs/development/environments.md`). Gate G3 belongs to roadmap phase 05.
