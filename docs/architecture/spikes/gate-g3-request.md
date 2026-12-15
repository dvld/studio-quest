# Gate G3 Request: Developer Sandbox for Spikes 2 and 4

Status: roadmap phase 05, milestone M3. **Approved by the project owner on 2026-12-15 (G3-1 to G3-5).** Nothing had been created when it was approved. Part of the [spike program](README.md) ("Gating"). Plans: [Spike 2](spike-2-appsync-synchronization.md) and the server half of [Spike 4](spike-4-conflict-detection-and-resolution.md). Terms are defined in the [glossary](../../product/glossary.md).

## What approval allows

One temporary Amplify Gen 2 developer sandbox in account `716341751832`, region us-east-2, for Spike 2 (M4) and the server half of Spike 4 (M5). It never touches staging, production, the existing Amplify Hosting app `d199bz533jaa70`, or any resource of the other projects in the account. It exists for at most **10 calendar days** (D-02), and is removed earlier if both spikes finish.

## Facts read from the account (read-only, 2026-12-15)

- The account holds other projects' Amplify apps and stacks. StudioQuest resources are told apart by name (`amplify-studioquest-*`) and by the tags below.
- us-east-2 is already bootstrapped for CDK (`CDKToolkit`, bootstrap version 31). No bootstrap is needed, and the shared bootstrap bucket is not changed or emptied.
- The developer user `niko-developer` has `AdministratorAccess` and an MFA device.
- The three existing budgets are account-wide: "Learning AWS" (USD 0.01), "My Zero-Spend Budget" (USD 1) and "My Monthly Cost Budget" (USD 10, alerts at 85% and 100% actual and 100% forecast).
- No `project` cost allocation tag exists yet. AWS lists a tag key for activation only after a tagged resource has existed, and tagged costs are tracked from activation onward.

## Resources

### Created before the sandbox

| Resource | Name | Purpose |
|---|---|---|
| AWS Budget (monthly cost) | `StudioQuest sandbox` | USD 5, filtered by the tag `project=studioquest`. Email alerts at 50%, 80% and 100% of actual spend and 100% of forecasted spend |
| IAM role | `studioquest-sandbox-deployer` | Used only for sandbox commands. Assumable only by `niko-developer` with MFA. Maximum session 4 hours. Tagged `project=studioquest` |

### Created by the sandbox

Amplify creates these from `amplify/` on the spike branch. Every resource gets the tags `project=studioquest` and `environment=sandbox` (added in `backend.ts` on the spike branch), plus Amplify's own `amplify:*` tags.

| Area | Resources |
|---|---|
| Authentication | One Cognito user pool with an app client and the ADR-0019 settings, one Cognito identity pool and its two IAM roles |
| Data | One AppSync GraphQL API with owner-based authorization, DynamoDB tables in on-demand mode for the spike models (note, task state, timer event, and the idempotency and counter records Spike 2 tests), and the IAM roles AppSync uses to reach them |
| Functions | One trivial Lambda with `runtime: 24` on arm64 (R-03), and at most one write-gateway Lambda if Spike 2 needs a custom write path. 256 MB, 10 s timeout, logs kept 1 month |
| Amplify internals | Nested CloudFormation stacks, the table-manager custom resource (Lambda functions and a Step Functions state machine), and a small S3 bucket for the model schema |
| Logs | CloudWatch log groups for the functions and AppSync, kept 1 month |

Right after deployment, the deployed stacks and resources are listed read-only and compared with this table. Anything unexpected stops the spike and is torn down before continuing.

Not created: Amplify Hosting changes, custom domains, SES, SMS or other paid Cognito features, API keys, subscriptions, DynamoDB Streams, provisioned capacity, VPCs, NAT gateways or anything always-on.

## Expected cost

| Driver | Spike volume (estimate) | Cost (public us-east-2 list prices, **Unverified** for this account and its free tier) |
|---|---|---|
| AppSync requests | Up to about 100,000 | Up to about USD 0.40 |
| DynamoDB on-demand | Up to about 200,000 writes and reads | Under USD 0.30 |
| Lambda | Under 20,000 invocations | Under USD 0.05 |
| CloudWatch Logs | Under 100 MB | Under USD 0.05 |
| Cognito | A few test users | USD 0 within the plan's free monthly users, **Unverified** (R-19) |
| S3 and CloudFormation | Schema files and stacks | Cents |

**Expected total under USD 2.** The StudioQuest budget is USD 5. Actual cost is read from Cost Explorer after teardown and recorded in the Spike 2 findings.

The tag-filtered budget only tracks costs after the `project` tag is activated, which is possible about a day after the first tagged resource exists. Until then, the account-wide "My Zero-Spend Budget" (USD 1) and "My Monthly Cost Budget" (USD 10) are the alerts that cover this spend. Both will alert on any spend, including the other projects'.

## Credentials

- No long-lived access keys are created. The role gives temporary credentials through an AWS CLI profile `studioquest-sandbox` that asks for the MFA code.
- `amplify_outputs.json` and `.amplify/` are already in `.gitignore`. Nothing from the sandbox is committed.
- Test users are created by the test run with a random password held in memory, and deleted at the end of the run. No real person's data is used (ENG-SEC-041).
- The secret scan runs before every commit on the spike branch.

## Who does what

The agent's environment blocks changes to live AWS resources, so **the project owner runs every command that creates, deploys or deletes**. The agent prepares the exact commands, runs read-only checks after each step, and records the results.

### Steps after approval

1. **Budget.** The owner creates it with the AWS CLI from a budget file and a notifications file that hold the owner's email address. The files are kept outside the repository.
2. **Role.** The owner creates `studioquest-sandbox-deployer` with this trust policy, attaches the AWS managed policy `service-role/AmplifyBackendDeployFullAccess`, and adds the inline policy below.

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Principal": { "AWS": "arn:aws:iam::716341751832:user/niko-developer" },
         "Action": "sts:AssumeRole",
         "Condition": { "Bool": { "aws:MultiFactorAuthPresent": "true" } }
       }
     ]
   }
   ```

   Inline policy, so the spike tests can manage their own test users and read logs on StudioQuest resources only:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": ["cognito-idp:AdminCreateUser", "cognito-idp:AdminSetUserPassword", "cognito-idp:AdminDeleteUser"],
         "Resource": "arn:aws:cognito-idp:us-east-2:716341751832:userpool/*",
         "Condition": { "StringEquals": { "aws:ResourceTag/project": "studioquest" } }
       },
       {
         "Effect": "Allow",
         "Action": ["logs:FilterLogEvents", "logs:GetLogEvents", "logs:DescribeLogStreams"],
         "Resource": "arn:aws:logs:us-east-2:716341751832:log-group:/aws/lambda/amplify-studioquest-*"
       }
     ]
   }
   ```

   Whether Cognito honors the tag condition on these actions is checked right after deployment. If it does not, the condition is replaced by the ARN of the one created user pool.

3. **Profile.** The owner adds `studioquest-sandbox` to `~/.aws/config` (role ARN, `source_profile`, `mfa_serial`, region us-east-2, duration 4 hours).
4. **Deploy.** On `spike/phase-05-s2-appsync`, the owner runs `npx ampx sandbox --identifier sq-spike2 --once` with `AWS_PROFILE=studioquest-sandbox`. The exact flags are checked against `ampx` 1.10 help first.
5. **Check.** The agent lists the deployed resources read-only and compares them with the tables above.
6. **Tag activation**, about a day later: the owner activates the `project` cost allocation tag.
7. **Spike work** (M4, then the server half of M5), within the 10 calendar days.

### Teardown checklist

Run by the owner at the end of M5's server half or on day 10, whichever comes first. Checked by the agent.

1. `npx ampx sandbox delete --identifier sq-spike2` with `AWS_PROFILE=studioquest-sandbox`.
2. No CloudFormation stack named `amplify-studioquest-*` in any state other than deleted.
3. No Cognito user pool or identity pool, AppSync API, DynamoDB table, Lambda function, Step Functions state machine or S3 bucket tagged `project=studioquest`, apart from the role until step 5.
4. No CloudWatch log group for the sandbox functions or API. Leftover log groups are deleted.
5. The role `studioquest-sandbox-deployer` and the `studioquest-sandbox` profile are removed.
6. The budget stays until the next monthly bill shows no StudioQuest spend, then the owner may remove it.
7. The teardown record (date, what was checked, actual cost) goes into the Spike 2 findings.

## Review of the Amplify audit findings (ADR-0038)

ADR-0038 asks for a review before the first `ampx` command.

| | ADR-0038 (M9) | Now (2026-12-15) |
|---|---|---|
| Production audit (`--omit=dev`) | 0 findings | 0 findings |
| Full audit | 46 (4 critical, 38 high, 4 moderate) | 57 (5 critical, 38 high, 6 moderate, 8 low) |
| `@aws-amplify/backend` | 1.25.1 | 1.25.1 is still the latest |
| `@aws-amplify/backend-cli` | 1.10.0 | 1.10.1 available (only raises `@aws-amplify/platform-core` to ^1.12.2) |
| `aws-cdk-lib` | 2.276.0 | 2.279.0 available |

The critical findings are in `@aws-amplify/form-generator`, `@aws-amplify/graphql-docs-generator`, `@aws-amplify/graphql-generator` and `handlebars` (no fix available) and in `cross-spawn` (a fix exists inside the Amplify tree). All of them are development tools that run on the developer machine and process only templates and schemas from this repository.

**Recommendation:** keep the pinned versions for the sandbox and accept the findings for this use, as ADR-0038 does. The newer versions do not remove the critical findings. Updating the pins is a separate change for the backend roadmap phases. ADR-0038 records this review.

## Decisions (approved 2026-12-15)

| ID | Decision | Answer |
|---|---|---|
| G3-1 | Approve the sandbox, its resources and the 10-day limit | Approved |
| G3-2 | StudioQuest budget amount and alert thresholds | Approved: USD 5, alerts at 50%, 80%, 100% actual and 100% forecast |
| G3-3 | The deployer role with MFA, `AmplifyBackendDeployFullAccess` and the inline policy | Approved |
| G3-4 | The owner runs all creating and deleting commands, the agent checks | Approved |
| G3-5 | Keep the Amplify package pins and accept the audit findings for the sandbox | Approved |
