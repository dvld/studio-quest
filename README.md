# StudioQuest

StudioQuest is a standalone, DAW-independent audio engineering productivity application. It helps engineers plan, run and review recording, editing, mixing and mastering work with guided workflows, estimates, trustworthy time tracking, and offline support.

This repository is private and proprietary (see `LICENSE`).

## Status

The product, engineering and architecture documentation is complete and approved. Roadmap phase 04 built the foundation (see `.kiro/specs/phase-04-scaffold/`): the application shell, ten domain libraries, the Amplify backend definition as local code, the tests and CI. No product feature is implemented yet, and nothing is deployed. How each automated rule is enforced is in `docs/development/enforcement-status.md`.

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
npm test               library, application and tool tests
npm run lint           ESLint
npm run typecheck      TypeScript for every project
npm run build:validation  the compatibility validation build
npm run build:catalog     the design system catalog (not deployed)
npm run e2e            browser tests (build first; needs the PrimeNG key and npx playwright install chromium)
npm run verify         every check, in the order CI runs them
```

The end-to-end tests are described in `tests/e2e/README.md`.

## Where things are

| Path                 | Contents                                                      |
| -------------------- | ------------------------------------------------------------- |
| `apps/web/`          | Angular application                                           |
| `docs/product/`      | Vision, personas, features, rules, stories, tiers, MVP        |
| `docs/development/`  | Engineering constitution and standards                        |
| `docs/architecture/` | System architecture, offline design, risk and decision logs   |
| `docs/adr/`          | Architectural decision records                                |
| `.kiro/`             | Steering files and feature specs                              |
| `tools/`             | Dependency-free checks run by CI (one folder per check)       |
| `tests/e2e/`         | Playwright end-to-end, accessibility and compatibility tests  |
| `amplify/`           | Amplify Gen 2 backend definition (local code only)            |
| `libs/`              | Ten framework-free domain libraries                           |
| `.github/workflows/` | Continuous integration                                        |

Start with `docs/development/constitution.md` for how the project is built, and `docs/architecture/README.md` for how it is designed.

## Branches

`master` is production and `staging` is integration. Work branches use `feature/`, `fix/` or `chore/` and are created from `staging`. Pull requests into `staging` are squash merged, and `staging` is promoted to `master` with a merge commit. See `docs/development/git-workflow.md`.
