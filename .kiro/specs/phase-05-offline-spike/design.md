# Phase 05 Offline Spike Design

Status: approved plan. The time boxes and the heartbeat threshold below are restated for the owner's confirmation in the M0 pull request. Terms are defined in `docs/product/glossary.md`.

## Code location

Each spike runs on its own branch created from current `staging`:

| Spike | Branch |
|---|---|
| 1 | `spike/phase-05-s1-indexeddb` |
| 3 | `spike/phase-05-s3-timer` |
| 2 | `spike/phase-05-s2-appsync` |
| 4 | `spike/phase-05-s4-conflicts` |

Spike code lives under `spikes/<spike>/` on its branch so it never mixes with `apps/` or `libs/`. Spike branches are pushed for backup only and are never merged (D-05). Findings are written on a separate `chore/phase-05-<spike>-findings` branch and merged through a normal pull request.

Spike 4 depends on code from Spikes 1 and 2. Its branch is created from the Spike 1 branch, and the Spike 2 write path is merged into it locally. This stays on `spike/*` branches.

## Tooling on spike branches

- Vitest and Playwright, as already approved and pinned.
- `fast-check` 4.11.0 as an exact-pinned dev dependency on spike branches only (D-03). Generated sequences use fixed seeds, and every failing seed is recorded in the findings.
- No fake IndexedDB package. IndexedDB behavior is tested in real browsers through Playwright (ADR-0036, D-08 of Phase 04).
- Spike 2 additionally uses the Amplify packages already pinned in `amplify/` (ADR-0038). It adds no other AWS packages without asking.

## Time boxes (restated, confirm in the M0 pull request)

A time box is focused working time. At the end of a time box the results are reported even if questions remain open.

| Milestone | Time box |
|---|---|
| M1 Spike 1 | 5 working days |
| M2 Spike 3 | 4 working days |
| M4 Spike 2 | 5 working days, with the sandbox existing for at most 10 calendar days |
| M5 Spike 4 | 5 working days |

## Heartbeat responsiveness threshold (Spike 1, confirm in the M0 pull request)

Spike 1 needs a measured threshold agreed before it starts. Proposed: at a 15-second heartbeat interval with an outbox of 10,000 operations, no heartbeat write causes a long task (over 50 ms) on the main thread, and the 95th percentile heartbeat transaction completes in under 10 ms on Chromium and Firefox on desktop. WebKit is measured and reported against the same numbers.

## Realistic volumes

| Item | Volume |
|---|---|
| Outbox | 10,000 pending operations (stress), 200 (typical long offline session) |
| Entities per account | 50 projects, 200 songs, 200 workflows, 5,000 tasks |
| Timer events | 20,000 per account |
| Tabs | 2 to 5 |
| Devices (Spike 4) | 2 browser contexts |

## Gate G3 (M3)

Prepared as a request, not executed. It contains:
- The exact resources for one `ampx sandbox` in us-east-2: the Cognito user pool, the AppSync API, the DynamoDB tables, one Node 24 Lambda and any supporting roles, each tagged `project=studioquest` and `environment=sandbox`.
- A StudioQuest-only AWS Budget filtered by the `project` cost allocation tag, with alerts, created before anything else. The tag must be activated as a cost allocation tag, and tagged costs can appear up to 24 hours late, so the existing account-wide budgets stay as the immediate backstop.
- A dedicated sandbox IAM profile with only the permissions `ampx sandbox` needs, so spike work never uses broad credentials.
- The expected cost range, the time box, the teardown checklist (`ampx sandbox delete`, then checking for leftover stacks, log groups and tables) and who runs it.
- A review of the Amplify audit findings recorded in ADR-0038.

## Findings format

Each findings document lives at `docs/architecture/spikes/spike-<n>-findings.md` and has: summary and recommendation (go, adjust or stop), the answer to each technical question marked Verified or Unverified, acceptance criteria results with evidence, the browser matrix where relevant, deliverables, recorded seeds and measurements, and the list of documents updated.
