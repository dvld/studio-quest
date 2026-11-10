# Environments, Deployment Boundaries and Cost

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Decisions: [ADR-0006](../adr/0006-single-aws-account.md), [ADR-0007](../adr/0007-aws-region-us-east-2.md), [ADR-0008](../adr/0008-branching-and-merge-policy.md), [ADR-0025](../adr/0025-aws-account-and-environments.md).

**Nothing is provisioned or deployed by this roadmap phase.** Provisioning needs approval for the roadmap phase that needs it. The Spike 2 sandbox needs its own approval.

## 1. Account organization

- One initial AWS account.
- Region **us-east-2** for all environments (ADR-0007). If data residency or latency needs appear, a different or additional region needs an ADR and a data migration plan.
- Three environment types: developer sandbox, staging and production.

| Environment | Purpose | Deployed from | Lifetime |
|---|---|---|---|
| Developer sandbox | Personal development and spikes | A developer's machine (Amplify sandbox) | Temporary, torn down when not needed |
| Staging | Integration testing and end-to-end tests | The `staging` branch | Permanent |
| Production | Real use | The `master` branch | Permanent |

Feature branches get no AWS environment. There is no `main` branch. `master` is production and `staging` is integration.

## 2. Environment separation inside one account

| Area | Rule |
|---|---|
| Deployments | Separate Amplify deployments per environment |
| Authentication | Separate Cognito user pools per environment |
| Data | Separate tables per environment. No shared data between environments |
| Naming and tags | The environment name is in every resource name, and every resource carries an `environment` tag (ENG-BE-032) |
| IAM | Least privilege. Developer permissions cannot write production resources (ENG-SEC-061). Functions get only the access they need |
| Data in sandboxes | No production data is ever copied to a sandbox (ENG-BE-033) |
| Admin functions | The tier administration function exists only in development and staging |
| Secrets | Amplify secrets per environment. No shared secrets between staging and production |

*Diagram: Environments and deployment boundaries*

```mermaid
graph LR
  subgraph Git["GitHub repository (private)"]
    feat["feature branches (no deployment)"]
    stg["staging branch"]
    mst["master branch"]
  end
  subgraph Acct["One AWS account, us-east-2"]
    sbx["Developer sandboxes (temporary)"]
    st["Staging environment"]
    pr["Production environment"]
  end
  feat -->|"pull request, squash"| stg
  stg -->|"promotion pull request, merge commit"| mst
  stg --> st
  mst --> pr
  dev["Developer machine"] --> sbx
```

## 3. Deployment boundaries

- The `staging` branch deploys to staging through Amplify Hosting. Integration tests and end-to-end tests run against staging after deployment.
- The `master` branch deploys to production. Promotion is a pull request from `staging` with passing CI checks. No approving review is required (ADR-0015).
- Backend and frontend of an environment are deployed together by Amplify, from the same commit.
- A change that needs a new AWS resource type or a new continuous cost needs an ADR and approval first.
- Sandboxes are created and removed by developers. Every sandbox has a teardown step in its runbook.

## 4. Region

us-east-2 is retained as the planned region. All services listed in [backend-and-aws.md](backend-and-aws.md) must be available there. Availability of the Node 24 Lambda runtime and of the Amplify Hosting build image is **Unverified** (R-02, R-03).

## 5. AWS Budgets and cost alerts: recommendations

These are recommendations to be set up before anything is deployed to an environment (ENG-BE-053). Exact figures wait for the cost model in roadmap phase 15.

- **A budget per environment**, filtered by the `environment` tag, plus **an overall account budget**. (Cost allocation tags must be activated to be usable in budgets, **Unverified**.)
- **Thresholds:** alerts at 50, 80 and 100 percent of the budget on actual spend, and at 100 percent on forecasted spend.
- **Recipients:** the project owner by email. At least two channels when a second maintainer exists.
- **Anomaly detection:** enable cost anomaly detection on the account for unusual spend (availability and cost **Unverified**).
- **Sandbox discipline:** a small sandbox budget, and a monthly check that no sandbox was left running.
- **Review:** a monthly cost review that compares actual spend with the model and notes the top three cost drivers.
- **Guardrails in design:** on-demand DynamoDB, no provisioned capacity, no always-on resources, no subscriptions, log retention set, small Lambda memory, and polling intervals tuned against measured cost (ENG-BE-054, ENG-BE-055).

## 6. Cost model outline

Drivers, not figures. Real estimates come from Spike 2 measurements and the roadmap phase 15 model.

| Driver | Depends on |
|---|---|
| AppSync requests | Operations per session, delta pull interval, number of active users |
| DynamoDB reads and writes | Operations, pull queries, transactions, analytics reads of source events |
| Lambda | Write gateway invocations and duration |
| Cognito | Active users and feature plan (**Unverified**) |
| Amplify Hosting | Build minutes, traffic, requests |
| CloudWatch Logs | Log volume and retention |
| Backups | Point-in-time recovery on production (**Proposed**) |

## 7. Recommendation: revisit separate AWS accounts before public launch

One account has weaker isolation than separate accounts. A mistake in IAM, naming or tooling could affect production data. This is accepted for the MVP and is recorded as a launch gate:

- **When:** reassess before public launch (roadmap phase 15 checklist), and earlier if real customer data is stored, a compliance request arrives, a production incident exposes account-level risk, or more people get AWS access.
- **Recommended target:** a separate production account (for example through AWS Organizations), with staging and sandboxes in a non-production account.
- **Migration outline:** because there are no real users before launch, the cheapest time to move is before launch. The steps are to create the accounts, create the production Amplify app and Cognito pool in the new account, redeploy from `master`, repoint the domain, and delete production resources from the old account.
- **Decision:** recorded as an ADR at that time. Until then, ADR-0025 applies.

## 8. Traceability

Related engineering rules: ENG-BE-030 to ENG-BE-034, ENG-BE-053 to ENG-BE-055, ENG-SEC-060 to ENG-SEC-064, ENG-GIT-001 to ENG-GIT-006. Related risks: R-02, R-03, R-16, R-18.
