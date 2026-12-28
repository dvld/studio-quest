# ADR-0044: Order the outbox by a sequence read inside the write, merge repeated edits and cap pending operations, set the discrepancy limit at five minutes, keep the heartbeat as one record and migrate record shapes lazily

- Status: Accepted
- Date: 2026-12-27
- Deciders: Project owner
- Source: Roadmap phase 06, milestone M2, using the findings of Spikes 1 and 3 ([Spike 1](../architecture/spikes/spike-1-findings.md), [Spike 3](../architecture/spikes/spike-3-findings.md))

## Context

[ADR-0040](0040-single-record-atomic-local-writes.md) stores each atomic local change as one IndexedDB record that holds the entity and its pending operations. It left four things to this roadmap phase: how the sequence number that orders the outbox across entities is assigned, a cap on pending operations per entity, the record shapes, and a batched migration. [ADR-0041](0041-timer-ordering-takeover-and-heartbeat.md) fixed the heartbeat interval but left the heartbeat's retention open. The timestamp discrepancy limit (`mvp.md` open item 9, R-48) has no measurement behind it, because Spike 2 did not measure it.

## Decision

1. **The outbox sequence is read inside the write.** Each entity record holds `firstSequence` (the sequence of its oldest pending operation) and `lastSequence` (its newest). Both are indexed and exist only while the record has pending operations. A write opens one readwrite transaction, reads the highest `lastSequence` from the index (1 if none), and writes the record with the next number, all in the same transaction. IndexedDB runs readwrite transactions on one store one at a time, so two tabs cannot take the same number. The sequence is local and is never sent to the server. It replaces the per-entity `clientSequence` of the operation envelope. Delivery takes the record with the lowest `firstSequence`, which is always the oldest pending operation overall.
2. **Repeated edits merge, and pending operations are capped.**
   - An operation that sets a value for a target (a note body, a task flag, a checklist, a time budget override for one task, the order of one workflow phase) replaces an earlier operation on the same target if the earlier one has not been sent yet. The merged operation keeps the earlier operation's base version and ID.
   - Operations that are steps (`task.complete`, `task.reopen`, `task.skip`, `task.unskip`, `workflow.structure.edit`, `conflict.resolve`) are never merged, because every step counts (BR-TSK-002, BR-TSK-004).
   - The cap is 50 pending operations per entity and 2,000 per account database. Both are configuration data. At 80% the app warns that synchronization is needed. At the cap the app refuses the next change to that entity with a message and keeps everything already saved. Timer events are separate append-only records, are not counted and are never refused.
3. **The timestamp discrepancy limit is 5 minutes** (key `timer.discrepancyLimitMs`, configuration data). The server flags an event for review when its device time is later than the receipt time by more than the limit. It flags an event whose device time is earlier than the receipt time by more than the limit only when the operation says it was created online (`createdOffline` is false in the envelope). The client sets `createdOffline` to true when connectivity was missing at creation or any delivery attempt failed. The flag is advisory and the engineer's own record is never adjusted (BR-TMR-009, B7). The value is provisional and is reviewed with real flag counts.
4. **The heartbeat interval stays 15 seconds** (ADR-0041). The heartbeat is one record that each write replaces, and no history is kept. After the `stop` event of the session is saved, the heartbeat is cleared in a second write. If a crash falls between the two, startup finds a heartbeat for a session that the events show as stopped, ignores it and clears it. The server never receives heartbeats. A `recover` event carries the last heartbeat it used.
5. **Record shapes change lazily.** A version change creates stores and indexes only and so stays short. Every record carries its `schemaVersion`. Readers decode the current version and the previous two. A background job rewrites old records in batches of 500, each batch in its own transaction and each record by one write, so stopping at any point loses nothing. A release may drop a decoder only after a check shows no stored record or queued payload at that version. A production test with 20,000 records must keep the version change under 1 second in Chromium, Firefox and WebKit (provisional threshold).

## Consequences

- Operations are delivered in the order they were made, and two tabs cannot collide on a sequence number.
- Sequence numbers restart when the outbox empties. That is safe because the order matters only among pending operations and `operationId` is the identity.
- The merge rule reduces pending operations, so a long offline session on one note or one workflow stays small. The engineer's own earlier values of the same field are not kept, which differs from a conflict, where both versions are kept.
- A very long offline session can reach a cap. The engineer is told to synchronize and nothing is lost. Whether the numbers suit real use is unknown until measured.
- The five-minute limit may flag legitimate events on devices with a clock set by hand, and may miss smaller skews. Flags are for review only.
- The lazy migration needs decoders kept for two older versions and a completeness check before removing one.

## Alternatives considered

- **A counter record in `meta`:** needs two records written together, which Firefox may commit partly when the tab closes (ADR-0040).
- **A timestamp or time-based ID as the sequence:** collides, and goes backward when the clock does (Spike 3).
- **No merging, only a cap:** a note edited all day would reach the cap with its own earlier text.
- **Rewriting all records inside the version change:** blocks the app for 3.6 to 9.6 seconds at 20,000 records (Spike 1).
- **Flagging every offline event:** offline events are expected to arrive late, so this would flag normal work.
- **Storing heartbeat history:** adds writes and storage and gives no recovery benefit, since only the last heartbeat is used.

## Related

BR-SYN-001, BR-SYN-002, BR-SYN-006, BR-TMR-005, BR-TMR-009, BR-REC-004, US-SYN-010, US-SYN-012, US-TMR-010, ADR-0010, ADR-0040, ADR-0041, [offline-and-sync.md](../architecture/offline-and-sync.md) sections 2, 4, 5 and 11, [timer-reliability.md](../architecture/timer-reliability.md) sections 5 and 9, [data-model.md](../architecture/data-model.md) section 6.

## Review trigger

A cap reached in real use or in a production test, a measured version change over the threshold, flag counts that show the five-minute limit is wrong, or a browser that breaks the one-at-a-time rule for readwrite transactions.
