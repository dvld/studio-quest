# Repository Settings

Status: roadmap phase 04, milestone M10. Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md). The Git rules are in [git-workflow.md](git-workflow.md) and the security rules in [security-standards.md](security-standards.md).

These are the GitHub settings for gate G4. You apply them; the commands below are for you to run. Nothing in this document was changed by the scaffold work. The current state was read with `gh api` on 2026-11-14.

**Two required features are not available on the current plan.** The repository is private and owned by a personal account on GitHub Free. On that plan GitHub offers neither branch protection nor rulesets for private repositories (the API returns 403, "Upgrade to GitHub Pro"), and secret scanning is not offered for user-owned private repositories on any personal plan. The options are in [ADR-0039](../adr/0039-github-plan-and-branch-protection.md), which needs your decision.

## Required status checks

The `ci.yml` jobs below are the required checks for `master` (ENG-GIT-020). Each job's `name` equals its key, so the check names are stable. `tools/ci-check` fails if one is renamed or removed.

| Check | What it runs |
|---|---|
| `docs` | The documentation checker |
| `format` | `prettier --check` |
| `lint` | ESLint, the lint fixture suite, rule coverage (warning mode) |
| `typecheck` | `tsc` for the libraries, the tooling, the end-to-end tests and the backend |
| `architecture` | Library boundaries, the workflow lint, the hosting drafts, and the tests of those tools |
| `unit` | Library tests with coverage thresholds, then the application tests |
| `build` | Product build, CSS and PWA checks, validation build, compatibility and backend checks |
| `e2e` | The browser suite in Chromium |
| `audit` | `npm audit --omit=dev --audit-level=high` |
| `pr-title` | Conventional Commit title with an allowed scope |
| `branch-name` | Allowed branch prefix |

`compat` is not required. It runs only when started by hand (decision D-05).

## Settings and their current state

| Area | Setting | Wanted | Now | Rule |
|---|---|---|---|---|
| Visibility | Private | Private | Private | ENG-SEC-012 |
| `master` | Require a pull request, no approving review | On | Not available on Free | ENG-GIT-001, ADR-0015 |
| `master` | Require the checks above, branch up to date | On | Not available on Free | ENG-GIT-020 |
| `master` | Block force pushes and deletion, include administrators | On | Not available on Free | ENG-SEC-012 |
| `staging` | Block force pushes and deletion | On | Not available on Free | ENG-GIT-001 (convention for pull requests) |
| Merging | Squash merge and merge commits allowed, rebase merge off | Rebase off | Rebase on | ENG-GIT-003 |
| Merging | Squash commit title and message from the pull request | Pull request title and body | Commit or pull request title | ENG-GIT-010 |
| Merging | Delete head branches after merge | On | Off | Hygiene |
| Actions | Allow only actions created by GitHub | On | All actions allowed | ENG-SEC-013 |
| Actions | Require actions to be pinned to a full commit SHA | On | Off | ENG-SEC-013 |
| Actions | Default token permissions read-only, Actions may not approve pull requests | On | On | ENG-GIT-022 |
| Security | Secret scanning with push protection | On | Not available for a user-owned private repository | ENG-SEC-010 |
| Security | Dependabot alerts | On | Off | ENG-SEC-020 |
| Security | Dependabot security and version updates | Off, not approved | Off | Dependency update automation is not approved |
| Variables | `PRIMENG_LICENSE_KEY` repository variable | Optional | Not set, so CI builds show the license notice | ADR-0032 |

## Commands for the settings that work on the current plan

Merge settings:

```
gh api -X PATCH repos/dvld/studio-quest \
  -F allow_rebase_merge=false -F allow_squash_merge=true -F allow_merge_commit=true \
  -F delete_branch_on_merge=true \
  -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=PR_BODY
```

Actions, allowing GitHub's own actions only and requiring SHA pins:

```
gh api -X PUT repos/dvld/studio-quest/actions/permissions \
  -F enabled=true -f allowed_actions=selected -F sha_pinning_required=true
gh api -X PUT repos/dvld/studio-quest/actions/permissions/selected-actions \
  -F github_owned_allowed=true -F verified_allowed=false
```

Dependabot alerts:

```
gh api -X PUT repos/dvld/studio-quest/vulnerability-alerts
```

The PrimeNG key, if CI builds should run with it. It is read from the prompt, so it never appears in your shell history or in chat:

```
gh variable set PRIMENG_LICENSE_KEY --repo dvld/studio-quest
```

## Commands once branch protection is available

These need GitHub Pro or an organization plan (ADR-0039). The payload is generated from the required check list, so it cannot drift from the workflow:

```
node tools/ci-check/check-workflow.mjs --protection-json > /tmp/protection.json
gh api -X PUT repos/dvld/studio-quest/branches/master/protection --input /tmp/protection.json
```

It requires a pull request with no approving review (ADR-0015), requires every check above with the branch up to date, includes administrators, requires resolved conversations, and blocks force pushes and deletion.

## Checking the result

```
gh api repos/dvld/studio-quest --jq '{visibility, allow_rebase_merge, delete_branch_on_merge, squash_merge_commit_title}'
gh api repos/dvld/studio-quest/actions/permissions
gh api repos/dvld/studio-quest/branches/master/protection --jq '.required_status_checks.checks[].context'
```

I have not verified that `sha_pinning_required` is accepted by the write endpoint. If the command refuses it, set it under Settings, Actions, General.
