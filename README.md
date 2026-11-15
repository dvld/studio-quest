# StudioQuest

StudioQuest is a standalone, DAW-independent audio engineering productivity application. It helps engineers plan, run and review recording, editing, mixing and mastering work with guided workflows, estimates, trustworthy time tracking, and offline support.

This repository is private and proprietary (see `LICENSE`).

## Status

The product, engineering and architecture documentation is complete and approved. The repository scaffold is being built in small milestones (roadmap phase 04, see `.kiro/specs/phase-04-scaffold/`). The Angular application is a placeholder page; the shell and the product features come later.

## Requirements

- Node.js 24.22.3 (minimum 24.15.0). The version is pinned in `.nvmrc`.

With nvm:

```
nvm install
nvm use
```

`.npmrc` sets `engine-strict=true` and `save-exact=true`, so installs fail on the wrong Node version and dependencies are pinned to exact versions.

Once per clone, turn on the pre-push hook. It refuses pushes to `master` and `staging` and scans the commits you push for credentials (ADR-0039):

```
git config core.hooksPath .githooks
```

## Commands

Run these from the repository root.

```
npm ci                 install exactly what the lockfile says
npm run format:check   check formatting with Prettier
npm run format         fix formatting
npm run docs           verify the documentation (requirements, stories, rules, ADRs, links)
npm run docs:write     verify and regenerate generated tables
npm start              serve the application at http://localhost:4200
npm run build          production build
npm test               unit tests
npm run verify         run every check that exists so far
```

More commands arrive with each milestone.

## Where things are

| Path                 | Contents                                                      |
| -------------------- | ------------------------------------------------------------- |
| `apps/web/`          | Angular application                                           |
| `docs/product/`      | Vision, personas, features, rules, stories, tiers, MVP        |
| `docs/development/`  | Engineering constitution and standards                        |
| `docs/architecture/` | System architecture, offline design, risk and decision logs   |
| `docs/adr/`          | Architectural decision records                                |
| `.kiro/`             | Steering files and feature specs                              |
| `tools/docs-check/`  | Dependency-free documentation checker                         |
| `.github/workflows/` | Continuous integration                                        |

Start with `docs/development/constitution.md` for how the project is built, and `docs/architecture/README.md` for how it is designed.

## Branches

`master` is production and `staging` is integration. Work branches use `feature/`, `fix/` or `chore/` and are created from `staging`. Pull requests into `staging` are squash merged, and `staging` is promoted to `master` with a merge commit. See `docs/development/git-workflow.md`.
