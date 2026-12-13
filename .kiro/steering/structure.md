# Repository Structure (summary)

Full rules: `docs/development/architecture-rules.md`.

```
apps/web/             Angular application: core/ (services, adapters), shared/, features/<feature>/
libs/<module>/        Pure TypeScript domain libraries, package name @studioquest/<module>
amplify/              Amplify Gen 2 backend
tests/e2e/            Playwright end-to-end, accessibility and compatibility tests (validation/ for the compatibility suite)
tools/                Dependency-free checks run with node: docs-check, arch-check, rule-coverage, lint-fixtures,
                      eslint-rules, css-check, pwa-check, compat-check, amplify-check, ci-check, hosting, secret-scan, evidence
.githooks/            Opt-in pre-push hook: no pushes to master or staging, secret scan (ADR-0039)
docs/product/         Product definition (glossary, vision, personas, features, rules, stories, tiers, MVP, traceability)
docs/development/     Engineering constitution and standards
docs/architecture/    System and data model documents, compatibility evidence (evidence/)
docs/adr/             Architectural decision records
.kiro/steering/       Steering files
.kiro/specs/          Feature specs (requirements, design, tasks)
```

## Modules and owners

`shared-kernel`, `identity`, `entitlements`, `projects`, `knowledge`, `sync`, `time-tracking`, `workflow-engine`, `estimation-engine`, `analytics`. Each feature has exactly one owner (`docs/product/features.md`).

## Dependency direction

- `apps/web` and `amplify` depend on `libs/*`. Libraries never depend on them.
- Libraries depend only on `shared-kernel`, except `estimation-engine` (may use `workflow-engine`) and `analytics` (may use `workflow-engine`, `time-tracking`, `estimation-engine`).
- Cross-module references are by ID and version, not by importing objects.
- Libraries are imported only through `@studioquest/<module>` (no deep paths).
- Libraries never import `@angular/*`, `aws-amplify`, `@aws-amplify/*`, `aws-cdk-lib`, `@aws-sdk/*` or `idb`. Browser and AWS adapters live in `apps/web/src/app/core/adapters` and `amplify`.
- The composition root is the only place that binds ports to adapters.

This matrix is approved (ADR-0016). Prohibited dependencies are listed in `docs/architecture/domain-modules.md`. Architecture documents are in `docs/architecture/` (start at its README).

## Conventions

- Feature folders are lazy-loaded and never import from each other.
- Components call feature services. Feature services call libraries.
- Configurable data (rulesets, entitlement limits, recovery trigger, heartbeat interval) is read through config, never hardcoded in logic.
