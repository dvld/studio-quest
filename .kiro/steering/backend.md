---
inclusion: fileMatch
fileMatchPattern: 'amplify/**'
---

# Backend Standards (summary)

Full rules: `docs/development/backend-standards.md` and `docs/development/security-standards.md`. Enforcement points are defined in `docs/product/tiers.md`.

- Region us-east-2, set explicitly. Environments: developer sandbox, staging (`staging` branch), production (`master` branch). No per-feature-branch environments. Do not provision anything without approval for the roadmap phase.
- Authorization is default-deny. Owner-based rules on every model (EP-AUTH). Entitlements, limits and capabilities are enforced on the backend (ADR-0013).
- Handlers and resolvers are thin. Business rules live in `libs/*`.
- Validate all input and reject unknown fields. Every client mutation carries an idempotency key (EP-IDM). Updates to mutable entities are conditional on a version (EP-VER). Quantity limits use a conditional counter (EP-CNT). One active timer per user (EP-TMR).
- Typed error codes: `ENTITLEMENT_EXCEEDED`, `CAPABILITY_NOT_ALLOWED`, `STALE_VERSION`, `DUPLICATE_OPERATION`, `ACTIVE_TIMER_EXISTS`, `VALIDATION_FAILED`, `NOT_FOUND`, `FORBIDDEN`.
- Access-pattern-first DynamoDB design. No table scans and no filtered list operations on hot paths. Every record carries the owner user ID. Analytics are derived from source records with owner-scoped, window-bounded, paginated queries and no unbounded scans. Roll-ups are deferred.
- Server receipt timestamps come from the server clock through the `Clock` port.
- Every `defineFunction` sets `runtime: 24` explicitly, and sets memory, timeout and log retention. Fallback is Node 22 through an ADR.
- Secrets use Amplify `secret()`. Never commit secrets, `.env*` or `amplify_outputs.json`. Logs contain no PII, tokens or note content.
- Cost: on-demand DynamoDB, no provisioned capacity or always-on resources without an ADR, no real-time subscriptions without a spec, AWS Budgets per environment.
- Schema changes are additive. Key structure changes need an ADR.
- Least-privilege IAM, no wildcards without an ADR.
