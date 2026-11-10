# ADR-0023: Synchronize through AppSync GraphQL mutations and derive analytics from source records

- Status: Accepted (the exact mutation shape is Proposed pending Spike 2; BR-ANA-004 was revised by approved PC-01)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decisions D8 and D9

## Context

The offline outbox must deliver operations to the backend, and analytics need a calculation strategy that avoids table scans. Amplify DataStore is not used. It is unverified whether generated Amplify Data model mutations can enforce version-conditional writes and idempotency records, so a custom write path may be needed.

## Decision

- **Transport.** The browser synchronizes through AppSync GraphQL mutations (writes) and queries (delta reads), driven by a custom synchronization outbox. Amplify DataStore is not introduced. Whether writes use generated model mutations, custom mutations backed by Lambda or custom resolvers, or a mix, is Proposed and decided after Spike 2.
- **No real-time subscriptions** in the MVP. The client pulls changes on start, on reconnect, at an interval while active, and on request (ENG-BE-054).
- **Analytics.** Analytics remain derived from source records (time events, task state, workflow configuration). They are calculated by the `analytics` library from source records, keyed by owner and bounded by a time window, with no table scans.
- **Deferred.** DynamoDB Streams and analytics roll-up infrastructure are **deferred** until justified by measured performance or usage. The justification criteria and the rebuildable-cache rule are in `docs/architecture/offline-and-sync.md`. If roll-ups are added later, they are caches rebuildable from source records.

BR-ANA-004 and US-ANA-007 were revised to match this decision (approved PC-01). Analytics queries are scoped to the authenticated owner, have a date window and use pagination, never perform unbounded scans, and sit behind a `MeasureSource` port so roll-ups can be added later without changing the analytics contract. The conditions that would justify aggregation infrastructure are in `docs/architecture/offline-and-sync.md`, section 16.

## Consequences

- Less infrastructure and cost to operate in the MVP, and no stream-processing consistency problems.
- Analytics cost grows with the volume of source records in the window, which is why the justification criteria and the measurements exist.
- Delta reads need an owner-keyed, update-ordered access pattern in the data model.

## Alternatives considered

- **Roll-ups from DynamoDB Streams:** more infrastructure now, for a need not yet shown.
- **Scheduled batch recalculation:** stale results and burst cost.
- **A separate REST API:** an unapproved service.

## Related

BR-ANA-001 to BR-ANA-006, BR-SYN-001 to BR-SYN-010, EP-ANA, ENG-BE-020 to ENG-BE-022, ADR-0003, risks R-12, R-25.

## Review trigger

Spike 2 results, or an analytics performance or cost measurement crossing the thresholds in `offline-and-sync.md`.
