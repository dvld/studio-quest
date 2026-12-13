# Repository Settings

Status: roadmap phase 04, milestone M10. Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md). The Git rules are in [git-workflow.md](git-workflow.md) and the security rules in [security-standards.md](security-standards.md).

These are the GitHub settings for gate G4. You apply them; the commands below are for you to run. Nothing in this document was changed by the scaffold work. The current state was read with `gh api` on 2026-11-14.

The repository is private, on a personal GitHub Free account, and stays on that plan ([ADR-0039](../adr/0039-github-plan-and-branch-protection.md)). GitHub Free offers no branch protection or rulesets for a private repository, and GitHub offers no secret scanning for a private repository owned by a personal account. They are replaced by:

- **the merge gate by convention**: merge a pull request into `master` only when every check below is green;
- **the pre-push hook** in `.githooks`, which refuses pushes to `master` and `staging` and scans what you push for credentials;
- **the `secrets` CI job**, which scans the tracked files and every commit of a pull request.

## Turn on the pre-push hook

Once per clone. It is the only control that runs before a push reaches GitHub:

```
git config core.hooksPath .githooks
```

Check that it is on with `git config --get core.hooksPath`, which prints `.githooks`. `git push --no-verify` skips it, for an emergency only.

## Status checks that must pass before merging

These `ci.yml` jobs must all be green before a merge into `master` (ENG-GIT-020). GitHub does not enforce it on this plan, so check them on the pull request before merging. Each job's `name` equals its key, so the names are stable, and `tools/ci-check` fails if one is renamed or removed.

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
| `secrets` | The secret scan of the tracked files and the pull request's commits, and its tests |
| `pr-title` | Conventional Commit title with an allowed scope |
| `branch-name` | Allowed branch prefix |

`compat` runs only when started by hand (decision D-05) and is not part of the gate.

## Settings and their current state

| Area | Setting | Wanted | Now | Rule |
|---|---|---|---|---|
| Visibility | Private | Private | Private | ENG-SEC-012 |
| `master` | Pull request with every check green, no approving review | By convention, with the pre-push hook | Not enforceable on Free | ENG-GIT-001, ENG-GIT-002, ADR-0015 |
| `master`, `staging` | No direct or force pushes, no deletion | The pre-push hook | Hook not yet turned on | ENG-GIT-005 |
| Merging | Squash merge and merge commits allowed, rebase merge off | Rebase off | Rebase on | ENG-GIT-003, ENG-GIT-004 |
| Merging | Squash commit title and message from the pull request | Pull request title and body | Commit or pull request title | ENG-GIT-010 |
| Merging | Delete head branches after merge | On | Off | Hygiene |
| Actions | Allow only actions created by GitHub | On | All actions allowed | ENG-SEC-013 |
| Actions | Require actions to be pinned to a full commit SHA | On | Off | ENG-SEC-013 |
| Actions | Default token permissions read-only, Actions may not approve pull requests | On | On | ENG-GIT-022 |
| Security | Secret scanning | The `secrets` job and the pre-push hook | Not offered by GitHub for this repository | ENG-SEC-010 |
| Security | Dependabot alerts | On | Off | ENG-SEC-020 |
| Security | Dependabot security and version updates | Off, not approved | Off | Dependency update automation is not approved |
| Variables | `PRIMENG_LICENSE_KEY` repository variable | **Required**: the `e2e` and `compat` jobs fail without it | Not set | ADR-0032, ADR-0037 |

## Commands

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

The PrimeNG key. The `e2e` and `compat` jobs require it, because an unlicensed build shows a banner that the content security policy blocks (ADR-0037). The command reads it from the prompt, so it never appears in your shell history or in chat:

```
gh variable set PRIMENG_LICENSE_KEY --repo dvld/studio-quest
```

Checking the result:

```
gh api repos/dvld/studio-quest --jq '{visibility, allow_rebase_merge, delete_branch_on_merge, squash_merge_commit_title}'
gh api repos/dvld/studio-quest/actions/permissions
git config --get core.hooksPath
```

I have not verified that `sha_pinning_required` is accepted by the write endpoint. If the command refuses it, set it under Settings, Actions, General.

## If the plan changes

On GitHub Pro or an organization plan, branch protection becomes available. The payload is generated from the check list above, so it cannot drift from the workflow, and a new ADR replaces ADR-0039:

```
node tools/ci-check/check-workflow.mjs --protection-json > /tmp/protection.json
gh api -X PUT repos/dvld/studio-quest/branches/master/protection --input /tmp/protection.json
```
