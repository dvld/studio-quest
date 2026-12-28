# ADR-0040: Save each atomic local change as one IndexedDB record

- Status: Accepted
- Date: 2026-12-14
- Deciders: Project owner
- Source: Roadmap phase 05, Spike 1 ([findings](../architecture/spikes/spike-1-findings.md))

## Context

The offline design wrote an entity change and its outbox operation in one IndexedDB transaction across two stores, and a timer event and its session projection the same way, relying on the transaction to be all-or-nothing (BR-SYN-001, BR-SYN-002, BR-TMR-006).

Spike 1 interrupted these writes at random moments. When a tab closed while a transaction with several write requests was in flight, Firefox 159 sometimes committed only part of it: 8 of 5,500 interruptions across three variants of the write, including issuing all writes in one synchronous step and calling `commit()`. Chromium and WebKit never did, and killing the browser process never did in any browser. A single record written by one request was never partial: 0 of 5,000 interruptions across the three browsers. No acknowledged write was lost in any run.

## Decision

1. **Anything that must be saved together is one record, written by one request.** An entity record carries its own pending operations. The outbox is the set of records with pending operations, read through an index ordered by a sequence number, not a separate store of operations.
2. **Derived records are rebuilt from their source** instead of being written alongside it. The timer session projection is recomputed from the append-only timer events at startup and whenever a consistency check finds a difference.
3. **Transactions that do write several records** (for example a lease renewal and an audit entry) do all reads first, then issue every write in one synchronous step, and their data must tolerate a partial commit after a tab closes.
4. **Asynchronous work such as a codec runs before the transaction opens.**

The record shapes, the sequence number, the cap on pending operations per entity and any merging of operations while offline are designed in the data modeling roadmap phase within these rules. They are proposed in [ADR-0044](0044-local-data-model-decisions.md).

## Consequences

- The entity-plus-operation pair cannot be split by a tab closing, in any tested browser.
- Every local write rewrites the entity's list of pending operations, so a long offline session on one entity makes writes larger. In the spike this cut write throughput to about one sixth. A cap or merging is needed.
- Ordering across entities needs a sequence number that is unique and monotonic within one account database, defined later.
- The outbox interfaces of the `sync` library stay the same. Only the adapter layout changes.
- Interruption tests in real browser engines become a required kind of adapter test, because a fake IndexedDB cannot reproduce the Firefox behavior.

## Alternatives considered

- **Keep separate stores and repair at startup:** detect an entity version without its operation and recreate the operation from the entity state. Rejected for now: the recreated operation loses the original command and base version, which conflict detection needs.
- **Keep separate stores and call `commit()` explicitly:** tested, still partial in Firefox (1 of 1,500).
- **Write-ahead log record first, then apply:** two records again, and the same exposure.
- **Accept the Firefox rate (about 1 in 1,000 interrupted writes):** contradicts BR-SYN-001 and BR-SYN-002.

## Related

BR-SYN-001, BR-SYN-002, BR-SYN-006, BR-TMR-006, ADR-0003, ADR-0017, ADR-0021, ADR-0022, `docs/architecture/offline-and-sync.md`, `docs/architecture/spikes/spike-1-findings.md`.

## Review trigger

The data modeling roadmap phase, a Firefox release that changes how it ends transactions on page teardown, or measurements showing the record size or write cost is unacceptable.
