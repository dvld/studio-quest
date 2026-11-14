# ADR-0033: Override minimatch to 11.0.8 in development tooling
- Status: Accepted
- Date: 2026-11-13
- Deciders: Project owner
- Source: Phase 04 milestone M4 (applied there without an ADR; recorded here)
## Context
The Phase 04 design says `overrides` need an ADR. Milestone M4 added `overrides: { "minimatch": "11.0.8" }` to the root `package.json` without one. This ADR records it after the fact.
ESLint 10.14.0, `@eslint/config-array` and typescript-eslint 8.72.2 depend on `minimatch` in a version range that has a moderate severity denial-of-service advisory (GHSA-g3hv-75wg-m249). `npm audit` reported ten moderate findings, all through that one package, all in development tooling.
## Decision
Pin `minimatch` to 11.0.8 for the whole tree through the root `overrides`. The version is outside the advisory range. ESLint, the fixture suite and the full verification passed with it.
## Consequences
- `npm audit` reports zero vulnerabilities, and the CI audit job keeps its production-only high-severity gate.
- Tools resolve a `minimatch` major version that their authors did not test against. The lint fixture suite is the check.
- The override is removed when ESLint and typescript-eslint depend on a fixed range. Each dependency update checks whether it is still needed.
## Alternatives considered
- **Accept the advisory:** the exposure is only glob patterns from our own configuration, but a clean audit is cheaper to keep than explanations.
- **ESLint 9:** a downgrade that does not clearly avoid the range.
## Related
ADR-0031, ENG-SEC-020, ENG-TS-051.
## Review trigger
A new ESLint or typescript-eslint release, or any `minimatch` incompatibility.
