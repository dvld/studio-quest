# ADR-0039: Stay on GitHub Free, and replace branch protection and secret scanning with local and CI checks
- Status: Accepted
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 milestone M10, gate G4
## Context
Several approved rules assumed repository features:
- ENG-GIT-001, ENG-GIT-002, ENG-GIT-005 and ENG-GIT-020: changes reach `master` through pull requests, the CI jobs are required checks, and force pushes and deletion are blocked, all enforced by branch protection.
- ENG-SEC-012: the repository stays private and branch protection on `master` is enabled.
- ENG-SEC-010, ENG-BE-050, ENG-DOC-009 and ENG-GIT-017: GitHub secret scanning with push protection.

The repository is private and owned by a personal account on GitHub Free. Reading the settings on 2026-11-14 showed:
- Branch protection and rulesets return HTTP 403 ("Upgrade to GitHub Pro or make this repository public"). GitHub's documentation says protected branches and rulesets in private repositories need GitHub Pro, Team or Enterprise.
- Secret scanning reports no status. GitHub's documentation says secret scanning can be enabled on free public repositories that a user owns, and on organization repositories with GitHub Secret Protection. It is not offered for a private repository owned by a personal account, on any personal plan.
## Decision
The owner keeps GitHub Free. The missing features are replaced as follows.
- **Merge gate by convention.** CI runs every job on every pull request. A pull request into `master` is merged only when every check is green. GitHub cannot enforce this, so the owner checks it before each merge.
- **A pre-push hook**, `.githooks/pre-push`, enabled once per clone with `git config core.hooksPath .githooks`. It refuses every push to `master` and `staging`, so those branches change only through pull requests and are never force-pushed. It also runs the secret scan on the commits about to be pushed and refuses the push on a finding. This is the closest replacement for push protection: a secret stopped there never reaches GitHub.
- **A `secrets` CI job** runs `tools/secret-scan` on the tracked files and on every commit of the pull request. It looks for high-confidence credential shapes (AWS keys, private keys, GitHub, npm, Slack, Stripe and Google tokens, an assigned PrimeNG key) and for files that must never be tracked (`.env*`, `amplify_outputs.json`, `.amplify/`, the generated runtime config, key files). It never prints a value.
- The rules are reworded to name these controls: ENG-GIT-001, ENG-GIT-002, ENG-GIT-005, ENG-GIT-017, ENG-GIT-020, ENG-SEC-010, ENG-SEC-012, ENG-BE-050 and ENG-DOC-009. Their tags do not change.
- ADR-0015 still holds: no approving review is required. Its enforcement through branch protection is replaced by this ADR.
## Consequences
- Nothing on GitHub stops a direct push to `master` or a merge with a failing check. The hook works only where it is enabled, and `git push --no-verify` skips it. The protection is the owner's discipline, helped by the hook and by CI.
- The secret scan catches less than GitHub's scanner. It checks fixed shapes only, and a generic password or an unknown token format passes. A secret that was pushed must still be rotated.
- The synthetic credential-shaped samples that the milestone M9 tests added are in the history. They are not credentials, and the test files now build such samples at run time. History cannot be changed, and a range that includes that commit (the promotion of `staging` into `master`) would fail. They are recorded in `tools/secret-scan/reviewed-findings.json`, which allows only the named patterns in one file of one commit, each with a reason. A new entry is a reviewed change like any other, and must never be used for a real credential: a real one is rotated.
- The scanner is one more tool to maintain, with its own tests.
## Alternatives considered
- **GitHub Pro:** enforces branch protection and the required checks for a small monthly fee. Secret scanning is still not available. Declined by the owner for now.
- **An organization on GitHub Team with GitHub Secret Protection:** every feature in the rules, for a fee per user and per active committer. The repository would move, which changes its URL and owner.
- **A third-party secret scanner (for example gitleaks):** more patterns, but an unapproved dependency or binary. The in-repository scanner is enough for the credentials this project handles.
- **Make the repository public:** rejected. The code is proprietary, and ENG-SEC-012 requires it to stay private.
## Related
ENG-GIT-001, ENG-GIT-002, ENG-GIT-005, ENG-GIT-017, ENG-GIT-020, ENG-SEC-010, ENG-SEC-011, ENG-SEC-012, ENG-BE-050, ENG-DOC-009, ADR-0015, decision D-12 (gate G4), [repository-settings.md](../development/repository-settings.md).
## Review trigger
A second maintainer, a change of GitHub plan, a secret that the scan missed, or public launch.
