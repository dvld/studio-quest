# ADR-0025: Operate one initial AWS account with three environment types and reassess accounts before public launch

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decisions D11 and D12
- Extends: ADR-0006, ADR-0007, ADR-0008

## Context

ADR-0006 chose one AWS account, ADR-0007 chose us-east-2 and ADR-0008 set the branch model. Phase 03 needs the environment and deployment boundaries stated in one place, and a commitment about when to reassess account separation.

## Decision

- **One initial AWS account** in region **us-east-2** with three environment types: developer sandbox, staging and production.
- **Deployment boundaries:** the `staging` branch deploys to staging, and the `master` branch deploys to production. There is no `main` branch. Sandboxes are personal and temporary. **There are no per-feature-branch AWS environments.**
- **Isolation measures** inside the account: separate Amplify deployments, Cognito user pools and data tables per environment, environment names in resource names and tags, least-privilege IAM, no production data in sandboxes, and AWS Budgets per environment.
- **Reassess separate AWS accounts before public launch.** The reassessment is a gate in the roadmap phase 15 checklist. Triggers that bring it forward: real customer data, a compliance request, a production incident exposing account-level risk, or growth of the team with access to AWS.
- **Budgets and cost alerts** are in place before anything is deployed to an environment (recommendations in `docs/architecture/environments-and-cost.md`).
- Nothing is provisioned until the relevant roadmap phase is approved. The sandbox for Spike 2 needs a separate approval. (Approved at gate G3. It existed for about one day on 2026-12-15, isolated by name and by the tags `project=studioquest` and `environment=sandbox`, and was torn down with a recorded check. See the [Spike 2 findings](../architecture/spikes/spike-2-findings.md).)

## Consequences

- Low cost and simple operation for the MVP.
- Weaker isolation than separate accounts. A mistake in IAM or naming could affect production, which is why the reassessment is a launch gate.
- Moving production to its own account later is easier before real users exist.

## Alternatives considered

- **A separate production account now:** strongest isolation, but overhead before there is anything to protect.
- **An environment per feature branch:** rejected for cost.

## Related

ADR-0006, ADR-0007, ADR-0008, ENG-BE-030 to ENG-BE-034, ENG-SEC-060 to ENG-SEC-064, risk R-16, `docs/architecture/environments-and-cost.md`.

## Review trigger

The reassessment gate in roadmap phase 15, or any trigger listed above.
