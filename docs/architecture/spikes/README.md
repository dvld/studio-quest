# Offline Architecture Spikes

Status: roadmap phase 05 is **complete** (closed 2026-12-25). The plans below were written in roadmap phase 03. Part of the [architecture set](../README.md). Terms are defined in the [glossary](../../product/glossary.md).

**Spikes 1, 2, 3 and 4 are done** (roadmap phase 05, all with the recommendation adjust: [Spike 1 findings](spike-1-findings.md), [Spike 2 findings](spike-2-findings.md), [Spike 3 findings](spike-3-findings.md), [Spike 4 findings](spike-4-findings.md)). Their code stays on `spike/phase-05-s1-indexeddb`, `spike/phase-05-s2-appsync`, `spike/phase-05-s3-timer` and `spike/phase-05-s4-conflicts`. The Spike 2 sandbox was approved at gate G3, existed for about one day and has been torn down. Spike 4 ran its client half only. The server half was skipped by the owner on 2026-12-25 (see the findings).

## The spikes

| Spike | Document | Needs AWS |
|---|---|---|
| 1 | [IndexedDB persistence](spike-1-indexeddb-persistence.md) | No |
| 2 | [AppSync synchronization](spike-2-appsync-synchronization.md) | Yes, a developer sandbox in us-east-2 |
| 3 | [Interrupted timer recovery](spike-3-timer-recovery.md) | No |
| 4 | [Conflict detection and resolution](spike-4-conflict-detection-and-resolution.md) | Server half only (sandbox) |

Each spike document has: objective, scope, technical questions, acceptance criteria, exit criteria, expected deliverables and risks.

## Sequence

1. Spike 1 (persistence, transactions, leases) and Spike 3 (timer model) first. Both run locally with a fake server.
2. Spike 2 (AppSync) after approval of the sandbox.
3. Spike 4 (conflicts) last, because it builds on the sync engine from Spikes 1 and 2.

## Gating: AWS provisioning needs a separate approval

The request for Spikes 2 and 4 is [gate-g3-request.md](gate-g3-request.md).

Before Spike 2, and before the server half of Spike 4, I will ask for approval with:
- The exact AWS resources to be created, in a developer sandbox in us-east-2 (never staging or production).
- The AWS Budget and alert that exists before anything is created.
- The expected cost range and a time box.
- The teardown checklist and the person who runs it.
- How credentials are handled. No secrets in the repository.

Until that approval is given, Spike 2 and the server half of Spike 4 do not start.

## Shared rules

- **Code location.** Throwaway code lives on `spike/*` branches created from `staging`. It is never merged into `staging` or `master`. Only findings (documents and ADR updates) are merged.
- **Standards.** Spike code does not have to meet production standards, but it must not contain secrets, real data or unapproved dependencies. Any package not on the approved list needs approval first (for example a DOM test environment, a fake IndexedDB, a property-based testing library, an accessibility engine or a validation library). Hand-written alternatives are the fallback.
- **Browsers.** At least Chromium, Firefox and WebKit, because IndexedDB behavior and storage eviction differ.
- **Time box.** Each spike gets a fixed time box when approved. At the end I report results even if questions remain open.
- **Realistic volumes.** Each spike defines data volumes that reflect real use, so results do not mislead.
- **Findings format.** A findings document, a recommendation (go, adjust or stop), and updates to the architecture documents and ADRs. Facts proven are marked as verified. Anything not proven stays Unverified.
- **Result handling.** A "stop" recommendation is escalated to you before any design change.

## What the spikes settle

| Open question | Spike |
|---|---|
| Transaction atomicity, quota, eviction, adapter placement, lease reliability without Web Locks | 1 |
| Whether generated mutations can enforce versions and idempotency, Node 24 Lambda in us-east-2, token behavior, cost | 2 |
| Heartbeat accuracy, suspend detection, recovery rules, takeover | 3 |
| Conflict overlap rules, candidate safe-merge classes C1 to C3, resolution UX needs | 4 |
