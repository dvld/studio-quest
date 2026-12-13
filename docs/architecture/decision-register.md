# Decision Register

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md).

This register lists the architecture decisions made in Phase 03, who made them, the options considered, and the ADR that records each. All decisions below were approved by the project owner on 2026-11-09.

**Status values:** Decided, Provisional (decided, with items to validate), Deferred.

| ID | Decision | Status | Chosen option | Options considered | ADR | Open details |
|---|---|---|---|---|---|---|
| D1 | Library dependency matrix | Decided | Strict ID-based matrix plus a prohibited-dependency table | Looser matrix; shared contracts package | [ADR-0016](../adr/0016-library-dependency-matrix.md) | None |
| D2 | IndexedDB adapter placement | Decided | `apps/web` core adapters without Angular imports | Separate browser-storage package; inside `libs/sync` | [ADR-0017](../adr/0017-indexeddb-adapter-placement.md) | Revisit after Spike 1 |
| D3 | Input validation | Decided (principle) | Schemas as the single source of truth at boundaries | Hand-written guards; generated types only | [ADR-0018](../adr/0018-boundary-validation-with-schemas.md) | Package chosen in roadmap phase 04: Valibot ([ADR-0030](../adr/0030-valibot-for-boundary-validation.md)) |
| D4 | Authentication settings | Provisional | 12-character minimum with no composition rules, optional TOTP MFA, email-code recovery | Cognito defaults; required MFA; SMS; phone or support recovery | [ADR-0019](../adr/0019-authentication-settings.md) | Cognito capabilities and costs to be validated |
| D5 | Local data on sign-out, switching and deletion | Decided | Explicit user choice, isolated namespaces, authentication before access, never discard silently | Always clear; block sign-out | [ADR-0020](../adr/0020-local-data-handling.md) | Retention limits per browser profile are Proposed |
| D6 | Local data encryption | Decided | No application-level encryption in the MVP, with an extension point and mandatory reassessment before public launch | Field-level encryption; passphrase encryption | [ADR-0021](../adr/0021-local-data-encryption.md) | Reassessment is a launch gate |
| D7 | Synchronization and conflict resolution | Decided with Proposed details | Command-style operations, per-entity versions, whole-note conflicts, explicit workflow conflicts, no automatic workflow merge until validated | State snapshots; per-field versions; automatic text merge; element-level automatic merge | [ADR-0022](../adr/0022-sync-protocol-and-conflict-resolution.md) | Safe-merge classes C1 to C3 Proposed and disabled; mergeable field sets defined in the data model; PC-02 applied |
| D8 | Sync transport | Decided (transport), Proposed (mutation shape) | AppSync GraphQL mutations with a custom outbox, no DataStore | Generated model mutations only; separate REST API | [ADR-0023](../adr/0023-appsync-mutations-and-derived-analytics.md) | Mutation shape after Spike 2 |
| D9 | Analytics recalculation | Decided (deferral) | Analytics derived from source records. DynamoDB Streams and roll-ups deferred | Roll-ups from Streams; scheduled batch | [ADR-0023](../adr/0023-appsync-mutations-and-derived-analytics.md) | PC-01 applied; thresholds to introduce roll-ups are Proposed |
| D10 | Ownership model | Decided | Individual ownership, reserved extension point for organizations | Workspace model | [ADR-0024](../adr/0024-ownership-model.md) | Migration path documented |
| D11 | AWS account organization | Decided | One initial account, reassess separate accounts before public launch | Separate production account now | [ADR-0025](../adr/0025-aws-account-and-environments.md) | Launch gate in roadmap phase 15 |
| D12 | Environments | Decided | One account, us-east-2, developer sandbox, staging, production, no per-feature environments | Environment per feature branch | [ADR-0025](../adr/0025-aws-account-and-environments.md) | None |
| D13 | PWA caching | Provisional | Angular service worker for the application shell and static assets only | Custom service worker | [ADR-0026](../adr/0026-pwa-service-worker.md) | Validated in roadmap phase 04 for the shell: offline reload and no data caching, in Chromium, Firefox and WebKit in CI ([run 49066823433](https://github.com/dvld/studio-quest/actions/runs/49066823433)) ([ADR-0035](../adr/0035-playwright-axe-and-service-worker-evidence.md)). Stays provisional until the update flow is tested against a real second build |
| D14 | Multi-tab coordination | Decided | BroadcastChannel and IndexedDB leases with epoch fencing. Web Locks optional, never required | Web Locks only; no coordination | [ADR-0022](../adr/0022-sync-protocol-and-conflict-resolution.md) | Validate in Spikes 1 and 3 |
| D15 | Time corrections | Decided | Included in the MVP as immutable adjustment events with replacement durations and a complete audit history. Concurrent adjustments from the same prior version are preserved and held at the last confirmed duration until resolved, with no latest-write-wins. Overlaps need explicit confirmation | Latest-write-wins; reject overlaps; defer corrections after the MVP | [ADR-0027](../adr/0027-time-corrections-in-the-mvp.md) | Occupied interval, pause handling, zero duration and overlap detected after sync are Proposed; validate in Spikes 3 and 4 |

## Proposals awaiting your review

Changes to approved rules that follow from these decisions are in [proposed-rule-changes.md](proposed-rule-changes.md). PC-01 (analytics), PC-02 (conflicts), PC-03 (online-only song and workflow creation) and PC-04 (time corrections) were approved and applied.

## Decisions still open in later roadmap phases

| Decision | Roadmap phase |
|---|---|
| Service worker update flow against a real second build (D13 stays provisional until then) | When the first deployed update ships |
| Content security policy profile ([ADR-0037](../adr/0037-content-security-policy-profile.md), proposed) | Your decision |
| DynamoDB keys, Amplify Data schema, heartbeat interval, discrepancy limit, retention behavior | 06 |
| Which safe-merge classes, if any, to enable | After Spike 4, with your approval |
| Introducing roll-ups | When measured performance or usage justifies it, by ADR |
