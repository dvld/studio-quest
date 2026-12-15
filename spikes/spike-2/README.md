# Spike 2: AppSync synchronization (throwaway)

Roadmap phase 05, milestone M4. Branch `spike/phase-05-s2-appsync`, never merged. Approved at gate G3 (`docs/architecture/spikes/gate-g3-request.md`): one sandbox `sq-spike2` in us-east-2 for at most 10 calendar days.

The spike backend is in `amplify/` on this branch: owner-read-only models, custom mutations whose JavaScript resolvers run one DynamoDB transaction each (idempotency, version checks, the project counter, the active timer lock), an extra data source `ControlDS` with access to all four tables, and a Node 24 Lambda.

## Owner commands (they create or delete AWS resources)

From the repository root, on Node 24.22.3, in one terminal:

```
# Temporary credentials from the sandbox role. The AWS CLI asks for the MFA code.
eval "$(aws configure export-credentials --profile studioquest-sandbox --format env)"
export AWS_REGION=us-east-2

npx ampx sandbox --identifier sq-spike2 --once        # deploy, writes amplify_outputs.json (gitignored)
node spikes/spike-2/users.mjs create                   # two synthetic test users

# ... spike runs ...

node spikes/spike-2/users.mjs delete
npx ampx sandbox delete --identifier sq-spike2 --yes  # teardown
```

## Agent commands (application traffic only, with the test users' tokens)

```
node spikes/spike-2/run.mjs                    # all scenarios
node spikes/spike-2/run.mjs replay limit       # selected scenarios
```

Results go to `spikes/spike-2/results/`.
