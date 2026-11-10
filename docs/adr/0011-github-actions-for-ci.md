# ADR-0011: Use GitHub Actions for continuous integration

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 02 plan approval

## Context

The repository is on GitHub. Amplify Hosting builds and deploys the application, but verification (format, lint, types, tests, audit, boundaries, PR titles) needs a CI system. GitHub Actions was not on the originally approved technology list. The project owner has not used it before and approved it for this project.

## Decision

GitHub Actions is the CI provider. Amplify Hosting continues to build and deploy. Workflows live in `.github/workflows/`, are created in the scaffold roadmap phase, use minimal permissions, use only official GitHub-maintained actions pinned to a commit SHA, install with `npm ci`, and do not hold AWS credentials.

## Consequences

- Required status checks can gate merges to `master`.
- CI minutes on private repositories count against the account plan.
- Workflow files are code and are reviewed. A short primer is included in the Git workflow document.

## Alternatives considered

- **AWS-native CI (CodeBuild, CodePipeline):** more AWS setup and a second system to learn.
- **Amplify Hosting build only:** cannot gate pull requests with the full set of checks.

## Related

ENG-GIT-020 to ENG-GIT-025, ENG-SEC-013, `docs/development/git-workflow.md`.

## Review trigger

CI cost or reliability becomes a problem, or CI needs AWS access.
