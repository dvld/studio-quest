# ADR-0028: Use feature/, fix/ and chore/ as the work branch prefixes

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 04 plan review
- Amends: ADR-0008 (the work branch naming in the Git workflow document)

## Context

The Git workflow document named work branches `feat/`, `fix/`, `docs/`, `chore/`, `refactor/` and `test/`. The project owner chose a smaller, plainer set for the repository: `feature/*`, `fix/*` and `chore/*`, alongside `master` for production and `staging` for integration. ADR-0008 fixed the branch model (`master`, `staging`, short-lived work branches, squash into `staging`, merge commit into `master`) and is otherwise unchanged.

## Decision

- Work branches are created from `staging` and use one of three prefixes: `feature/`, `fix/` or `chore/`.
- `feature/` covers new capability and any change that is not a fix or a chore, including documentation. `chore/` covers tooling, dependencies, CI, refactoring and tests with no behavior change.
- `hotfix/` (from `master`, ADR-0008) and `spike/` (throwaway investigation branches that are never merged) remain.
- The prefixes `feat/`, `docs/`, `refactor/` and `test/` are retired. Branches that already exist under an old prefix are left alone.
- Names are lowercase kebab-case and may include a story ID. Conventional Commit types in titles are unchanged.
- There is no `main` branch. `master` stays production and `staging` stays integration.
- A check in the CI workflow validates the head branch name of every pull request (ENG-GIT-018). The only other allowed heads are `staging` and `master`, for promotion and back-merge.

## Consequences

- Fewer prefixes to choose between, and a name that is easy to validate.
- Documentation work uses `feature/`, so the prefix does not say whether a change touches code.
- The branch name check is built in roadmap phase 04. Until then the rule is enforced in review.

## Alternatives considered

- **Keep the six-prefix set:** more precise labelling, with more choices and more checks.
- **Add `docs/` back:** rejected to keep to the three prefixes the owner chose.

## Related

ADR-0008, ADR-0015, ENG-GIT-001, ENG-GIT-003, ENG-GIT-018, `docs/development/git-workflow.md`.

## Review trigger

A second maintainer joins, or the prefixes prove too coarse.
