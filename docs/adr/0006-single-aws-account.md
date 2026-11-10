# ADR-0006: Use one AWS account with three environment types

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 follow-up decisions

## Context

The project needs developer sandboxes, a staging environment for integration testing and a production environment. Separate AWS accounts give the strongest isolation but add setup, cost-tracking and access-management overhead. The team is small and cost-conscious.

## Decision

All environments live in one AWS account:
1. **Developer sandbox**: personal and temporary.
2. **Staging**: deployed from the `staging` branch.
3. **Production**: deployed from the `master` branch.

Feature branches do not get their own environments. Isolation measures: separate Amplify deployments per environment, separate Cognito user pools and tables, environment names in resource names and tags, least-privilege IAM, no production data in sandboxes, and AWS Budgets per environment.

## Consequences

- Lower cost and simpler operations.
- Weaker isolation than separate accounts. A mistake in IAM or naming could affect production.
- The decision is revisited before production launch.

## Alternatives considered

- **Separate accounts for production and non-production:** stronger blast-radius control, with more setup and cost. Kept as an option to revisit.
- **An environment per feature branch:** rejected for cost.

## Related

ENG-BE-030 to ENG-BE-034, ENG-SEC-060 to ENG-SEC-064.

## Review trigger

Before production launch, or when real customer data is first stored.
