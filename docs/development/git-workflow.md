# Git Workflow and Continuous Integration

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md).

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Branches

| Branch | Purpose | Environment | Protection |
|---|---|---|---|
| `master` | Production | Production | Protected |
| `staging` | Integration | Staging | Not protected |
| `feature/...` | New capability, and any change that is not a fix or a chore, including documentation | None | None |
| `fix/...` | Bug fixes | None | None |
| `chore/...` | Tooling, dependencies, CI, refactoring and tests with no behavior change | None | None |
| `spike/...` | Throwaway investigation code. Never merged (see the spike program) | None | None |
| `hotfix/...` | Urgent production fixes, created from `master` | None | None |

`feature/`, `fix/` and `chore/` branches are short-lived work branches, created from `staging` (ADR-0028). The earlier prefixes `feat/`, `docs/`, `refactor/` and `test/` are retired. Branches that already existed under an old prefix are left as they are.

Work branches do not get their own cloud environments (ENG-BE-031). Developers use a personal sandbox when they need a backend.

Branch names are lowercase and kebab-case, and include a story ID when the work implements a story, for example `feature/time-tracking-us-tmr-001-start-timer`. There is no `main` branch.

## Flow

```mermaid
graph LR
  F["feature, fix or chore branch"] -->|PR, squash merge| S[staging]
  S -->|PR, merge commit, CI checks| M[master]
  H[hotfix/... branch] -->|PR, CI checks| M
  M -->|PR, merge commit| S
```

1. Create a work branch from `staging`.
2. Open a pull request into `staging`. CI must pass. Merge with **squash**. The squash commit message is the PR title, so the title is a Conventional Commit.
3. `staging` deploys to the staging environment. Integration and end-to-end tests run there.
4. When staging is verified, open a promotion pull request from `staging` into `master`. It needs passing CI checks. Merge with a **merge commit**, which keeps the individual feature commits visible in production history.
5. `master` deploys to production.
6. Hotfix: branch from `master`, open a pull request into `master` (passing checks), then open a pull request that merges `master` back into `staging` with a merge commit, so the branches do not diverge.

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-GIT-001 | All changes reach `staging` and `master` through pull requests. No direct pushes. | review, ci | Convention, because GitHub Free has no branch protection for this private repository (ADR-0039); the pre-push hook in `.githooks` refuses pushes to `master` and `staging`; CI runs on every pull request |
| ENG-GIT-002 | A pull request into `master` is merged only when every CI status check has passed. No approving review is required (ADR-0015). `master` is never force-pushed or deleted. GitHub Free cannot enforce this on a private repository, so the owner checks it before each merge (ADR-0039). | review | Pull request checks reviewed before merging; the pre-push hook |
| ENG-GIT-003 | Pull requests into `staging` use squash merge. Promotion from `staging` to `master`, and the back-merge after a hotfix, use a merge commit. GitHub applies merge methods at the repository level, so the per-branch rule is a convention checked in review. | review | Repository merge settings and code review |
| ENG-GIT-004 | Rebase merging is disabled on the repository. | review | Repository settings |
| ENG-GIT-005 | Force pushes to `master` and `staging` are forbidden. Their history is never rewritten. | review | Convention; the pre-push hook refuses every push to `master` and `staging` (ADR-0039) |
| ENG-GIT-006 | Work branches are deleted after merge. | review | Repository setting "automatically delete head branches" |

### Reviews

An approving review is not required on `master`, because GitHub does not let an author approve their own pull request and the project currently has a single maintainer (ADR-0015). The gate on `master` is the pull request and the passing CI checks. The author still reviews their own diff against the pull request checklists before merging. If a second maintainer joins, requiring one approving review becomes necessary, and branch protection needs a paid GitHub plan or an organization; both are recorded in a new ADR (ADR-0039).

## Commits and pull requests

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-GIT-010 | Pull request titles and commit messages follow Conventional Commits: `type(scope): summary`. Types: `feat`, `fix`, `docs`, `test`, `refactor`, `perf`, `build`, `ci`, `chore`, `revert`. | ci | PR title check in the CI workflow |
| ENG-GIT-011 | Scope is one of the module names (`identity`, `entitlements`, `projects`, `knowledge`, `sync`, `time-tracking`, `workflow-engine`, `estimation-engine`, `analytics`, `shared-kernel`), or `web`, `amplify`, `docs`, `ci`, `deps`, `repo`. | ci | PR title check |
| ENG-GIT-012 | A breaking change is marked with `!` after the scope and explained in the body. | review | Code review |
| ENG-GIT-013 | The pull request description says what changed and why, lists the story, rule and enforcement point IDs it implements (`US-*`, `BR-*`, `EP-*`), says how it was tested, and ticks the relevant checklists (backend, security, accessibility). | review | Pull request template (added in roadmap phase 04) |
| ENG-GIT-014 | Pull requests are small and focused on one purpose. | review | Code review |
| ENG-GIT-015 | Hooks are never skipped (`--no-verify`) and `git config` is not changed to bypass checks. | review | Convention |
| ENG-GIT-016 | Kiro sessions do not commit or push unless the user asks. When asked, they stage files by name, never with a blanket add, and they flag files that may contain secrets. | review | Steering rule |
| ENG-GIT-018 | Pull request head branches are named `feature/<name>`, `fix/<name>`, `chore/<name>`, `hotfix/<name>` or `spike/<name>` in lowercase kebab-case. The only other allowed heads are `staging` (promotion into `master`) and `master` (back-merge into `staging`). Spike branches are never merged. | ci | Branch name check in the `ci.yml` workflow (roadmap phase 04) |
| ENG-GIT-017 | Generated and sensitive files are not committed: build output, coverage output, `node_modules`, `amplify_outputs.json`, `.env*` (ENG-SEC-011). | review | `.gitignore`; the secret scan (`tools/secret-scan`) refuses these file names |

Local pre-commit hooks are not part of the baseline. Adding a hook manager is a new dependency, and CI is the enforcement. Local hooks can be proposed later.

## Continuous integration with GitHub Actions

GitHub Actions is approved as the CI provider. Amplify Hosting performs builds and deployment of the application, and GitHub Actions performs verification.

### A short primer

A workflow is a YAML file in `.github/workflows/`. GitHub starts it on an event, such as a pull request or a push. A workflow has jobs, and a job has steps that run on a GitHub-hosted runner. The jobs that must pass before merging are listed under ENG-GIT-020. On GitHub Free they are a convention, not an enforced setting (ADR-0039). Workflow files are code and are reviewed like code.

### Planned workflows (created in roadmap phase 04)

| Workflow | Trigger | Jobs |
|---|---|---|
| `ci.yml` | Pull requests into `staging` or `master` | `format` (Prettier check), `lint` (ESLint), `typecheck` (`tsc --build`), `boundaries` (library dependency check), `test` (Vitest with coverage thresholds and the rule coverage check), `build` (Angular production build), `audit` (`npm audit`), `pr-title` (Conventional Commits check) |
| `e2e.yml` | After a deployment to staging, and on demand | Integration tests against staging, and the Playwright journeys (J1 to J5) |

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-GIT-020 | The status checks that must all pass before a merge into `master` are the `ci.yml` jobs listed above. | review | Pull request checks reviewed before merging; `tools/ci-check` keeps the job names stable |
| ENG-GIT-021 | Workflows use Node from `.nvmrc`, install with `npm ci`, and cache npm downloads. | ci | Workflow configuration |
| ENG-GIT-022 | Workflows declare minimal permissions (`contents: read`), set job timeouts, and use concurrency groups that cancel superseded runs. | review | Workflow review |
| ENG-GIT-023 | Only official GitHub-maintained actions are used, pinned to a full commit SHA. Other actions need approval. The PR title check is a short inline script, not a third-party action. | review | Workflow review |
| ENG-GIT-024 | Secrets are never printed. No AWS credentials are stored in GitHub for the CI checks. Deployment is performed by Amplify Hosting. If CI ever needs AWS access, it uses short-lived credentials through OIDC and an ADR. | review | Workflow review |
| ENG-GIT-025 | CI is fast and deterministic. A change that makes it slower or flakier is treated as a defect. | review | Code review |

Operating notes:
- GitHub-hosted runners for private repositories consume minutes from the account plan. Check the plan limits when the workflows are created, and keep jobs efficient.
- Amplify Hosting is connected to the repository and builds `staging` and `master`. Its build specification is `amplify.yml`, created in roadmap phase 04 and finalized for production in roadmap phase 15. Whether its build image supports Node 24 is verified then.
