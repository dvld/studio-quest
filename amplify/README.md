# Amplify backend

The StudioQuest backend, defined with AWS Amplify Gen 2. **Local code only.** Nothing here is synthesized against AWS or deployed in roadmap phase 04, and no `ampx` command is run. Writing these files is not provisioning.

| File | Contents |
|---|---|
| `backend.ts` | `defineBackend({ auth, data })`, plus the password policy on the user pool |
| `auth/resource.ts` | Email sign-in, optional TOTP multi-factor, email-only recovery (ADR-0019, provisional) |
| `data/resource.ts` | A one-model placeholder schema with owner authorization. Replaced in the data modeling roadmap phase |
| `functions/_template/` | The pattern for every Lambda function. Not imported by `backend.ts` until gate G3 |

## Checks

```
npm run typecheck                                  # includes amplify/tsconfig.json
npm run lint
node tools/amplify-check/check-amplify.mjs         # backend rules, see below
```

`tools/amplify-check` fails when a function does not set `runtime: 24`, memory, timeout or a finite log retention (ENG-BE-040, ENG-BE-042), when the template is wired in before gate G3, when a model has no authorization rule or uses public, guest or every-user access (EP-AUTH), when the default authorization mode is not the user pool, when the password minimum drops below 12 (ADR-0019), when a definition contains a credential-like literal or reads `process.env` (ENG-BE-050), or when `amplify_outputs.json`, `.amplify/` or `.env` files would be committed (ENG-SEC-011).

## Rules for this folder

- Every `defineFunction` sets `runtime: 24`, `memoryMB`, `timeoutSeconds` and `logging.retention`. Copy `functions/_template`.
- Handlers are thin. Business rules live in `libs/*`, imported as `@studioquest/<module>`.
- Secrets use `secret()` from `@aws-amplify/backend`. Never code, environment files or committed configuration.
- Authorization is default-deny. Every model has an owner rule.
- The region is us-east-2 and is set by the deploying environment.

## Not done in roadmap phase 04

- **No synthesis.** Amplify Gen 2 reads its backend identity from CDK context that `ampx` supplies, and it fails without it. A local synth test would mean emulating that context, which the plan rules out for now. The typed API and the source checks are the tests.
- **No sandbox or deployment.** The sandbox comes with the offline spike (Phase 05, gate G3). Staging and production come later, after their own approvals.
- **No verified Cognito settings.** The values follow ADR-0019 and are provisional. ADR-0019 lists what must be checked first.

Packages, all development dependencies and exact pins: `@aws-amplify/backend` 1.25.1, `@aws-amplify/backend-cli` 1.10.0, `aws-cdk-lib` 2.276.0, `constructs` 10.8.1. The audit findings in this tree are recorded in [ADR-0038](../docs/adr/0038-amplify-backend-packages-and-audit-findings.md).
