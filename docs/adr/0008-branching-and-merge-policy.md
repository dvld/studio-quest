# ADR-0008: Adopt the staging and master branching model

- Status: Accepted (the approving-review clause is amended by ADR-0015, and the work branch prefixes by ADR-0028)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 and Phase 02 plan approvals

## Context

The project needs an integration branch for staging tests and a stable production branch, with a clean history and a review gate before production.

## Decision

- `master` is production and `staging` is integration.
- Work branches are created from `staging` and merged into it by pull request using **squash** merge.
- `staging` is promoted to `master` by pull request using a **merge commit**.
- `master` is protected: pull request required, one approving review required, CI checks required, no force pushes, no deletion.
- `staging` is not protected.
- Hotfixes branch from `master`, merge into `master` with a review, and are merged back into `staging`.
- Pull request titles follow Conventional Commits with scopes for modules, `web`, `amplify`, `docs`, `ci`, `deps` and `repo`.

## Consequences

- A clean, readable `staging` history, and a `master` history that still shows the individual changes in each promotion.
- GitHub merge methods are a repository-level setting, so using squash for one target and merge commits for another is a convention checked in review.
- A required review is awkward for a solo maintainer, because an author cannot approve their own pull request. The options are recorded in the Git workflow document and the choice is still open.

## Alternatives considered

- **Trunk-based development with a single `main`:** simpler, but no integration stage before production.
- **Squash for promotion too:** loses the per-change history on `master`.

## Related

ENG-GIT-001 to ENG-GIT-006, `docs/development/git-workflow.md`.

## Review trigger

The team grows, or the review requirement blocks the work.
