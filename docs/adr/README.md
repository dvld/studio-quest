# Architectural Decision Records

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](../development/constitution.md). Terms are defined in the [glossary](../product/glossary.md).

An architectural decision record (ADR) captures one significant decision, why it was made, what else was considered, and what follows from it. ADRs are the memory of the project. They stop old debates from being reopened by accident, and they show when a decision should be revisited.

## When an ADR is required

- Adding or changing an approved technology, framework or major dependency.
- Changing an engineering rule in the [constitution](../development/constitution.md).
- Changing a configurable default that the rules fix, such as the interrupted-session recovery trigger (default 12 hours) or the heartbeat interval.
- Changes that are hard to reverse: DynamoDB key structures, local storage schema strategy, authentication model, AWS account structure.
- Enabling something that costs money continuously (provisioned capacity, always-on resources, real-time subscriptions).
- Deviating from a rule for a stated reason.

Tier limits and entitlement values are product decisions recorded in [tiers.md](../product/tiers.md), not ADRs, unless they change an architectural rule.

## Process

1. Copy the template below into `docs/adr/NNNN-short-title.md`, using the next four-digit number. Numbers are never reused.
2. Set the status to **Proposed**, fill in the sections and open a pull request.
3. Discuss in the pull request. When the project owner approves, set the status to **Accepted** and merge.
4. An accepted ADR is not edited, except to change its status or add a link to the ADR that supersedes it. To change a decision, write a new ADR that supersedes it, and mark the old one **Superseded by ADR-NNNN**.
5. Add the ADR to the index below.

## Status lifecycle

| Status | Meaning |
|---|---|
| Proposed | Under discussion |
| Accepted | Decided and in force. A narrow change to one clause can be recorded by a later ADR that amends it, and the original notes the amendment in its status line. |
| Rejected | Considered and not adopted (kept for the record) |
| Deprecated | No longer applies, with no replacement |
| Superseded by ADR-NNNN | Replaced by a later decision |

## Template

```markdown
# ADR-NNNN: Short title in the imperative

- Status: Proposed | Accepted | Rejected | Deprecated | Superseded by ADR-NNNN
- Date: YYYY-MM-DD
- Deciders: names or roles
- Source: where the decision was made or approved

## Context

The situation and the forces at play. What problem needs a decision?

## Decision

What we decided, in full sentences.

## Consequences

What becomes easier, what becomes harder, what we must now do, and the risks we accept.

## Alternatives considered

Each option with the reason it was not chosen.

## Related

Rules (BR-*, ENG-*), stories (US-*), other ADRs, documents.

## Review trigger

The event or date that should make us revisit this decision.
```

## Index

| ADR | Title | Status |
|---|---|---|
| [0001](0001-record-architecture-decisions.md) | Record architecture decisions | Accepted |
| [0002](0002-monorepo-with-npm-workspaces.md) | Use a monorepo with npm workspaces and pure domain libraries | Accepted |
| [0003](0003-offline-first-idb-outbox.md) | Build offline support on IndexedDB (idb) with a custom outbox | Accepted |
| [0004](0004-zoneless-angular-with-signals.md) | Use zoneless Angular with signals | Accepted |
| [0005](0005-node-24-baseline.md) | Use Node.js 24 LTS as the runtime baseline | Accepted |
| [0006](0006-single-aws-account.md) | Use one AWS account with three environment types | Accepted |
| [0007](0007-aws-region-us-east-2.md) | Deploy to AWS region us-east-2 | Accepted |
| [0008](0008-branching-and-merge-policy.md) | Adopt the staging and master branching model | Accepted (review clause amended by 0015, branch prefixes by 0028) |
| [0009](0009-configurable-recovery-trigger.md) | Make the interrupted-session recovery trigger configurable | Accepted |
| [0010](0010-append-only-timer-events.md) | Record time as append-only events with two clocks and a local heartbeat | Accepted (corrections amended by 0027) |
| [0011](0011-github-actions-for-ci.md) | Use GitHub Actions for continuous integration | Accepted |
| [0012](0012-private-proprietary-repository.md) | Keep the repository private and proprietary | Accepted |
| [0013](0013-backend-enforced-entitlements.md) | Enforce entitlements on the backend | Accepted |
| [0014](0014-conflict-policy-preserve-both-versions.md) | Detect conflicts with optimistic concurrency and preserve both versions | Accepted |
| [0015](0015-no-required-review-on-master.md) | Do not require an approving review on master | Accepted (enforcement replaced by 0039) |
| [0016](0016-library-dependency-matrix.md) | Adopt a strict library dependency matrix and prohibited-dependency table | Accepted |
| [0017](0017-indexeddb-adapter-placement.md) | Place the IndexedDB adapters in apps/web core adapters | Accepted (revisit after Spike 1) |
| [0018](0018-boundary-validation-with-schemas.md) | Use schemas as the single source of truth at system boundaries | Accepted (principle only; package chosen by 0030) |
| [0019](0019-authentication-settings.md) | Adopt provisional Cognito authentication settings | Accepted (provisional) |
| [0020](0020-local-data-handling.md) | Handle local data with explicit user choice and isolated namespaces | Accepted |
| [0021](0021-local-data-encryption.md) | No application-level IndexedDB encryption for the MVP, with an extension point and mandatory reassessment | Accepted |
| [0022](0022-sync-protocol-and-conflict-resolution.md) | Synchronize with command-style operations, per-entity versions and explicit conflict resolution | Accepted (safe-merge classes Proposed) |
| [0023](0023-appsync-mutations-and-derived-analytics.md) | Synchronize through AppSync GraphQL mutations and derive analytics from source records | Accepted (mutation shape Proposed) |
| [0024](0024-ownership-model.md) | Individual ownership for the MVP with an extension point for Studio organizations | Accepted |
| [0025](0025-aws-account-and-environments.md) | Operate one initial AWS account with three environment types and reassess accounts before public launch | Accepted |
| [0026](0026-pwa-service-worker.md) | Use the Angular service worker provisionally for application-shell and static-asset caching only | Accepted (provisional) |
| [0027](0027-time-corrections-in-the-mvp.md) | Include time corrections as immutable adjustment events in the MVP | Accepted |
| [0028](0028-work-branch-prefixes.md) | Use feature/, fix/ and chore/ as the work branch prefixes | Accepted |
| [0029](0029-angular-project-conventions.md) | Adopt the Angular 22 CLI defaults for naming and project setup | Accepted |
| [0030](0030-valibot-for-boundary-validation.md) | Use Valibot for boundary validation | Accepted |
| [0031](0031-source-only-workspace-libraries.md) | Consume domain libraries as source through workspace packages and path mappings | Accepted |
| [0032](0032-primeng-22-under-primeui-community-license.md) | Use PrimeNG 22 under the PrimeUI Community License, with Tailwind CSS 4 layered above it | Accepted |
| [0033](0033-minimatch-override-for-dev-tooling.md) | Override minimatch to 11.0.8 in development tooling | Accepted |
| [0034](0034-dark-default-theme-and-device-level-storage.md) | Dark theme by default, with the preference kept in one device-level localStorage key | Accepted |
| [0035](0035-playwright-axe-and-service-worker-evidence.md) | Use Playwright and axe-core for end-to-end and accessibility tests, and record the service worker evidence from Chromium | Accepted |
| [0036](0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md) | Use PrimeNG 22 through wrappers that supply the behaviors it lacks, and keep local data in one IndexedDB database per user | Accepted |
| [0037](0037-content-security-policy-profile.md) | Serve a content security policy that allows inline style elements and no inline scripts | Accepted |
| [0038](0038-amplify-backend-packages-and-audit-findings.md) | Install the Amplify backend packages as development dependencies and accept their audit findings until deployment | Accepted |
| [0039](0039-github-plan-and-branch-protection.md) | Stay on GitHub Free, and replace branch protection and secret scanning with local and CI checks | Accepted |
| [0040](0040-single-record-atomic-local-writes.md) | Save each atomic local change as one IndexedDB record | Accepted |
| [0041](0041-timer-ordering-takeover-and-heartbeat.md) | Order timer events by device sequence, link corrections to their parent, and size heartbeats, takeover and leases for throttled tabs | Accepted |
| [0042](0042-lambda-write-gateway.md) | Write through a Lambda write gateway that calls the domain libraries and applies one DynamoDB transaction per operation | Accepted |
| [0045](0045-server-data-model.md) | Key every user-owned table by owner, read tier-limited data through a reader function, hide old history instead of purging it, and keep refused operations off the server | Accepted |
| [0044](0044-local-data-model-decisions.md) | Order the outbox by a sequence read inside the write, merge repeated edits and cap pending operations, set the discrepancy limit at five minutes, keep the heartbeat as one record and migrate record shapes lazily | Accepted |
| [0043](0043-conflict-policy-after-spike-4.md) | Keep the conflict units, enable four safe-merge classes behind tests, resolve per coupled group, and settle overlaps by holding every adjustment involved | Accepted |
