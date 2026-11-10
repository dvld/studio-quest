# ADR-0003: Build offline support on IndexedDB (idb) with a custom outbox

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval

## Context

Active engineering sessions must work offline: timers, task completion, notes and workflow edits. Time tracking must survive browser restarts. Conflicting changes must never be silently overwritten. The backend is AWS AppSync / Amplify Data. Amplify DataStore offers offline sync but with opaque conflict behavior, extra tables and limited control over the conflict policy this product requires.

## Decision

- Local persistence uses IndexedDB through the lightweight `idb` package.
- Changes are written locally first and queued in a durable outbox, then synchronized to AppSync / Amplify Data.
- Synchronization is idempotent (idempotency keys), retries are handled, and the sync status is explicit (`synced`, `pending`, `syncing`, `failed`, `conflict`).
- Local data has a schema version, and migrations never drop unsynchronized entries.
- Conflicts are detected through optimistic concurrency (see ADR-0014).
- Amplify DataStore is not used as the persistence or synchronization foundation.
- The sync domain is a separately testable library behind clear interfaces.
- An early technical spike validates IndexedDB persistence, AppSync synchronization, interrupted timers and conflict handling before the full application is built.

## Consequences

- Full control over conflict policy and idempotency, and a sync domain that is testable without a browser.
- We own the complexity of the outbox, retries, migrations and ordering. This is the highest technical risk in the project.
- The `idb` package is an approved dependency, used only in browser adapters (ENG-ARC-002).
- IndexedDB is not encrypted at rest, so local data rules apply (ENG-SEC-050 to ENG-SEC-054).

## Alternatives considered

- **Amplify DataStore:** rejected for the reasons above.
- **Online-only with a service worker cache:** cannot meet the offline timer and edit requirements.
- **A third-party sync engine or CRDT library:** adds a large dependency and a different conflict model, and was not approved.

## Related

BR-SYN-001 to BR-SYN-010, BR-CNF-001 to BR-CNF-010, ENG-ARC-005 to ENG-ARC-008, ADR-0010, ADR-0014.

## Review trigger

The spike shows the approach is not viable, or the outbox cost proves greater than expected.
