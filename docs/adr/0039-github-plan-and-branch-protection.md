# ADR-0039: Choose how to enforce branch protection and secret scanning on a private repository
- Status: Proposed. Needs the project owner's decision.
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 milestone M10, gate G4
## Context
Several approved rules assume repository features:
- ENG-GIT-001 and ENG-GIT-020: changes reach `master` through pull requests, and the CI jobs are required checks, enforced by branch protection.
- ENG-SEC-012: the repository stays private and branch protection on `master` is enabled.
- ENG-SEC-010: GitHub secret scanning with push protection is enabled.

The repository is private and owned by a personal account on GitHub Free. Reading the settings on 2026-11-14 showed:
- Branch protection and rulesets return HTTP 403 ("Upgrade to GitHub Pro or make this repository public"). GitHub's documentation says protected branches and rulesets in private repositories need GitHub Pro, Team or Enterprise.
- Secret scanning reports no status. GitHub's documentation says secret scanning can be enabled on free public repositories that a user owns, and on organization repositories with GitHub Secret Protection. It is not offered for private repositories owned by a personal account.

Today nothing stops a direct push to `master` or a merge with a failing check, except the convention.
## Decision (proposed)
- **Upgrade the personal account to GitHub Pro.** Branch protection on `master` then enforces ENG-GIT-001, ENG-GIT-020 and ENG-SEC-012, with the payload in [repository-settings.md](../development/repository-settings.md). A small monthly fee applies (check current pricing).
- **Add a compensating secret scan**, because no personal plan offers secret scanning for a private repository. It is a dependency-free check in CI for credential patterns (for example AWS keys, private keys and tokens), run on every pull request. ENG-SEC-010 is reworded to name it.
- Revisit the move to an organization with GitHub Team and Secret Protection when there are collaborators or before public launch.
## Consequences
- Until the upgrade, `master` is protected by convention only.
- The compensating scan catches less than GitHub's scanner and cannot block a push, only fail a pull request. A secret that reaches a pushed branch must still be rotated.
- The required check names are generated from the workflow, whichever option is chosen.
## Alternatives considered
- **An organization on GitHub Team with GitHub Secret Protection:** everything in the rules becomes available. A fee per user for Team and per active committer for Secret Protection. The repository moves, which changes its URL and owner.
- **Stay on GitHub Free:** the CI jobs keep running on every pull request but are not enforced, and merging stays a manual discipline. ENG-GIT-001, ENG-GIT-020, ENG-SEC-010 and ENG-SEC-012 would be reworded to match.
- **Make the repository public:** rejected. The code is proprietary, and ENG-SEC-012 requires it to stay private.
## Related
ENG-GIT-001, ENG-GIT-003, ENG-GIT-020, ENG-SEC-010, ENG-SEC-012, ENG-SEC-013, ADR-0015, decision D-12 (gate G4).
## Review trigger
Your decision, a change of GitHub plan, or the first collaborator.
