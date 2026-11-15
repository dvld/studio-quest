# ADR-0015: Do not require an approving review on master

- Status: Accepted (enforcement through branch protection replaced by ADR-0039)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 02 review decision
- Amends: ADR-0008 (the one-approving-review clause only)

## Context

ADR-0008 required one approving review before merging into `master`. GitHub does not allow an author to approve their own pull request, and the project currently has a single maintainer. The requirement would block every promotion from `staging` to `master`, and every hotfix, until a second reviewer exists.

## Decision

Branch protection on `master` requires a pull request and passing CI status checks. It does not require an approving review. Force pushes and deletion stay blocked. The rest of ADR-0008 is unchanged: squash merge into `staging`, merge commit for promotion, `staging` unprotected, and Conventional Commit titles.

The author reviews their own diff against the pull request checklists (backend, security, accessibility, documentation) before merging.

## Consequences

- Promotion and hotfixes are never blocked by the absence of a second person.
- There is no second pair of eyes on production changes. CI and the checklists are the only gate, so they carry more weight.
- When a second maintainer joins, requiring one approving review is a one-line change to branch protection, and a new ADR supersedes this one.

## Alternatives considered

- **A second GitHub account or collaborator as reviewer:** rejected as unnecessary overhead for now.
- **Required review with an administrator bypass:** keeps a rule that is bypassed every time, which adds friction without adding safety.

## Related

ADR-0008, ENG-GIT-002, ENG-GIT-003, `docs/development/git-workflow.md`.

## Review trigger

A second maintainer or contributor joins, or before production launch.
