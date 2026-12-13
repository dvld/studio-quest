# Environments

Status: roadmap phase 04, milestone M9, updated after gate G2 (2026-12-13). Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md). The account and environment decisions are [ADR-0006](../adr/0006-single-aws-account.md) and [ADR-0025](../adr/0025-aws-account-and-environments.md). Cost and budgets are in [environments-and-cost.md](../architecture/environments-and-cost.md).

This document states the conventions every environment follows. It introduces no new rule. The rules it applies are in [backend-standards.md](backend-standards.md) and [security-standards.md](security-standards.md).

**Frontend hosting exists. No backend environment exists yet.** The Amplify Hosting app `studio-quest` (app ID `d199bz533jaa70`, us-east-2) serves the frontend of `master` and `staging` (gate G2, verified 2026-12-13). The owner created it directly rather than through a planned gate step, and it was then checked against this document. It has no backend. The backend in `amplify/` is local code that type-checks.

## The environments

| Environment | Source | Who deploys | When it is created |
|---|---|---|---|
| Developer sandbox | A developer's working copy, through `ampx sandbox` | The developer, with personal credentials | With the offline spike (Phase 05), after gate G3 is approved |
| Staging | The `staging` branch | Amplify Hosting, on merge | Frontend: exists since gate G2 (https://staging.d199bz533jaa70.amplifyapp.com). Backend: after the backend roadmap phases |
| Production | The `master` branch | Amplify Hosting, on merge | Frontend: exists since gate G2 (https://master.d199bz533jaa70.amplifyapp.com), not publicly launched. Backend: after staging, before public launch |

There are no per-feature-branch environments. All three share one AWS account in us-east-2 until the account review before public launch (ADR-0025).

## Conventions

- **Region.** us-east-2, set by the deploying environment. Code never chooses another region.
- **Names and tags.** Every resource name and tag carries the environment name, so a cost line or an alarm always says which environment it belongs to.
- **Budgets before deployment.** An AWS Budget exists for an environment before anything is deployed to it (gate G1).
- **Secrets.** Only through Amplify `secret()`, set per environment in the Amplify console or with `ampx sandbox secret`. Never in code, environment files, committed configuration, logs or CI output (ENG-BE-050, ENG-SEC-011).
- **Generated files.** `amplify_outputs.json`, `.amplify/` and every `.env*` file except `.env.example` are ignored by git. `tools/amplify-check` fails if git would commit one.
- **Front-end configuration.** The PrimeNG license key reaches builds through the `PRIMENG_LICENSE_KEY` environment variable: a GitHub repository variable in CI, an Amplify environment variable in hosting, and the gitignored `apps/web/.env.local` on a developer machine (ADR-0032).
- **Permissions.** Least-privilege IAM. A wildcard needs an ADR.
- **Cost.** On-demand DynamoDB. No provisioned capacity, always-on resources or real-time subscriptions without an ADR or a spec. No unbounded scans.
- **CI has no AWS credentials.** GitHub Actions validates code only. Deployment is done by Amplify Hosting from the branch.

## Data across environments

- Each environment has its own Cognito user pool, its own tables and its own secrets. No data is copied between them.
- Tests and demos use synthetic data only (ENG-SEC-041). Production data never reaches staging or a sandbox.

## Hosting files (gate G2)

Two files at the repository root configure the Amplify Hosting app. The app's console build specification is the empty default and its console custom headers are empty, so these files are what Amplify uses.

- `amplify.yml`, the build specification. **Frontend only**: it has no backend section, so a build creates no Cognito, AppSync or DynamoDB resource. It uses the monorepo format with `appRoot: apps/web`, installs and builds from the repository root, installs the Node version in `.nvmrc` with `nvm` and prints `node --version`, the evidence for risk R-02. `engine-strict` stops the install on an older Node.
- `customHttp.yml`, the response headers. It is generated from `tools/hosting/security-headers.mjs` (`npm run hosting:write`), the same definitions the end-to-end suite serves the product with, so the tested headers and the deployed headers cannot differ. Its content security policy is profile P3 ([ADR-0037](../adr/0037-content-security-policy-profile.md), accepted).

`tools/hosting/check-hosting.mjs` fails when either file breaks these rules or `customHttp.yml` was edited by hand.

Steps that are set in the Amplify app, not in a file:

- `AMPLIFY_MONOREPO_APP_ROOT` set to `apps/web`.
- `PRIMENG_LICENSE_KEY` as an environment variable.
- A rewrite so that application routes serve `index.html`: source `</^[^.]+$|\.(?!(css|gif|ico|jpg|js|json|png|svg|txt|webmanifest|webp|woff|woff2)$)([^.]+$)/>`, target `/index.html`, type 200 (rewrite).

Verified at gate G2 on 2026-12-13 (`master` job 3, `staging` job 4):
- The default build image has `nvm`, and `nvm install` and `nvm use` read `.nvmrc`. Both builds print Node v24.22.3 (R-02 Closed).
- The build finds `PRIMENG_LICENSE_KEY`, and `check:css` and `check:pwa` pass inside the Amplify build.
- Every response carries the P3 headers. The exact-path patterns apply: `/index.html`, `/ngsw-worker.js`, `/ngsw.json` and `/manifest.webmanifest` return `Cache-Control: no-cache`. Hashed assets keep Amplify's default `public, max-age=0, s-maxage=31536000`.
- In Chromium, `/` and `/projects` on both sites load with status 200, no CSP violations, no console errors and no license banner (R-05 Closed). Missing files such as `/missing.js` still return 404.
- The app first had a `/<*>` rule with type `404-200`, which served deep links with status 404. It was replaced with the rule above.

## Before the first deployment

The gates in the roadmap phase 04 plan apply: G1 budgets, G2 frontend hosting, G3 the developer sandbox and the Node 24 Lambda check (R-03). The provisional Cognito settings are verified first (ADR-0019). Each gate needs your approval.
