# Risk Register

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

This register holds architectural risks and carries forward the unresolved Phase 01 and Phase 02 items. Each entry has an owner roadmap phase and a status.

**Status values:** Open (needs work), Unverified (an assumption not yet tested), Mitigated, Accepted (residual risk accepted), Deferred (intentionally later), Closed (decided or resolved).

**Likelihood and impact:** Low, Medium or High.

## 1. The five compatibility items

**A risk leaves Unverified only when a test has passed.** R-01, R-04 and R-05 were tested in roadmap phase 04 (see [compatibility-validation.md](compatibility-validation.md)). R-02 and R-05 were checked against the deployed Amplify Hosting app at gate G2. R-03 needs a deployed Lambda and stays Unverified. Package metadata and documentation reading are not tests.

| ID | Risk | Source | Likelihood | Impact | Mitigation and how it will be verified | Owner roadmap phase | Status |
|---|---|---|---|---|---|---|---|
| R-01 | Strict TypeScript flags (`noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` and others) may not work with the generated Angular 22 and PrimeNG 22 projects. Package metadata shows angular-eslint 22.6.x and typescript-eslint 8.72.x declare compatibility, but that has not been run against this repository | Phase 02 | Medium | Medium | Enable the flags in the scaffold and build with PrimeNG. Any flag that cannot be enabled needs an ADR (ENG-TS-001) Result: verified in milestone M8 for the application, the validation build, the application and end-to-end tests, and all ten libraries. See [compatibility-validation.md](compatibility-validation.md). | Roadmap phase 04 | Closed |
| R-02 | Amplify Hosting may not provide a Node 24 build image | Phase 02 | Medium | Medium | Check the build image and set the Node version in the build settings. Fallback is documented in ADR-0005. Result at gate G2 (2026-12-13): the Amplify build image has `nvm`, `nvm install` reads `.nvmrc`, and the `master` and `staging` builds run on Node v24.22.3. See [environments.md](../development/environments.md). | Roadmap phases 04 and 15 | Closed |
| R-03 | A Node 24 Lambda may not deploy in us-east-2. The published Amplify types accept 24, which does not prove deployment | Phase 02 | Low | Medium | Deploy a trivial function with `runtime: 24` in the Spike 2 sandbox. Fallback is Node 22 by ADR (ENG-BE-041) | Spike 2, roadmap phase 15 | Unverified |
| R-04 | PrimeNG 22 components may not work under zoneless change detection, and the Angular service worker may not work with Angular 22 zoneless | Phase 00, ADR-0004, ADR-0026 | Medium | High | A scaffold gate: overlays, dialogs, tables and form controls under zoneless tests, plus a service worker smoke test (ENG-NG-051) Result: verified in milestone M8 for the tested components in Chromium, Firefox and WebKit, with the wrapper requirements of [ADR-0036](../adr/0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md). See [compatibility-validation.md](compatibility-validation.md). | Roadmap phase 04 | Mitigated |
| R-05 | PrimeNG injects styles at run time, which may conflict with the planned Content Security Policy. Tailwind 4 and PrimeNG layer order may also clash | Phase 02 | Medium | Medium | Validate a CSP (with nonces if needed) against the scaffolded app, and check headers in the end-to-end suite (ENG-SEC-033, ENG-NG-054) Result: the strict profile fails with 288 style violations, and two relaxed profiles report none. Profile P3 accepted in [ADR-0037](../adr/0037-content-security-policy-profile.md). At gate G2 (2026-12-13) the deployed `master` and `staging` sites serve the P3 headers, with no CSP violations and no console errors in Chromium on a licensed build. See [compatibility-validation.md](compatibility-validation.md). | Roadmap phase 04 | Closed |

## 2. Architectural risks from Phase 03

| ID | Risk | Source | Likelihood | Impact | Mitigation | Owner roadmap phase | Status |
|---|---|---|---|---|---|---|---|
| R-10 | Browsers may evict IndexedDB data (notably WebKit for sites not used for several days, to verify) or deny persistence, losing unsynchronized work | Offline design | Medium | High | Persistent storage request, early and frequent sync, warnings for old pending data, tested in Spike 1 | Spike 1 | Open |
| R-11 | Several tabs may race on the outbox and timers | Offline design | Medium | High | Lease records with epoch fencing in IndexedDB plus BroadcastChannel, single-session transaction (ADR-0022). Web Locks only as an optimization | Spikes 1 and 3 | Open |
| R-12 | Amplify Data generated mutations may not support version-conditional writes and idempotency records | ADR-0023 | Medium | Medium | Custom write path (a write gateway Lambda or custom resolvers) decided after Spike 2 | Spike 2 | Open |
| R-13 | Heartbeat accuracy depends on background tab throttling and sleep behavior, so recovery may offer an imprecise last alive time | Timer design | High | Medium | Visibility and lifecycle events, mandatory engineer confirmation, documented error bound | Spike 3 | Open |
| R-14 | The conflict overlap rule for workflow configuration may produce too many conflicts, or a candidate safe-merge class may lose data | ADR-0022 | Medium | Medium | Entity granularity, no automatic workflow merge enabled, Spike 4 oracle validation, your approval per class | Spike 4 | Open |
| R-15 | Local data is unencrypted and readable by script in the page, malicious extensions or someone with access to the browser profile | ADR-0021 | Medium | High | Data minimization, CSP, no tokens in application records, namespaces, sign-out choices, encryption extension point, **mandatory reassessment before public launch** | Roadmap phase 15 | Accepted until launch |
| R-16 | A single AWS account gives weaker isolation for production data | ADR-0025 | Low | High | IAM boundaries, naming and tags, budgets, **reassess separate accounts before public launch** | Roadmap phase 15 | Accepted until launch |
| R-17 | Entitlement checks on locally computed features such as estimation may expose gated detail to Free clients | Phase 01, EP-EST | Medium | Medium | Decide the delivery mechanism in the data model (withhold gated ruleset detail) | Roadmap phase 06 | Open |
| R-18 | Cost surprises from AppSync requests, delta pulls, DynamoDB, Lambda or CloudWatch Logs | Environments | Medium | Medium | Budgets and anomaly detection per environment, measured pull interval, no subscriptions, log retention, cost model | Roadmap phases 03 and 15 | Open |
| R-19 | Cognito feature plans, MFA types, email sending limits or password policy options may differ from ADR-0019 assumptions | ADR-0019 | Medium | Medium | Validation checklist in `security-and-authentication.md`, run in Spike 2 before settings are applied | Spike 2 | Unverified |
| R-20 | Clock skew or manipulation on devices distorts timer data | Timer design | Medium | Medium | Dual clocks, receipt timestamps, discrepancy flags, confirmation for gaps | Roadmap phase 09 | Open |
| R-21 | DynamoDB key structures are hard to change after launch | ADR-0024 | Medium | High | Access-pattern-first design, ownership decision made, review of keys before first deployment | Roadmap phase 06 | Open |
| R-22 | A local schema migration may strand operations queued by an older app version | Offline design | Low | High | Versioned payloads, decoders for the current and previous two versions (Proposed), migration tests | Spike 1 | Open |
| R-23 | New dependencies are unapproved: validation package, DOM test environment, coverage provider, IndexedDB test strategy, accessibility engine, `@angular/service-worker`, lint plugins | Phase 02, ADR-0018, ADR-0026 | High | Medium | Decided one by one in roadmap phase 04: Valibot ([ADR-0030](../adr/0030-valibot-for-boundary-validation.md)), jsdom and `@vitest/coverage-v8` ([ADR-0031](../adr/0031-source-only-workspace-libraries.md)), Playwright and axe ([ADR-0035](../adr/0035-playwright-axe-and-service-worker-evidence.md)), IndexedDB tested in real browsers with `idb` ([ADR-0036](../adr/0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md)), `@angular/service-worker` (ADR-0026, ADR-0035). No boundary lint plugin: ESLint rules and `tools/arch-check` instead. Dependency update automation stays not approved | Roadmap phase 04 | Closed |
| R-24 | Spike results may not represent real data volumes or devices | Spikes | Medium | Medium | Define realistic volumes in each spike and test on target browsers | Spikes | Open |
| R-25 | Without roll-ups, analytics over long history may be slow or costly on the device or in queries | ADR-0023 | Low | Medium | Window-bounded owner-keyed queries, local calculation, measured thresholds, and a recorded justification path to introduce roll-ups | Roadmap phases 06 and 12 | Open |
| R-26 | Amplify Auth stores tokens in browser storage readable by script in the page | Security design | Low | High | Strict CSP, sanitization, no third-party scripts. No tokens copied into application records. Roadmap phase 04 result: a CSP with no inline script is proposed in [ADR-0037](../adr/0037-content-security-policy-profile.md), sanitization bypass is refused by ESLint, and a storage inspection test proves the shell stores no credential. Amplify Auth is not added yet, so where it keeps tokens is checked with authentication | Spike 2 and the authentication work | Open |
| R-27 | Lease expiry based on the wall clock may misbehave after clock changes | Offline design | Low | Medium | Liveness pings before takeover, epoch fencing inside transactions | Spike 1 | Open |
| R-28 | Proposed changes to approved rules: PC-01 to PC-04 were all approved and applied. No proposal remains open | Phase 03 | Medium | Medium | Recorded in `proposed-rule-changes.md` | None | Closed |
| R-29 | Idempotency retention may be shorter than the time an operation can wait in an outbox, causing undetected duplicates or false conflicts | Offline design | Low | High | Intrinsic idempotency for timer events, long retention (Proposed 90 days), age warning at 60 days, validated in Spike 2. **A documented idempotency retention policy is required before the outbox is implemented** | Spike 2 | Open |
| R-30 | Treating every runtime change as an interruption may prompt too often (for example after a reload) | Timer design | Medium | Low | Prompt keeps a safe default and is fast to dismiss. Any change to the behavior is a rule change shown to you | Spike 3 | Open |
| R-31 | The mergeable field sets start empty, so until combinations have passing tests many concurrent edits to flat records raise conflicts | PC-02 | Low | Low | Add combinations only with passing tests. Conflicts are rare for a single engineer | Roadmap phase 06 | Open |
| R-32 | Time correction details are Proposed: the occupied interval and treatment of pauses used for overlap, zero durations, holding a later-synchronized correction that creates an overlap, and the required reason | PC-04 | Medium | Medium | Validate in Spike 3 (derivation, overlap, pauses) and Spike 4 (synchronization cases) | Spikes 3 and 4 | Open |
| R-33 | The correction flow (overlap confirmation, pending versus confirmed status, conflict resolution) may be hard to understand or to operate with a keyboard and screen reader | PC-04 | Medium | Medium | Text labels, a clear effect summary, ENG-A11Y-021, usability and accessibility checks | Roadmap phases 07 and 09 | Open |
| R-34 | Chains of pending adjustments that fork after synchronization may produce confusing conflict states | PC-04 | Low | Medium | Branch-head proposals only, tested in either synchronization order, Spike 4 | Spike 4 | Open |

## 3. Carried forward from Phase 01 (`mvp.md` open items)

| ID | Risk or open item | Source | Likelihood | Impact | Mitigation | Owner roadmap phase | Status |
|---|---|---|---|---|---|---|---|
| R-40 | Custom reusable templates are outside the MVP, and all built-in templates are available in Free (confirmed by the project owner) | `mvp.md` item 1 | Medium | Medium | Recorded in `mvp.md` | None | Closed |
| R-41 | A project may exist before its first workflow (BR-PRJ-001) | `mvp.md` item 2 | Low | Low | Your confirmation | Your review | Open |
| R-42 | Starting a timer moves a `not started` task to `in progress` (BR-TSK-007) | `mvp.md` item 3 | Low | Low | Your confirmation | Your review | Open |
| R-43 | Timer events are never rejected for entitlement reasons (BR-ENT-006) | `mvp.md` item 4 | Low | Medium | Your confirmation, tested in Spike 2 | Spike 2 | Open |
| R-44 | Knowledge level fallback order (BR-KNW-002) | `mvp.md` item 5 | Low | Low | Decide in the knowledge design | Roadmap phase 10 | Open |
| R-45 | Time corrections: included in the MVP as immutable adjustment events (approved PC-04, ADR-0027). The earlier assumption that entries could not be corrected is withdrawn | `mvp.md` item 6 | Medium | Medium | Recorded in ADR-0027 and the business rules | None | Closed |
| R-46 | Rejected offline workflow changes are shown with a reason and not lost | `mvp.md` item 7 | Low | Medium | Designed in offline-and-sync.md section 7.3, UX in the design system | Roadmap phase 07 | Open |
| R-47 | Exact heartbeat interval | `mvp.md` item 8 | Medium | Low | Spike 3 recommendation, fixed in the data model | Roadmap phase 06 | Open |
| R-48 | Timestamp discrepancy limit | `mvp.md` item 9 | Medium | Low | Spike 3 recommendation | Roadmap phase 06 | Open |
| R-49 | Whether history past the retention window is hidden or purged, and how archived or deleted items count toward limits | `mvp.md` item 10 | Medium | Medium | Decide in the data model. Until then nothing is deleted by retention | Roadmap phase 06 | Open |
| R-50 | The minimum Free core knowledge library must be defined before launch. A minimum is Proposed in `mvp.md` item 11 (objective, completion criteria, common mistakes and beginner step-by-step guidance for every task of the four built-in templates) | `mvp.md` item 11 | Low | Low | Define in the engineering knowledge design and confirm before launch | Roadmap phase 10, before launch | Open |
| R-51 | How estimate detail is withheld from Free when estimation runs locally | `mvp.md` item 12 | Medium | Medium | See R-17 | Roadmap phase 06 | Open |
| R-52 | What happens to a running timer when its task is completed | `mvp.md` item 13 | Low | Medium | Decide in the time management design | Roadmap phase 09 | Open |
| R-53 | Final tier limits (all provisional except Free 0 and Pro 25 custom templates) | `mvp.md` item 14 | Medium | Low | Decide before subscription infrastructure | Roadmap phase 14 | Open |
| R-54 | Studio seat count | `mvp.md` item 15 | Low | Low | Deferred with Studio collaboration | Deferred | Deferred |
| R-55 | Recovery trigger stays 12 hours by default, changed only by ADR | `mvp.md` item 16 | Low | Low | ADR-0009 | Roadmap phase 09 | Closed |

## 4. Carried forward from Phase 02 (constitution open items)

| ID | Item | Source | Likelihood | Impact | Resolution | Owner roadmap phase | Status |
|---|---|---|---|---|---|---|---|
| R-60 | Required approving review on `master` | Constitution item 1 | Not applicable | Not applicable | Removed by ADR-0015 | None | Closed |
| R-61 | Library dependency matrix | Constitution item 2 | Not applicable | Not applicable | Decided by ADR-0016 | None | Closed |
| R-62 | IndexedDB adapter placement | Constitution item 3 | Low | Low | Decided by ADR-0017, revisit after Spike 1 | Spike 1 | Mitigated |
| R-63 | Input validation approach | Constitution item 4 | Low | Low | Valibot 1.5.0 chosen ([ADR-0030](../adr/0030-valibot-for-boundary-validation.md)) | Roadmap phase 04 | Closed |
| R-64 | Local data policy on sign-out and encryption | Constitution item 5 | Low | Medium | Decided by ADR-0020 and ADR-0021. Retention limits are Proposed. Encryption reassessment before launch (R-15) | Roadmap phase 15 | Accepted until launch |
| R-65 | Authentication settings | Constitution item 6 | Medium | Medium | Provisional ADR-0019, validation tracked in R-19 | Spike 2 | Unverified |
| R-66 | Test support packages | Constitution item 7 | Medium | Low | Chosen in roadmap phase 04: jsdom and `@vitest/coverage-v8` (ADR-0031), axe through `@axe-core/playwright` (ADR-0035), IndexedDB tested in real browsers without a fake (ADR-0036). See R-23 | Roadmap phase 04 | Closed |
| R-67 | Optional boundary lint plugin and file naming convention | Constitution item 8 | Low | Low | No boundary plugin: `no-restricted-imports` rules and the dependency-free `tools/arch-check` (ADR-0031). File names follow the Angular 22 CLI defaults ([ADR-0029](../adr/0029-angular-project-conventions.md)), checked by `tools/arch-check` | Roadmap phase 04 | Closed |
| R-68 | Strict TypeScript flags, PrimeNG zoneless and accessibility, CSP compatibility | Constitution item 9 | Medium | Medium | See R-01, R-04, R-05 | Roadmap phase 04 | Mitigated |
| R-69 | Amplify Hosting Node 24 image and a deployed Node 24 Lambda | Constitution item 10 | Medium | Medium | See R-02, R-03 | Roadmap phases 04 and 15 | Unverified |
| R-70 | Dependency update automation | Constitution item 11 | Low | Low | Deferred | Deferred | Deferred |
| R-71 | Revisit single-account isolation before launch | Constitution item 12 | Low | High | See R-16 and ADR-0025 | Roadmap phase 15 | Accepted until launch |
