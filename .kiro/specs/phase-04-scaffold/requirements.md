# Phase 04 Scaffold Requirements

Status: approved by the project owner on 2026-11-12 (plan and decisions D-01 to D-12). Implementation proceeds one milestone at a time.
Roadmap phase: 04, repository scaffold and technical foundation
Owning module: none. This spec builds repository foundation and implements no product behavior.

## Purpose

Establish a working, maintainable, enforced development foundation for StudioQuest without implementing product features. By the end of this roadmap phase there is an Angular 22 application shell running locally, ten bounded domain libraries, Tailwind CSS 4 with PrimeNG 22, an Amplify Gen 2 backend skeleton that is never deployed, linting, formatting, strict type checks, Vitest, Playwright, and GitHub Actions CI that needs no AWS credentials.

## Scope

Stories covered: none. No product story is implemented. The foundation supports later specs and constrains their design.

Business rules this foundation constrains (design constraints only, no behavior): BR-SYN-009 (the sync domain is testable on in-memory ports), BR-ENT-001 (entitlements are enforced on the backend, so the backend skeleton contains no decisions), BR-TPL-001 (templates are immutable, so no mutable template type exists in the libraries).

Enforcement points implemented: none. EP-AUTH, EP-ENT and the other enforcement points are realized in later specs.

### Engineering rules enforced in this roadmap phase

The 109 rules that carry an automated tag are classified below. The other 109 rules are enforced by review only and are unchanged. The full status table is produced in milestone M11 as `docs/development/enforcement-status.md`.

**Active** (a configured tool fails the build; 51 rules):
- TS: ENG-TS-001, ENG-TS-002, ENG-TS-003, ENG-TS-010, ENG-TS-011, ENG-TS-014, ENG-TS-015, ENG-TS-016, ENG-TS-018, ENG-TS-020, ENG-TS-021, ENG-TS-030, ENG-TS-031, ENG-TS-032, ENG-TS-033, ENG-TS-042, ENG-TS-050, ENG-TS-051, ENG-TS-054
- NG: ENG-NG-001, ENG-NG-002, ENG-NG-003, ENG-NG-004, ENG-NG-005, ENG-NG-006, ENG-NG-022, ENG-NG-024, ENG-NG-025, ENG-NG-030, ENG-NG-031, ENG-NG-032
- ARC: ENG-ARC-001, ENG-ARC-002, ENG-ARC-003, ENG-ARC-004, ENG-ARC-005
- SEC: ENG-SEC-013, ENG-SEC-020, ENG-SEC-021, ENG-SEC-031
- TST: ENG-TST-003, ENG-TST-005, ENG-TST-009
- DOC: ENG-DOC-001, ENG-DOC-006, ENG-DOC-010
- GIT: ENG-GIT-010, ENG-GIT-011, ENG-GIT-018, ENG-GIT-021
- A11Y: ENG-A11Y-001

**Harness** (the tool exists with first tests; full coverage arrives with features; 11 rules): ENG-A11Y-002, ENG-A11Y-007, ENG-A11Y-009, ENG-A11Y-012, ENG-A11Y-019, ENG-ARC-007, ENG-TST-004, ENG-TST-021, ENG-TST-023, ENG-TST-024, ENG-TS-019.

**Validation** (exercised by the compatibility suite; 3 rules): ENG-NG-051, ENG-NG-054, ENG-SEC-033.

**Settings** (GitHub or process settings; 4 rules): ENG-GIT-001, ENG-SEC-010, ENG-DOC-009, ENG-BE-050.

**Later** (needs feature code; 40 rules): the remaining automated rules, mostly ENG-BE, feature-level ENG-A11Y, ENG-SEC tests, and sync, timer and conflict tests.

## Decisions recorded

| ID | Decision | Answer |
|---|---|---|
| D-01 | Approve the Phase 04 plan, milestone by milestone, stopping after each pull request | Approved |
| D-02 | Acknowledge the PrimeNG Community License conditions and the growth trigger | Acknowledged. The owner holds a license key |
| D-03 | New packages: jsdom, @vitest/coverage-v8, @axe-core/playwright, vite, @types/node, @eslint/js, globals | Approved |
| D-04 | Per-milestone pull requests into `staging`, promoted once to `master` at the end | Approved |
| D-05 | CI browsers: Chromium on pull requests, Firefox and WebKit on demand | Approved |
| D-06 | Validation package | Valibot 1.5.0 provisionally, confirmed by a measurement in M3. Zod 4.6.7 is the fallback |
| D-07 | Source-only workspace libraries consumed through TypeScript `paths` | Approved, validated in M3 |
| D-08 | IndexedDB adapter proof tested in real Chromium. No fake-indexeddb now | Approved |
| D-09 | Dark mode by default, light supported, preference in one device-level `localStorage` key, recorded in an ADR | Approved |
| D-10 | License notice holder | Main Quest Music LLC, 2026 |
| D-11 | If a strict `style-src` is impossible, relax it through an ADR | Decide when the evidence exists |
| D-12 | AWS gates | Approve G1 (budgets) and G4 (GitHub settings) now. G2 (hosting app) comes after M10. G3 (sandbox) stays with the offline spike |

Other settled items: Node.js 24.22.3 (minimum 24.15.0), TypeScript exactly 6.0.3, work branch prefixes `feature/`, `fix/` and `chore/` (ADR-0028), Phase 05 is the offline spike and Phase 06 is data modeling, `master` is production, `staging` is integration, and no approving review is required on `master` (ADR-0015).

## Non-goals

Project management, workflow execution, the timer engine, estimation, analytics, billing, authentication screens, complete data models, the offline synchronization spike, any AWS provisioning or deployment, microservices, subscriptions, DynamoDB streams, Amplify client wiring, and any dependency not approved above.

## Acceptance criteria

The final checklist is in `design.md` and `tasks.md`. Summary: the application runs locally, the structure exists, boundaries are enforced, Tailwind and PrimeNG work together, zoneless behavior and strict TypeScript are verified, lint, format, unit and end-to-end tests pass, the backend skeleton type-checks, CI passes without AWS credentials, documentation checks pass, conventions are documented, and all five compatibility risks have evidence-backed dispositions. Items that need AWS (R-02, R-03, header delivery for R-05) are completed only after the matching gate is approved.

## Open items

- R-01 to R-05: Unverified until their tests pass (see `design.md`).
- R-19: Cognito capabilities and pricing, documented in Phase 04 and checked in Phase 05.
- PrimeNG license key location: asked in M5. It goes in a gitignored file on the owner's machine.
- Validation package: confirmed in M3.
- Gates G2 and G3 and the later pull request mechanics are decided as they come up.
