# Spike 1 Findings: IndexedDB Persistence

Status: roadmap phase 05, milestone M1. **Recommendation: adjust** (approved by the project owner on 2026-12-14). Part of the [spike program](README.md). Plan: [spike-1-indexeddb-persistence.md](spike-1-indexeddb-persistence.md). Terms are defined in the [glossary](../../product/glossary.md). Decision that follows: [ADR-0040](../../adr/0040-single-record-atomic-local-writes.md).

The spike code and the raw results are on the branch `spike/phase-05-s1-indexeddb` (commit `6116e1d`), which is never merged.

## Summary

- **Atomicity across several records is not reliable in Firefox.** When a tab closes while a read-write transaction with several requests is in flight, Firefox sometimes commits only part of it: an entity version without its outbox entry, or a timer event without its projection update. Chromium and WebKit never did. Issuing all writes in one synchronous step, or calling `commit()`, does not prevent it. Killing the whole browser process (`SIGKILL`) never produced a partial commit in any browser.
- **A single record written by one request is atomic in every browser.** With the entity and its pending operations stored in one record, 5,000 interruptions across the three browsers left nothing partial. This is the adjustment: anything that must be saved together is one record (ADR-0040).
- **Lease coordination with epoch fencing works without the Web Locks API** in all three browsers. A tab whose lease was taken over could never commit a write, including after clock jumps and a debugger halt.
- **Migrations are all-or-nothing in every browser**, including when the tab closes in the middle of the upgrade. Rewriting entries one at a time is slow: 20,000 entries took 3.6 to 9.6 seconds.
- **The heartbeat meets the agreed threshold** with 10,000 pending operations: 95th percentile at most 5 ms, against the 10 ms limit, and no long task.

## Environment

macOS 15.6.1 on an Apple M2 (8 cores). Playwright 1.65.0 with Chromium 158.0.8127.18, Firefox 159.0 and WebKit 27.2, headless, on the developer machine. Not tested: CI runners, Windows, Linux desktops, mobile browsers, Safari as shipped (the Playwright WebKit build is close to it, not identical), installed web apps, and real power loss.

Random inputs come from `fast-check` 4.11.0 with fixed seeds (20261213 to 20261231, plus offsets 100 to 500), so every run can be replayed.

## Acceptance criteria

| Criterion | Result |
|---|---|
| 1,000 random forced terminations, no entity without its outbox entry and no entry without its entity | **Not met with the planned layout** in Firefox (8 of 5,500 interruptions across the separate-record variants). **Met with the adjusted layout**: 0 of 3,000 in Firefox, 0 of 1,000 in Chromium and in WebKit. See "Q1" |
| A migration with at least 100 pending operations keeps all of them, and an injected failure leaves the previous data readable | Met in all three browsers (250 operations) |
| 2 to 5 tabs with random closes and freezes, at most one effective sync leader at any time, Web Locks disabled | Met in all three browsers (10 sequences of 40 steps each, 0 fencing violations) |
| A tab that lost its lease cannot write | Met in all three browsers, and with a debugger halt in Chromium |
| Two accounts never see each other's data, and deleting one leaves the other intact | Met in all three browsers, including after a simulated crash in the middle of a deletion |
| Heartbeat writes keep the main thread responsive (threshold agreed in the spec) | Met in all three browsers |
| Behavior on each target browser documented in a matrix | Done (below) |

## Browser matrix

| Behavior | Chromium | Firefox | WebKit |
|---|---|---|---|
| Transaction with several write requests, tab closed in flight | All or nothing | **Sometimes partial** | All or nothing |
| One `put`, tab closed in flight | All or nothing | All or nothing | All or nothing |
| Browser process killed (`SIGKILL`) during writes | All or nothing | All or nothing | All or nothing |
| Upgrade transaction, tab closed in flight | Aborted, previous version intact | Same | Same |
| Awaiting WebCrypto inside a transaction | Transaction stayed active | `TransactionInactiveError` | `TransactionInactiveError` |
| Old code opening a newer database | `VersionError` | `VersionError` | `VersionError` |
| Upgrade with another tab holding an old connection that does not close | Blocked until that tab closes | Same | Same |
| `indexedDB.databases()` | Available | Available | Available |
| Long Tasks API | Available | Not available | Not available |
| Quota reported (empty profile) | 10 GiB | 10 GiB | 1,000 MiB |
| `navigator.storage.persist()` in the test browser | `false` | No answer within 3 s (permission prompt) | `false` |
| Web Locks takeover after the holder closes (median, of 10) | 5 ms | 13 ms | 8 ms |

## Answers to the technical questions

### Q1. Does one transaction reliably cover an entity change and its outbox entry?

**Verified: no in Firefox, yes in Chromium and WebKit, for transactions with several write requests.**

| Write path (random tab closes; the first two rows also use renderer crashes in Chromium) | Chromium | Firefox | WebKit |
|---|---|---|---|
| Each write awaited before the next is issued | 0 / 1,000 | 5 / 2,000 | 0 / 1,000 |
| All writes issued in the same synchronous step | 0 / 1,000 | 2 / 2,000 | 0 / 1,000 |
| Same, plus `tx.commit()` | not run | 1 / 1,500 | not run |
| One record holding the entity and its pending operations (one `put`) | 0 / 1,000 | 0 / 3,000 | 0 / 1,000 |
| Control: two separate transactions (must fail) | 71 / 200 | 84 / 200 | 84 / 200 |
| Browser process killed with `SIGKILL`, separate-record layout | 0 / 100 | 0 / 100 | 0 / 100 |

- With no interruptions, the Firefox loop ran over 20,000 writes with no error and no mismatch. The partial commits happen only on tab teardown.
- No acknowledged write was lost in any run: every partial commit involved a write the page had not yet been told was committed. A test that fakes a lost acknowledgement confirms the check would catch one.
- If the single-record layout failed at the rate seen for the separate records (about 1 in 1,000), the chance of seeing no failure in 3,000 tries would be about 5%.
- The single-record layout wrote about one sixth as many records per second in this test (about 108 against 613 writes per interruption window in Firefox, compared with the `commit()` variant), because every write rewrote the record's whole list of pending operations. The real design bounds that list (ADR-0040).
- The likely mechanism is that Firefox commits, rather than aborts, a transaction whose page went away. This is an observation, not a confirmed engine behavior (**Unverified**).

### Q2. Concurrent tabs, and is epoch fencing inside the transaction enough?

**Verified: yes.** Ten random sequences per browser, each of 40 steps with 2 to 5 tabs, random normal and abrupt closes, simulated freezes of 0.2 to 2.5 seconds and clock jumps from 3 seconds back to 5 seconds forward. The lease changed hands up to 6 times between up to 5 tabs per sequence, with 979 to 1,388 committed writes per browser. The epoch audit found no write with an older epoch after a newer one, and no epoch with two writers.

A Chromium tab halted in the debugger for about 2 seconds (10 trials with writes in flight, 10 with renewals only) never blocked the other tab: reads completed in at most 2 ms, the other tab took over every time, and the halted tab's write was rejected every time after it resumed.

Limits: the freezes in Firefox and WebKit are simulated by stopping the tab's timers and its clock, because neither browser offers a per-tab freeze in Playwright. A visible headless page cannot be lifecycle-frozen in Chromium either, so the debugger halt stands in for it.

### Q3. Does lease coordination with BroadcastChannel work with no Web Locks API? Does Web Locks add value?

**Verified.** Without Web Locks, takeover after the holder closes waits for the lease to expire: about 950 ms with a 1-second lease, whether the tab closed normally or crashed. Releasing the lease on `pagehide` (a transaction plus a BroadcastChannel message) did not shorten takeover in Chromium or Firefox. With Web Locks, takeover took a median of 5 ms (Chromium), 13 ms (Firefox) and 8 ms (WebKit).

Recommendation: keep leases and fencing as the mechanism. Use Web Locks, where available, only to learn sooner that the holder is gone, and drop the `pagehide` release.

Artifact found: in WebKit, Playwright's `page.close({ runBeforeUnload: true })` left the page open, still renewing its lease. The WebKit "normal close" steps in Q2 therefore left extra live tabs, which made those sequences harder, and fencing still held. WebKit normal-close takeover was not measured.

### Q4. Quota and eviction

**Partly verified.** Reported quota: 10 GiB in Chromium and Firefox and 1,000 MiB in WebKit on an empty profile. 10,000 pending operations used 3.7 MB (Chromium), 6.5 MB (Firefox) and 2.9 MB (WebKit). `persist()` returned `false` in Chromium and WebKit, and Firefox showed a permission prompt that headless tests cannot answer.

**Unverified:** eviction itself, WebKit's removal of storage for sites unused for several days, installed versus non-installed behavior, and what a granted persistence request changes. These need real devices over days. R-10 stays Open.

### Q5. Migration from version 1 to version 2 with pending operations

**Verified.** In all three browsers:
- 250 pending operations were all kept and rewritten into the new format.
- Aborting the upgrade after 120 entries left version 1 with all 250 entries untransformed, and a retry then succeeded.
- Closing the tab during an upgrade of 20,000 entries, at 10 delays from 10 ms to 1,600 ms, always left the database untouched at version 1. The upgrade transaction is all-or-nothing even in Firefox.
- A tab that closes its connection on `versionchange` lets the upgrade proceed. A tab that does not blocks it until it closes, and the waiting upgrade then completes.
- Old code opening the upgraded database gets `VersionError`.

Upgrading 20,000 entries took 9.6 s (Chromium), 8.0 s (Firefox) and 3.6 s (WebKit), during which the app cannot use the database. Migrations should keep queued data small (synchronize before upgrading where possible) and the data modeling roadmap phase should measure a batched rewrite.

### Q6. Heartbeat cost and large outboxes

**Verified.** With 10,000 pending operations:

| Measure | Chromium | Firefox | WebKit |
|---|---|---|---|
| Heartbeat transaction, 300 writes 100 ms apart: 95th percentile / maximum | 1.1 / 10.4 ms | 1 / 16 ms | 2 / 4 ms |
| Heartbeat transaction, 8 writes 15 s apart: 95th percentile | 1 ms | 5 ms | 2 ms |
| Long tasks over 50 ms | 0 | not measurable | not measurable |
| Worst event loop lag during the test | 6 ms | 23 ms | 5 ms |
| Write 10,000 operations (batches of 500) | 282 ms | 493 ms | 435 ms |
| Count / read the first 100 in order | 0.4 / 5.7 ms | 1 / 3 ms | 1 / 5 ms |
| Remove 1,000 confirmed operations with a cursor | 106 ms | 204 ms | 128 ms |

The agreed threshold (95th percentile under 10 ms and no long task over 50 ms) is met. Firefox and WebKit have no Long Tasks API, so the event loop lag probe stands in for it there.

### Q7. Can the record codec be introduced without changing callers?

**Verified, with one rule.** Identity, byte-encoding and AES-GCM codecs ran behind the same write function with no caller change. Per write: 0.18 to 0.19 ms (Chromium), 0.23 to 0.27 ms (Firefox), 0.27 to 0.32 ms (WebKit). The rule: an asynchronous codec (WebCrypto) must run **before** the transaction opens. Awaiting it inside the transaction ends the transaction in Firefox and WebKit, and Chromium happened to keep it open. Key paths and indexed fields cannot be encoded, because IndexedDB cannot index an encrypted value.

### Q8. Namespaces, and what deleting an account database leaves behind

**Verified.** Two account databases never exposed each other's records. Deletion marks the registry entry `deleting`, deletes the database, then removes the entry. With a simulated crash after the database was deleted, the startup step finished the deletion, and only the registry database and the other account's database remained in `indexedDB.databases()`.

### Q9. How should adapters be tested in CI?

**Recommendation: real browser engines.** The Firefox partial commit appears only in a real engine during page teardown. A fake IndexedDB package cannot show it, so no fake is proposed. Cost: the full interruption suite took about 35 minutes locally for three browsers. CI should run short versions (for example 100 interruptions per browser) on pull requests that touch the adapters, and the full counts on demand, like the existing `compat` job.

### Q10. Is the adapter placement in `apps/web` comfortable?

**Recommendation: keep it (ADR-0017).** The spike code needed only `idb`, a page and Playwright. The deciding factor for extraction is a second consumer, which does not exist.

## Deliverables

### Store layout and transaction rules (for the data modeling roadmap phase)

1. **Anything that must be saved together is one record, written by one request** (ADR-0040). An entity record holds its pending operations. The outbox is an index over records with pending operations, ordered by a sequence number.
2. **Derived records are rebuilt from their source.** The timer session projection is recomputed from the append-only timer events at startup and whenever a check finds a difference. Timer events are single records and need no partner write.
3. **Reads first, then all writes in one synchronous step**, with no `await` of other work in between. This is still required for transactions that write several records (for example a lease renewal and its audit entry), even though it is not enough for atomicity in Firefox.
4. **Encode before the transaction opens** (Q7).
5. **Lease checks stay inside the writing transaction** (Q2).

Open for the data modeling roadmap phase: how the sequence number is assigned (a counter in the same record cannot order across entities, a timestamp-based sequence can collide), the cap on pending operations per entity or merging them while offline, and the size of one record.

### Migration procedure

All upgrade steps in the one version-change transaction. Old tabs close their connection on `versionchange` and ask to reload. Old code that meets a newer database shows "update required". Keep a decoder for queued payloads. Measure a batched rewrite before large migrations.

### Lease and coordination recommendation

Leases with epoch fencing in IndexedDB, renewed by the holder. BroadcastChannel for notifications only. Web Locks, where available, to detect a closed holder within milliseconds. No `pagehide` release.

## Documents updated

- [offline-and-sync.md](../offline-and-sync.md): sections 2.2, 2.3, 2.4, 11 and 13.
- [ADR-0040](../../adr/0040-single-record-atomic-local-writes.md) (new), [ADR-0022](../../adr/0022-sync-protocol-and-conflict-resolution.md) and [ADR-0017](../../adr/0017-indexeddb-adapter-placement.md).
- [risk-register.md](../risk-register.md): R-10, R-22, R-27, R-62 and the new R-70.
