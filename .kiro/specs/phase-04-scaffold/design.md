# Phase 04 Scaffold Design

Status: approved. Terms are defined in `docs/product/glossary.md`. Versions below are exact pins read from the npm registry on 2026-11-12 together with their declared peer and engine ranges. Whether they work together is tested milestone by milestone. A peer conflict stops the milestone and is reported.

## Repository structure and workspaces

```
.github/{workflows/ci.yml, PULL_REQUEST_TEMPLATE.md}
.kiro/{specs/phase-04-scaffold, steering}
amplify/                  backend skeleton (local code only, never deployed in Phase 04)
apps/web/                 Angular application
libs/<module>/            shared-kernel, identity, entitlements, projects, knowledge,
                          sync, time-tracking, workflow-engine, estimation-engine, analytics
tests/e2e/                Playwright tests and a small static server
tools/{docs-check, arch-check, rule-coverage, write-runtime-config.mjs}
docs/                     existing, plus the additions listed in tasks.md
```

Workspaces: `apps/*`, `libs/*`, `amplify`. Package names: `@studioquest/web`, `@studioquest/<module>`, `@studioquest/amplify`. No Nx and no Turborepo. Root `package.json` is `private`, licensed `UNLICENSED`, with `engines.node` set to `>=24.15.0`. `.nvmrc` contains `24.22.3`. `.npmrc` sets `save-exact=true` and `engine-strict=true`.

## Libraries

Each library is a private workspace package whose `exports` point at `src/index.ts` (source-only, D-07), with a single public entry point (ENG-TS-030). `tsconfig.base.json` maps `@studioquest/<module>` to the same file through `paths`. Each `tsconfig.json` is composite with project references that match the approved dependency matrix (ADR-0016). Libraries have no runtime dependencies except the validation package where used, and import no Angular, AWS, `idb` or browser-only API.

Contents are interface-level only: ports, branded types, result type, literal union types and in-memory fakes of ports, plus one schema-based parse helper in `shared-kernel`. No state machines and no business functions. Each library has one or two source files, a README and a spec. `estimation-engine` imports one type from `workflow-engine`, and `analytics` imports one type from each of `time-tracking`, `estimation-engine` and `workflow-engine`, to exercise the allowed edges.

`tools/arch-check` (dependency-free Node) verifies: the matrix equals `docs/architecture/domain-modules.md`; each library lists only allowed workspace dependencies and no forbidden package; each `tsconfig` references exactly the allowed libraries and extends the base without weakening it; no deep imports; no forbidden globals or direct clock and random calls in `libs/**`; `zone.js` is absent from the application.

## Application

Angular 22 with standalone components, signals and zoneless change detection (`provideZonelessChangeDetection()`), lazy-loaded feature routes, strict templates, and no `zone.js`. File naming follows the Angular 22 CLI defaults found in M2 and is recorded in an ADR. The `@angular/build:unit-test` builder runs Vitest with jsdom.

Application layout follows ENG-NG-020: `core/` (shell, theme, errors, notifications, config, `adapters/indexeddb`), `shared/ui/`, and `features/` (dashboard, placeholder, not-found). The first UI is a shell with branding, navigation (Dashboard, Projects, Workflows, Timer, Analytics, Settings, where all but Dashboard open one generic "not available yet" page), a main area, a responsive layout, a theme toggle and a placeholder dashboard.

Dark mode is the default, with light supported (D-09). The preference is stored in one device-level `localStorage` key. Design tokens are CSS variables defined in one place. A global error handler logs without personal data and shows a notification.

Tailwind CSS 4 is integrated through PostCSS and the CSS-first import. The PrimeNG CSS layer sits after Tailwind's theme and base layers and before utilities. PrimeNG's own reset stays off. A shared class selector drives both PrimeNG's `darkModeSelector` and the Tailwind `dark` variant. No `!important` and no deep selectors (ENG-NG-052). Any workaround is documented with its reason.

PWA: the Angular service worker caches the application shell and static assets only, never API responses or user data (ADR-0026, ENG-NG-063). The update service exposes a signal and never reloads by itself.

## Backend skeleton

`amplify/backend.ts` calls `defineBackend({ auth, data })`. `auth/resource.ts` defines email sign-in. Optional TOTP multi-factor is included only if the typed API supports it, and a 12-character password policy only after its API is read from the typings, both marked provisional (ADR-0019). `data/resource.ts` holds a one-model placeholder schema with owner authorization that is never deployed and is replaced in roadmap phase 06. `functions/_template` shows `defineFunction` with `runtime: 24`, explicit memory, timeout and log retention, and is **not** imported by `backend.ts` until gate G3. Secrets use Amplify `secret()`. `amplify_outputs.json` and `.env*` are gitignored. Testing is type-check and lint. A local CDK synth test is investigated and used only if it runs without AWS credentials.

No `ampx` command is run in Phase 04. Writing files under `amplify/` is local code and is not provisioning.

## Package versions

| Package | Version | Where |
|---|---|---|
| typescript | 6.0.3 | root |
| @angular/core, common, compiler, forms, platform-browser, router | 22.2.6 | apps/web |
| @angular/compiler-cli | 22.2.6 | apps/web (dev) |
| @angular/cli, @angular/build | 22.2.7 | apps/web (dev) |
| @angular/cdk | 22.2.7 | apps/web |
| @angular/service-worker | 22.2.6 | apps/web |
| rxjs, tslib | 7.8.2, 2.9.1 | apps/web |
| tailwindcss, @tailwindcss/postcss | 4.3.5 | apps/web |
| postcss | 8.5.32 | apps/web |
| tailwindcss-primeui | 0.6.1 | apps/web |
| primeng | 22.1.5 | apps/web |
| @primeuix/themes | 3.1.1 | apps/web |
| idb | 8.0.4 | apps/web |
| vitest, @vitest/coverage-v8 | 5.1.0 | root |
| jsdom | 31.0.0 | root |
| vite | 8.3.5 (confirmed against `npm ls vite`) | root |
| @playwright/test | 1.65.0 | root |
| @axe-core/playwright | 4.14.0 | root |
| eslint | 10.14.0 | root |
| @eslint/js | 10.0.1 | root |
| typescript-eslint | 8.72.2 | root |
| angular-eslint | 22.6.0 | root |
| globals | 17.14.0 | root |
| prettier | 3.10.1 | root |
| @types/node | 24.19.2 | root |
| valibot | 1.5.0 (provisional, D-06) | shared-kernel |
| @aws-amplify/backend | 1.25.1 | amplify |
| @aws-amplify/backend-cli | 1.10.0 | amplify (dev) |
| aws-cdk-lib, constructs | 2.276.0, 10.8.1 | amplify |

`zone.js` is not installed. `aws-amplify` (client) is deferred to the authentication roadmap phase. `fake-indexeddb` and any boundary lint plugin are not added. If ESLint 10 does not work with the plugins, ESLint 9.x is the fallback.

## Installation strategy

Every install names an exact version, runs from the repository root with a workspace flag, and is preceded by `npm view <pkg>@<version> peerDependencies engines`. After each install: `npm ls --all` for duplicate Angular, TypeScript, Vite or Vitest copies, `npm audit`, and a review of packages with install scripts. Each milestone installs only what it needs and commits the lockfile. `--force` and `--legacy-peer-deps` are never used, and `overrides` need an ADR. Playwright browsers are downloaded by `npx playwright install` and never committed. All commands run on Node 24.22.3.

## PrimeNG license key handling

The key is not secret under the license but must not be published. Local: `apps/web/.env.local` (gitignored) with `PRIMENG_LICENSE_KEY`. CI and Amplify: a GitHub repository variable and an Amplify environment variable. `tools/write-runtime-config.mjs` reads the variable and writes a gitignored generated TypeScript file imported by `providePrimeNG`. Without a key it writes an empty value and development shows the license notice. The exact PrimeNG option name is read from the typings in M5.

## Compatibility validation

Evidence standard: a risk is Verified only when an automated test or a recorded build produced the result in the named environment, with a commit SHA and a CI run or log reference. Package metadata, documentation and "it compiles" never count.

| Risk | Method | Acceptance | Fallback | Needs AWS |
|---|---|---|---|---|
| R-01 strict TypeScript flags | Apply every ENG-TS-001 flag plus `strictTemplates`; compile libraries, then the app with PrimeNG, then a validation set of PrimeNG components | `tsc --noEmit` per project and a production `ng build` pass with all flags and no `any` or `@ts-expect-error` | Per-flag exception in `apps/web` only, by ADR, plus wrapper types. Libraries stay strict | No |
| R-02 Hosting Node 24 image | Frontend-only Amplify Hosting build prints `node --version` and builds | Log shows 24.22.x (at least 24.15.0) and the build passes under `engine-strict` | `nvm` in build commands; custom image (needs approval); Node 22.22.3 or later (ADR); build in GitHub Actions (ADR) | Yes, gate G2 |
| R-03 Node 24 Lambda in us-east-2 | Documentation pre-check now. Deploy and invoke a trivial function with `runtime: 24` in a sandbox | Deploy succeeds and the invocation reports a `v24` version | `nodejs22.x` by ADR | Yes, gate G3 |
| R-04 PrimeNG zoneless | Playwright on the production build in Chromium, Firefox and WebKit. Assert `window.Zone` is undefined and `zone.js` is absent from the bundle. Cases: button, input and select updating signals; reactive form with synchronous and asynchronous validators; dialog (focus trap, Escape, focus return); menu and popup menu; toast from an asynchronous callback; table sort and pagination; tabs; drawer; tooltip; confirm dialog; theme toggle; values changed by timers, `fetch` and RxJS with no manual change detection | Every case passes in all three browsers with no console errors, no `ExpressionChangedAfterItHasBeenChecked` and no manual `markForCheck`; axe and keyboard checks pass for dialogs and menus | Wrapper in `shared/ui` updating signals explicitly; replace the component; if broadly incompatible, present alternatives before changing the approved architecture | No |
| R-05 PrimeNG styles and CSP | Run the validation suite on the production build with three header profiles, counting `securitypolicyviolation` events: P0 none; P1 `script-src 'self'` and `style-src 'self'`; P2 `script-src 'self'` and `style-src 'self' 'unsafe-inline'`. Other directives: `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`, `form-action 'self'`, `worker-src 'self'`, `manifest-src 'self'`, and `connect-src` for the Cognito and AppSync hosts in us-east-2 | The chosen profile produces zero violations across the suite, with no inline scripts and no inline critical CSS in the build | If only P2 works, an ADR accepting relaxed `style-src` (needs owner approval then). Investigate build-time extraction of the PrimeNG theme. A per-request nonce is not possible with static Amplify headers | Local part no; header delivery yes (G2) |

Expected, not verified: P1 fails because Angular component styles and PrimeNG styles are inserted at run time, and P2 passes.

Also validated: the PrimeNG license notice with and without a key; a documentation snapshot of Cognito tiers and pricing (documentation evidence only, real checks in the offline spike); the Angular service worker offline shell in three browsers; source-only library resolution (Angular and Vitest in M3, Amplify in M9 after G3).

## CI

One workflow, `.github/workflows/ci.yml`, on pull requests into `staging` and `master` and on pushes to both. Jobs (stable names for required checks): `docs`, `format`, `lint`, `typecheck`, `architecture`, `unit`, `build`, `e2e`, `audit`, `pr-title`, `branch-name`. Rules: only official GitHub-maintained actions pinned to commit SHAs, `permissions: contents: read`, timeouts, concurrency that cancels superseded runs, Node from `.nvmrc`, `npm ci`, npm cache, no AWS credentials in any job, and no secret other than the public PrimeNG key variable. E2E runs Chromium on pull requests. Firefox and WebKit run on demand and once in M8. No scheduled runs. There is no deploy job: Amplify Hosting deploys later.

Branch protection is not available for this private repository on GitHub Free, and the owner keeps the free plan (ADR-0039). The listed checks run on every pull request and are merged on only when green, by convention. An opt-in pre-push hook refuses pushes to `master` and `staging` and scans for secrets, and the `secrets` job replaces GitHub secret scanning. No approving review is required (ADR-0015).

## AWS boundaries

All Phase 04 work is local. These actions need the matching gate and are not run otherwise: `ampx sandbox`, `ampx pipeline-deploy`, creating an Amplify Hosting app, and any console or CLI change in the AWS account.

| Gate | Scope | Status |
|---|---|---|
| G1 | AWS Budgets and cost alerts (no running resources). Owner creates them from a checklist | Approved |
| G2 | Amplify Hosting app on `staging` with a frontend-only build specification (no backend section, so Cognito, AppSync and DynamoDB are not created) | Approved to proceed after M10, with a separate go-ahead before the app is created |
| G3 | Developer sandbox in us-east-2 for the Node 24 Lambda and Cognito checks | Stays with the offline spike (Phase 05) |
| G4 | GitHub repository settings | Approved |

## Environment conventions

Region us-east-2. Developer sandbox, staging and production in one account (ADR-0006, ADR-0025). `staging` branch is staging and `master` is production. The environment name is in every resource name and tag. Secrets only through Amplify `secret()`. `amplify_outputs.json` and `.env*` are gitignored. Least-privilege IAM. No AppSync subscriptions and no unbounded scans. Budgets exist before an environment is deployed to. Documented in `docs/development/environments.md` (M9).

## Architecture decisions to record

ADRs numbered from 0029, assigned when written: PrimeNG 22 under the PrimeUI Community License; validation package selection; source-only workspace libraries and path mapping; Angular naming and project conventions; test support packages (jsdom, coverage, axe, IndexedDB test strategy); CSP outcome; TypeScript flag exceptions if needed; dark default theme and device-level theme storage.

## Final acceptance checklist

1. The Angular application runs locally at `http://localhost:4200` and shows the shell.
2. The approved structure exists: ten libraries, `apps/web`, `amplify`, `tests/e2e`, `tools`, `.github/workflows`.
3. Library boundaries are enforced and negative fixtures prove violations fail.
4. Tailwind 4 and PrimeNG 22 work together, with any workaround documented.
5. Zoneless behavior is verified in three browsers, or an approved alternative is documented.
6. Strict TypeScript checks pass in every project, with any exception recorded by ADR.
7. ESLint and Prettier pass.
8. Vitest passes for all libraries and the application, with coverage thresholds met.
9. A Playwright smoke test and an axe accessibility test pass.
10. The Amplify Gen 2 structure exists and type-checks, and no `ampx` command was run.
11. CI passes on a pull request with no AWS credentials, and the required check names are final.
12. The documentation checker, traceability validation and architecture checks pass.
13. Environment and secret-management conventions are documented.
14. R-01, R-04 and R-05 have evidence-backed dispositions. R-02 and R-03 are Verified only if gates G2 and G3 were approved and completed, otherwise Unverified and awaiting approval.
15. `docs/development/enforcement-status.md` classifies all 109 automated rules.
16. No unapproved package is installed and no AWS resource was created or changed.
17. The risk register, decision register and ADRs are updated.
