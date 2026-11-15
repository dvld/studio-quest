# Environments

Status: roadmap phase 04, milestone M9. Part of the [engineering constitution](constitution.md). Terms are defined in the [glossary](../product/glossary.md). The account and environment decisions are [ADR-0006](../adr/0006-single-aws-account.md) and [ADR-0025](../adr/0025-aws-account-and-environments.md). Cost and budgets are in [environments-and-cost.md](../architecture/environments-and-cost.md).

This document states the conventions every environment follows. It introduces no new rule. The rules it applies are in [backend-standards.md](backend-standards.md) and [security-standards.md](security-standards.md).

**No environment exists yet.** Nothing has been provisioned or deployed. The backend in `amplify/` is local code that type-checks.

## The environments

| Environment | Source | Who deploys | When it is created |
|---|---|---|---|
| Developer sandbox | A developer's working copy, through `ampx sandbox` | The developer, with personal credentials | With the offline spike (Phase 05), after gate G3 is approved |
| Staging | The `staging` branch | Amplify Hosting, on merge | After gate G2 (frontend hosting) and the backend roadmap phases |
| Production | The `master` branch | Amplify Hosting, on merge | After staging, before public launch |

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

## Before the first deployment

The gates in the roadmap phase 04 plan apply: G1 budgets, G2 frontend hosting, G3 the developer sandbox and the Node 24 Lambda check (R-03). The provisional Cognito settings are verified first (ADR-0019). Each gate needs your approval.
