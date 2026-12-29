# StudioQuest Engineering Constitution

Status: Phase 02 (roadmap phase), draft for approval. Terms are defined in the [glossary](../product/glossary.md). Product behavior is defined in [docs/product](../product/mvp.md).

This is the entry point for how StudioQuest is built. It states the principles, the order of precedence, how rules are identified and enforced, and where each detailed standard lives. Everyone writing code or specs for this project, human or AI agent, follows it.

The constitution describes rules. It does not install tooling. Tooling that enforces the rules is created in roadmap phase 04.

## Principles

1. **Specification-driven.** Work starts from a spec that cites product stories and rules.
2. **Modular, with clear domain boundaries.** Business logic lives in independent libraries that do not know about Angular or AWS.
3. **Business logic apart from UI.** Components and handlers only connect things.
4. **Strong TypeScript.** Strict compiler settings, no `any`, explicit domain errors.
5. **Backend-enforced authorization.** The client is never trusted.
6. **Offline-first for active sessions.** Changes are written locally first. No silent data loss and no silent overwrites.
7. **Accessible and responsive.** Accessibility is part of correctness.
8. **Proportional testing.** The most thorough testing goes to the logic that is hardest to get right.
9. **Simple infrastructure.** No microservices and no infrastructure beyond what the roadmap phase needs.
10. **Documented decisions.** Significant decisions are recorded as ADRs.

## Order of precedence

When rules conflict, the higher item wins:

1. Security and data protection
2. Correctness and data integrity
3. Accessibility
4. Maintainability
5. Speed of delivery

A conflict is resolved by an ADR, not by quietly choosing one rule over another.

## Established decisions

These are fixed requirements. Changing one needs an ADR.

- Node.js 24 LTS (minimum 24.15.0), Angular 22 (zoneless, signals, standalone), TypeScript 6.0.x, Tailwind CSS 4, PrimeNG 22, AWS Amplify Gen 2 (Cognito, AppSync / Amplify Data, DynamoDB, Lambda), npm workspaces, Vitest, Playwright, ESLint with angular-eslint, Prettier, IndexedDB through `idb`, GitHub Actions for CI.
- Layout: `apps/web`, `libs/*`, `amplify`, `docs`, `.kiro`. Domain libraries never import Angular or AWS packages.
- AWS region us-east-2, one account, with developer sandbox, staging and production environments.
- `master` is production and `staging` is integration. The repository is private and proprietary.
- Deferred, with extension points only: payment provider and checkout, Studio collaboration, AI integrations, DAW integrations, advanced analytics infrastructure.
- No new framework, component library or major dependency without approval.

Versions and compatibility are checked at scaffold time, not assumed. As of the Phase 00 check: Angular 22.2.x, TypeScript 6.0.x, Tailwind CSS 4.3.x, PrimeNG 22.1.x, Vitest 5.1.x, `@aws-amplify/backend` 1.25.x, `aws-amplify` 6.22.x, angular-eslint 22.6.x and typescript-eslint 8.72.x.

## Engineering rule IDs

Every rule in the detail documents has an ID of the form `ENG-<AREA>-<NNN>`. IDs are never reused or renumbered. A retired rule is marked retired and keeps its ID.

| Area | Document |
|---|---|
| TS | [typescript-standards.md](typescript-standards.md) |
| NG | [angular-conventions.md](angular-conventions.md) |
| ARC | [architecture-rules.md](architecture-rules.md) |
| BE | [backend-standards.md](backend-standards.md) |
| TST | [testing-standards.md](testing-standards.md) |
| SEC | [security-standards.md](security-standards.md) |
| A11Y | [accessibility-standards.md](accessibility-standards.md) |
| DOC | [documentation-standards.md](documentation-standards.md) |
| GIT | [git-workflow.md](git-workflow.md) |

Product behavior uses separate IDs defined in `docs/product`: requirements `REQ-*`, stories `US-*`, business rules `BR-*`, features `FEAT-*` and enforcement points `EP-*`.

## Enforcement tags

Every engineering rule carries at least one tag, and every tag other than `review` names the tool or check that enforces it.

| Tag | Meaning |
|---|---|
| `lint` | Enforced by ESLint (including angular-eslint and typescript-eslint) or Prettier configuration |
| `ci` | Enforced by a command or script in the CI workflow, or by repository settings |
| `test` | Enforced by an automated test that must exist |
| `review` | Checked by code review and the pull request checklists. A rule tagged only `review` is enforced by review alone. A rule tagged `review` together with `lint`, `ci` or `test` is enforced by the automated check, with review as a backstop for what the check cannot see. |

### Rule counts

The counts are generated from the rule tables. Regenerate them with `node tools/docs-check/check-docs.mjs --write`.

<!-- BEGIN GENERATED:rule-counts -->
Categories overlap, because a rule can carry several tags. The three exclusive groups add up to the total.

| Measure | Rules |
|---|---|
| Engineering rules in total | 218 |
| **Exclusive groups** | |
| Enforced by review only (tag `review` and nothing else) | 109 |
| Automated only (at least one of `lint`, `ci`, `test`, no `review`) | 81 |
| Automated and also reviewed (overlap) | 28 |
| **Overlapping views** | |
| Carrying a `review` tag, alone or with others (review only + overlap) | 137 |
| Carrying at least one automated tag, alone or with `review` (automated only + overlap) | 109 |
| **Per tag (a rule counts once for each tag it carries)** | |
| `lint` | 31 |
| `ci` | 25 |
| `test` | 54 |
| `review` | 137 |

Automated enforcement is a commitment to build a check. Until the check exists, every rule is enforced in review.
<!-- END GENERATED:rule-counts -->

A rule marked `lint`, `ci` or `test` is a commitment to build that check in roadmap phase 04 or in the roadmap phase that creates the code. The enforcement backlog at the end of this document lists them. Until a check exists, the rule is enforced in review.

## How rules change

1. Propose the change in a pull request that includes an ADR (see [docs/adr/README.md](../adr/README.md)).
2. The ADR is accepted by the project owner.
3. The affected rule documents and, if behavior changes, the product documents are updated in the same pull request.

Tier limits and entitlement values are product decisions recorded in [tiers.md](../product/tiers.md). They do not need an ADR unless they change an architectural rule.

## Document index

| Document | Contents |
|---|---|
| [typescript-standards.md](typescript-standards.md) | Compiler settings, types, domain code rules, naming, dependencies |
| [angular-conventions.md](angular-conventions.md) | Angular application model, state, structure, PrimeNG and Tailwind, errors and offline UI |
| [architecture-rules.md](architecture-rules.md) | Layout, dependency direction, ports and adapters, extension points, enforcement plan |
| [backend-standards.md](backend-standards.md) | Amplify backend, DynamoDB, enforcement points, environments, Lambda runtime, cost, checklist |
| [environments.md](environments.md) | Developer sandbox, staging and production: conventions, secrets, generated files, gates |
| [enforcement-status.md](enforcement-status.md) | How each automated rule is enforced at the end of roadmap phase 04: Active, Validation, Harness, Convention or Later |
| [gate-g5-request.md](gate-g5-request.md) | Gate G5 request: the sandbox and staging backend for roadmap phase 08 |
| [implementation-plan.md](implementation-plan.md) | Where the project stands, what is left and the proposed order of roadmap phases 07 to 15 |
| [repository-settings.md](repository-settings.md) | GitHub settings for gate G4: required checks, merge, Actions and security settings, with commands |
| [testing-standards.md](testing-standards.md) | Test categories, tools, required scenarios for the six priority areas, journeys |
| [security-standards.md](security-standards.md) | Authorization, secrets, supply chain, browser security, local data, isolation, checklist |
| [accessibility-standards.md](accessibility-standards.md) | WCAG 2.2 AA goal, rules, automated and manual checks, definition of done |
| [documentation-standards.md](documentation-standards.md) | Where documents live, documentation rules, spec template summary |
| [git-workflow.md](git-workflow.md) | Branches, merge policy, commits, pull requests, GitHub Actions |
| [../adr/README.md](../adr/README.md) | ADR process, template and index |
| [../../tools/docs-check/README.md](../../tools/docs-check/README.md) | The documentation checker: what it verifies and how to rerun it |
| [../../.kiro/specs/README.md](../../.kiro/specs/README.md) | How feature specs are written |

## General definition of done

A change is done when:

- [ ] It implements a spec, and the spec cites the stories, rules and enforcement points it covers.
- [ ] Code follows the standards in this constitution and CI passes.
- [ ] Tests exist for the rules it implements, with rule or story IDs in the test names.
- [ ] Domain logic is in a library, not in a component or handler.
- [ ] Authorization and entitlements are enforced on the backend where relevant.
- [ ] Accessibility checklist is complete for any UI change.
- [ ] Product documents, library READMEs and ADRs are updated as needed.
- [ ] No secrets, no real data and no unapproved dependencies were added.
- [ ] The pull request checklists (backend, security, accessibility, documentation) are completed.

## Working with Kiro

- Kiro reads the steering files in `.kiro/steering/`. They summarize this constitution and link to the full documents.
- Specs live in `.kiro/specs/<feature>/` and follow the template in `.kiro/specs/README.md`.
- After changing product or development documents, Kiro runs `node tools/docs-check/check-docs.mjs --write` and fixes any failure before finishing.
- Kiro does not scaffold, provision or commit unless the user approves that roadmap phase or asks for it.
- Kiro stages files by name, never with a blanket add, and flags files that may contain secrets before any commit.

## Open items

These are recorded here, and each is decided in the roadmap phase named.

| # | Item | Decided in |
|---|---|---|
| 1 | Required approving review on `master`: removed (ADR-0015). Revisit if a second maintainer joins. | Closed |
| 2 | Allowed-dependency matrix between libraries: approved (ADR-0016) | Closed |
| 3 | IndexedDB adapter placement: `apps/web` core adapters (ADR-0017), revisit after Spike 1 | Spike 1 |
| 4 | Input validation approach: schemas as the single source of truth (ADR-0018), with Valibot (ADR-0030) | Closed |
| 5 | Local data policy on sign-out and encryption: decided (ADR-0020, ADR-0021). Retention limits per browser profile are Proposed, and encryption is reassessed before public launch | Roadmap phase 15 |
| 6 | Authentication settings: provisional (ADR-0019), Cognito capabilities and costs to be validated | Spike 2 |
| 7 | Test support packages: jsdom and the V8 coverage provider (ADR-0031), axe for Playwright (ADR-0035), IndexedDB tested in real browsers (ADR-0036) | Closed |
| 8 | Optional lint plugin for boundaries and file naming suffix convention: no plugin, ESLint rules and `tools/arch-check` instead (ADR-0031); Angular CLI file naming (ADR-0029) | Closed |
| 9 | Strict TypeScript flags with Angular 22 and PrimeNG 22: verified, no exception (R-01 closed). PrimeNG zoneless and accessibility: verified with wrapper requirements (ADR-0036). CSP: profile P3 accepted (ADR-0037); the deployed headers are checked at gate G2 | Closed |
| 10 | Amplify Hosting Node 24 build image (R-02, gate G2), and a deployed Node 24 Lambda in us-east-2 (R-03, gate G3). The build specification is drafted to print the Node version | Gates G2 and G3 |
| 11 | Dependency update automation (Dependabot or Renovate) | Deferred |
| 12 | Revisiting single-account isolation before production launch (ADR-0025) | Roadmap phase 15 |
| 13 | Changes to approved rules PC-01 to PC-04: approved and applied (ADR-0027 for time corrections) | Closed |

The full register of risks and carried-forward items is [docs/architecture/risk-register.md](../architecture/risk-register.md).

## Enforcement backlog
How each of these rules is enforced today is in [enforcement-status.md](enforcement-status.md).

This table lists every rule tagged `lint`, `ci` or `test`, with the tool or check that must be built. Roadmap phase 04 implements the cross-cutting checks. Checks tied to code that does not exist yet are built in the roadmap phase that creates that code. The table is generated. Regenerate it with `node tools/docs-check/check-docs.mjs --write`.

<!-- BEGIN GENERATED:enforcement-backlog -->
Rules listed: 109 (every rule carrying at least one of `lint`, `ci` or `test`).

| Rule | Tags | Tool / verification |
|---|---|---|
| ENG-A11Y-001 | lint, review | angular-eslint template accessibility rules (ENG-NG-031); code review |
| ENG-A11Y-002 | test, review | Playwright keyboard tests; manual check |
| ENG-A11Y-004 | test | Component and Playwright tests (US-REC-001) |
| ENG-A11Y-005 | test | Component tests of live region content |
| ENG-A11Y-006 | test, review | Component test; manual screen reader check |
| ENG-A11Y-007 | test | Token contrast check (written in the design system roadmap phase) and the accessibility engine in Playwright |
| ENG-A11Y-008 | review, test | Code review; component tests |
| ENG-A11Y-009 | review, test | Code review; Playwright with reduced motion emulation |
| ENG-A11Y-011 | test | Playwright (US-TPL-003, US-WFC-002) |
| ENG-A11Y-012 | test | Playwright viewport tests |
| ENG-A11Y-013 | test, review | Component tests; code review |
| ENG-A11Y-015 | test | Playwright offline tests |
| ENG-A11Y-016 | test | Component and Playwright tests |
| ENG-A11Y-017 | review, test | Code review; component tests |
| ENG-A11Y-019 | test | Playwright |
| ENG-A11Y-020 | test | Playwright offline tests |
| ENG-A11Y-021 | test, review | Component and Playwright tests (US-TMR-012, US-TMR-013); manual check |
| ENG-NG-001 | lint | angular-eslint `prefer-standalone` |
| ENG-NG-002 | ci | Build check that fails if zone.js is imported, plus a zoneless smoke test |
| ENG-NG-003 | lint | angular-eslint `prefer-on-push-component-change-detection` (reports opting out) |
| ENG-NG-004 | lint | angular-eslint `prefer-inject` |
| ENG-NG-005 | lint | angular-eslint `prefer-signals` |
| ENG-NG-006 | lint | angular-eslint template `prefer-control-flow` |
| ENG-NG-022 | lint | ESLint `no-restricted-imports` path patterns |
| ENG-NG-024 | review, lint | Code review, plus ESLint `no-restricted-imports` that blocks adapter and persistence internals in components |
| ENG-NG-025 | lint | ESLint `no-restricted-imports` scoped to `features/**` and `shared/**` |
| ENG-NG-030 | lint | Local rule `studioquest/template-signal-reads-only` (allows zero-argument calls on component members, rejects calls with arguments and calls on other objects, allows output handlers); angular-eslint `conditional-complexity` |
| ENG-NG-031 | lint | angular-eslint template accessibility rules |
| ENG-NG-032 | lint | angular-eslint template `click-events-have-key-events`, `interactive-supports-focus` |
| ENG-NG-051 | test, review | Zoneless component test and Playwright check; review |
| ENG-NG-054 | test | Visual and style smoke test |
| ENG-NG-061 | test | Component test and Playwright |
| ENG-NG-062 | test | Playwright offline journey |
| ENG-NG-064 | test | Unit test and Playwright |
| ENG-ARC-001 | lint, ci | ESLint `no-restricted-imports`; TypeScript project references (`tsc --build`) |
| ENG-ARC-002 | lint | ESLint `no-restricted-imports` and `no-restricted-globals` scoped to `libs/**` |
| ENG-ARC-003 | ci | `tsc --build` (project references reject cycles) |
| ENG-ARC-004 | lint | ESLint `no-restricted-imports` deep-path patterns |
| ENG-ARC-005 | lint, review | ESLint boundary rules; code review |
| ENG-ARC-007 | test | Unit tests that use the in-memory implementations |
| ENG-ARC-008 | test, review | Sync unit and integration tests; code review |
| ENG-ARC-012 | review, test | Code review; unit tests that change the config without changing code |
| ENG-ARC-013 | test | Unit tests, schema tests |
| ENG-BE-001 | test, review | Authorization integration tests per model; code review |
| ENG-BE-002 | test | Integration tests that call the backend directly (US-TIER-005) |
| ENG-BE-004 | test | Boundary tests with malformed input |
| ENG-BE-005 | test | Duplicate-delivery integration tests (US-SYN-007) |
| ENG-BE-006 | test | Stale-write integration tests (US-CNF-010) |
| ENG-BE-007 | test, review | Schema tests; code review |
| ENG-BE-008 | test | Unit test |
| ENG-BE-022 | test | Integration test that asserts owner scope, window, pagination and read counts (US-ANA-007) |
| ENG-BE-023 | test | Concurrency integration tests (US-TIER-002) |
| ENG-BE-024 | test | Integration test (US-TMR-004) |
| ENG-BE-010 | test | Contract tests |
| ENG-BE-011 | test | Contract tests (US-WFC-003, US-TIER-002) |
| ENG-BE-012 | test | Integration tests (US-TMR-011, US-TMR-014) |
| ENG-BE-050 | review, ci | Code review; the secret scan (`tools/secret-scan`) |
| ENG-BE-052 | review, test | Code review; log redaction unit test |
| ENG-DOC-001 | review, ci | Terminology check in the documentation checker (`tools/docs-check`); code review |
| ENG-DOC-006 | ci | `node tools/docs-check/check-docs.mjs` (run locally now, wired into `ci.yml` in roadmap phase 04) |
| ENG-DOC-009 | ci, review | The secret scan (`tools/secret-scan`); code review |
| ENG-DOC-010 | ci | Link check in the documentation checker (`tools/docs-check`) |
| ENG-GIT-001 | review, ci | Convention, because GitHub Free has no branch protection for this private repository (ADR-0039); the pre-push hook in `.githooks` refuses pushes to `master` and `staging`; CI runs on every pull request |
| ENG-GIT-010 | ci | PR title check in the CI workflow |
| ENG-GIT-011 | ci | PR title check |
| ENG-GIT-018 | ci | Branch name check in the `ci.yml` workflow (roadmap phase 04) |
| ENG-GIT-021 | ci | Workflow configuration |
| ENG-SEC-001 | test | Backend integration tests that bypass the UI (US-TIER-005) |
| ENG-SEC-002 | test | Authorization matrix tests |
| ENG-SEC-005 | review, test | Code review; storage inspection test |
| ENG-SEC-010 | ci | `tools/secret-scan` in the `secrets` CI job and in the pre-push hook, because GitHub offers no secret scanning for this private repository (ADR-0039) |
| ENG-SEC-013 | review, ci | Code review; workflow lint |
| ENG-SEC-020 | ci | `npm audit --omit=dev --audit-level=high` |
| ENG-SEC-021 | ci, review | `npm ci`; code review |
| ENG-SEC-030 | test | Boundary tests |
| ENG-SEC-031 | lint | ESLint `no-restricted-syntax` / `no-restricted-properties` |
| ENG-SEC-033 | test | Header check in the end-to-end suite |
| ENG-SEC-040 | test, review | Log redaction test; code review |
| ENG-SEC-042 | test | Schema tests |
| ENG-SEC-051 | review, test | Code review; storage inspection test |
| ENG-SEC-052 | test | Integration test with two users |
| ENG-SEC-053 | test | Integration test |
| ENG-TST-003 | ci | Script in `tools/` (written in roadmap phase 04) |
| ENG-TST-004 | test, review | Fake ports; code review |
| ENG-TST-005 | lint | ESLint `no-restricted-globals` in test files |
| ENG-TST-009 | ci | Vitest coverage thresholds |
| ENG-TST-021 | test | Vitest with Angular testing utilities |
| ENG-TST-023 | test | Playwright with an accessibility engine (approved in roadmap phase 04) |
| ENG-TST-024 | test | Playwright |
| ENG-TS-001 | ci | `tsc --noEmit` per project (TypeScript compiler) |
| ENG-TS-002 | ci | TypeScript compiler, plus a config check script |
| ENG-TS-003 | ci | `tsc --build` |
| ENG-TS-010 | lint | ESLint `@typescript-eslint/no-explicit-any`, `no-unsafe-assignment`, `no-unsafe-call`, `no-unsafe-member-access`, `no-unsafe-return` |
| ENG-TS-011 | lint | ESLint `@typescript-eslint/no-non-null-assertion`, `no-unnecessary-type-assertion` |
| ENG-TS-014 | lint | ESLint `@typescript-eslint/switch-exhaustiveness-check` |
| ENG-TS-015 | lint | ESLint `no-restricted-syntax` (`TSEnumDeclaration`) |
| ENG-TS-016 | lint, review | ESLint `@typescript-eslint/prefer-readonly` (class members); readonly data structures are checked in review |
| ENG-TS-018 | lint | ESLint `@typescript-eslint/no-floating-promises`, `no-misused-promises` |
| ENG-TS-019 | review, test | Code review and unit tests for BR-TMR-003, BR-TMR-004 |
| ENG-TS-020 | lint | ESLint `no-restricted-properties` and `no-restricted-globals` scoped to `libs/*` |
| ENG-TS-021 | lint | ESLint `no-console` |
| ENG-TS-030 | lint | ESLint `no-restricted-imports` with deep-path patterns |
| ENG-TS-031 | lint | ESLint `no-restricted-exports` (`restrictDefaultExports`) |
| ENG-TS-032 | lint | ESLint `@typescript-eslint/consistent-type-imports` |
| ENG-TS-033 | lint | ESLint `@typescript-eslint/naming-convention` |
| ENG-TS-042 | lint | ESLint `no-warning-comments` rejects `TODO` and `FIXME` comments. A referenced TODO needs an `eslint-disable-next-line no-warning-comments -- <issue>` comment, because the rule cannot read a reference |
| ENG-TS-050 | ci | `prettier --check` |
| ENG-TS-051 | ci | `.npmrc` with `save-exact=true`, `npm ci`, lockfile diff check |
| ENG-TS-054 | ci | `npm ci` fails on the wrong Node version |
<!-- END GENERATED:enforcement-backlog -->
