# Spike 1: IndexedDB Persistence

Status: **Done (roadmap phase 05, M1). Recommendation: adjust**, see [spike-1-findings.md](spike-1-findings.md). Part of the [spike program](README.md). Terms are defined in the [glossary](../../product/glossary.md). Design under test: [offline-and-sync.md](../offline-and-sync.md), sections 2, 11 and 13. Related decisions: [ADR-0003](../../adr/0003-offline-first-idb-outbox.md), [ADR-0017](../../adr/0017-indexeddb-adapter-placement.md), [ADR-0021](../../adr/0021-local-data-encryption.md), [ADR-0022](../../adr/0022-sync-protocol-and-conflict-resolution.md).

Needs no AWS.

## Objective

Show that the local persistence design is durable, fast enough and safe to evolve, and that tab coordination works without depending on the Web Locks API.

## Scope

In scope:
- `idb`-based stores for entities, timer events, heartbeat, outbox, conflict records and coordination leases.
- Atomic entity-plus-outbox transactions, and event-plus-projection transactions.
- Per-account databases and the registry database.
- Schema migrations with pending operations.
- Persistent storage request, quota and eviction behavior.
- Lease records with epoch fencing and BroadcastChannel notifications across tabs.
- An encryption extension point (record codec) that fits without changing callers.
- Testability: real browser engine versus fakes.

Out of scope: any network, UI beyond a minimal harness, actual encryption, and the production adapter.

## Technical questions

1. Does one transaction reliably cover an entity change and its outbox entry, including when the tab is closed at a random moment?
2. How do transactions behave under concurrent tabs, and is epoch fencing inside a transaction enough to guarantee one effective writer per role?
3. Does lease-based coordination with BroadcastChannel work reliably on all target browsers with no Web Locks API? Does the Web Locks API add value where available?
4. What are the quota and eviction behaviors on Chromium, Firefox and WebKit, including WebKit's limits on storage for sites not used for several days (**Unverified**), for installed and non-installed use, and what does the persistent storage request change?
5. How does a migration from version 1 to version 2 behave with pending outbox entries, and what happens on interrupted or failed upgrades and with another tab holding an old connection?
6. What does a heartbeat write every 15 to 30 seconds cost, and how do large outboxes (for example 10,000 operations) behave?
7. Can the record codec be introduced without changing callers, and what is its cost?
8. Are namespaces isolated, and what does deleting an account database leave behind (the registry entry)?
9. How should adapters be tested in CI: a real browser engine, a fake IndexedDB package (not approved), or both? What does each cost?
10. Is the adapter placement in `apps/web` (ADR-0017) comfortable in practice, or does it argue for extraction?

## Acceptance criteria

- After 1,000 randomly timed forced terminations during writes, no committed entity lacks its outbox entry and no outbox entry lacks its entity.
- A migration with at least 100 pending operations keeps all of them, and an injected migration failure leaves the previous data readable.
- With two to five tabs open and random closes and freezes, at most one tab is an effective sync leader and one the timer owner at any time (verified by an epoch audit log), with the Web Locks API disabled.
- A tab that lost its lease cannot write (its transaction aborts).
- Two test accounts never see each other's data, and deleting one account's database leaves the other intact.
- Heartbeat writes at the shortest candidate interval keep the main thread responsive (a measured threshold agreed before the spike starts).
- Behavior on each target browser is documented in a matrix.

## Exit criteria

- **Go:** all acceptance criteria pass on Chromium and Firefox, WebKit limitations are understood and mitigated.
- **Adjust:** eviction or leasing fails on one browser (for example add a documented fallback, a shorter lease, or an earlier sync prompt).
- **Stop and escalate:** atomicity of entity plus outbox cannot be guaranteed on a target browser.

## Expected deliverables

- Findings document and browser behavior matrix.
- Recommended store layout and transaction rules.
- Migration procedure and test results.
- Lease and coordination recommendation, including whether to use Web Locks as an optimization.
- Recommendation on adapter placement (revisit of ADR-0017) and on the testing approach.
- Updates to `offline-and-sync.md`, ADR-0017, ADR-0022 and the risk register.

## Risks

- WebKit eviction and quota behavior.
- Transaction auto-commit differences across browsers.
- Wall-clock-based lease expiry after clock changes (mitigated by liveness pings and fencing).
- Results not representative at real data volumes.
- Spending effort polishing throwaway code.
- The temptation to add unapproved packages for testing.
