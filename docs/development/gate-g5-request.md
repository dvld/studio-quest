# Gate G5 Request: Backend Deployment for Roadmap Phase 08

Status: **Draft for approval. Nothing is created until each decision below is approved.** Part of the [engineering constitution](constitution.md) and the [implementation plan](implementation-plan.md). Terms are defined in the [glossary](../product/glossary.md). Gates G1 to G4 are recorded in [environments.md](environments.md), [repository-settings.md](repository-settings.md) and the [gate G3 request](../architecture/spikes/gate-g3-request.md). This is the fifth.

## What approval allows

Roadmap phase 08 (backend foundation, authentication and profile) needs a real backend. Approval allows:

1. A **developer sandbox** (`ampx sandbox`) for backend work, kept for the duration of roadmap phase 08 and checked weekly.
2. A **staging backend**: Cognito, AppSync, DynamoDB, the write gateway and reader functions and the tier administration function, deployed with the frontend of the `staging` branch by Amplify Hosting.
3. **Budgets** for both environments before anything is deployed (ENG-BE-053).

It does not allow a production backend. That needs its own approval before public launch (roadmap phase 15). It does not allow a payment provider, real-time subscriptions, provisioned capacity or any always-on resource.

## Facts from earlier work

- Spike 2 deployed a comparable sandbox for about one day under heavy test load (2,000 replayed operations, 50 parallel writers) and cost about USD 0.024 in total (read on 2026-12-25).
- The Amplify hosting app `studio-quest` (`d199bz533jaa70`) exists and builds the frontend only. `amplify.yml` has no backend section ([environments.md](environments.md)).
- The deployer role `studioquest-sandbox-deployer`, the CLI profile `studioquest-sandbox` and the budget "StudioQuest sandbox" (USD 5) exist from gate G3. The `project` cost allocation tag was still Inactive when last checked, so tag-filtered budgets may not see spend until it is activated.
- The Amplify package pins and their audit findings were accepted for the sandbox in G3-5 (ADR-0038). Staging is a longer-lived use, so the findings are reviewed again at deployment.

## Resources

| Area | Sandbox | Staging |
|---|---|---|
| Authentication | One Cognito user pool, app client and identity pool, with the ADR-0019 settings | Same, separate pool |
| Data | One AppSync API and the DynamoDB tables from [data-model.md](../architecture/data-model.md) section 7, on-demand | Same, separate tables |
| Functions | Write gateway, reader and tier administration, `runtime: 24`, arm64, 256 MB, short timeouts, log retention set | Same |
| Amplify internals | Nested stacks and the table manager | Same |
| Logs | CloudWatch log groups kept 1 month | Same |

Tier administration (BR-ENT-007) exists in development and staging only and is never deployed to production.

## Expected cost

At development volumes the sandbox and staging each stay in the range seen in Spike 2: cents per day under test load, and close to zero when idle because tables are on-demand and nothing runs continuously. Cognito cost depends on the user pool plan and on active users and is **Unverified** (R-19). A reasonable ceiling for both environments together is **USD 10 per month**, which the budgets below enforce with alerts. Real figures are read from Cost Explorer after the first two weeks and recorded in [environments-and-cost.md](../architecture/environments-and-cost.md).

## Controls

| Control | Detail |
|---|---|
| Budgets | The existing "StudioQuest sandbox" budget (USD 5) stays. A new "StudioQuest staging" budget of USD 5 is added. Alerts at 50%, 80% and 100% of actual spend and 100% of forecast, to the owner |
| Cost tags | Activate the `project` and `environment` cost allocation tags, and tag every resource with both |
| Credentials | The owner runs every command that creates, changes or deletes resources, with MFA and the existing deployer role. The agent reads and checks only, as in G3 |
| Weekly check | A read-only listing of resources against the expected list, recorded in the roadmap phase 08 tasks |
| Teardown | The sandbox is torn down at the end of roadmap phase 08 unless extended by a new decision, and a checklist like the G3 teardown is run. Staging stays |
| Data | Synthetic data only (ENG-SEC-041). No production data reaches staging or a sandbox |
| Secrets | Amplify secrets only (ENG-BE-050). No secrets in the repository |

## Steps after approval

1. The owner activates the cost tags and creates the staging budget.
2. The agent adds the backend section to `amplify.yml` and the real schema on a branch, and shows the owner a deployment plan. Amplify Hosting builds the backend only after the owner connects the staging branch to the backend in the console.
3. The agent proposes the sandbox commands. The owner runs them. The agent checks the result read-only.
4. First task: a throwaway check that the Amplify schema syntax supports the keys in ADR-0045, then the gateway and reader latency measurement (R-78).

## Decisions requested

| ID | Decision | Recommendation |
|---|---|---|
| G5-1 | Approve a sandbox for the duration of roadmap phase 08 and a staging backend, as listed above | Approve |
| G5-2 | Approve the USD 5 staging budget, the alert thresholds and the USD 10 combined ceiling | Approve |
| G5-3 | Approve activating the `project` and `environment` cost allocation tags | Approve |
| G5-4 | Keep the owner-runs, agent-checks rule for every change to AWS resources | Approve |
| G5-5 | Review the Amplify audit findings at deployment instead of accepting the G3 result for staging | Approve |
| G5-6 | Connect the staging branch to the backend in the Amplify console (an owner action on the owner's app) | Approve, done by the owner after step 2 |
