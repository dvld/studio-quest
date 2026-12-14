// Spike 1 harness. Exposes the operations the Playwright tests drive as window.spike.
import { deleteDB } from 'idb';
import { bytesCodec, createAesCodec, identityCodec, type RecordCodec } from './codec.js';
import {
  appendTimerEvent,
  appendTimerEventAwaitingBetweenWrites,
  writeEntityAwaitingBetweenWrites,
  checkCombined,
  checkInvariants,
  writeCombinedRecord,
  writeEntityWithOutboxAndCommit,
  dbName,
  newId,
  openSpikeDb,
  writeEntityThenOutboxSeparately,
  writeEntityWithOutbox,
  writeWithCodecInsideTransaction,
  type SpikeDb,
} from './db.js';
import { checkFencing, LeaseAgent, type LeaseOptions } from './lease.js';
import { deleteAccount, listDatabases, listRegistry, recoverDeletions, registerAccount } from './registry.js';

const dbs = new Map<string, SpikeDb>();
async function db(account: string): Promise<SpikeDb> {
  const existing = dbs.get(account);
  if (existing) return existing;
  const opened = await openSpikeDb(account);
  dbs.set(account, opened);
  return opened;
}

const percentile = (values: number[], p: number): number => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)] ?? 0;
};
const summary = (values: number[]) => ({
  n: values.length,
  p50: percentile(values, 50),
  p95: percentile(values, 95),
  max: values.length ? Math.max(...values) : 0,
});

const clock = { offsetMs: 0, suspendedAt: null as number | null };
const tabNow = (): number => clock.suspendedAt ?? Date.now() + clock.offsetMs;

type LoopMode = 'atomic' | 'separate' | 'mixed' | 'mixed-unsafe' | 'commit' | 'combined';
let loopWrites = 0;
const loopErrors: string[] = [];
let agent: LeaseAgent | undefined;

const spike = {
  ready: true,
  userAgent: navigator.userAgent,
  hasWebLocks: 'locks' in navigator,

  async resetAll(): Promise<void> {
    for (const d of dbs.values()) d.close();
    dbs.clear();
    const names = (await listDatabases()) ?? [];
    for (const n of new Set([...names, 'sq-spike1-registry', dbName('a'), dbName('b'), dbName('main')])) {
      await deleteDB(n);
    }
    localStorage.clear();
  },
  /** Layout invariant plus the acknowledgement oracle: no acknowledged version was lost. */
  async ackCheck(account: string, mode: 'commit' | 'combined') {
    const d = await db(account);
    const layout = mode === 'combined' ? await checkCombined(d) : await checkInvariants(d);
    let lostAcknowledged = 0;
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i) ?? '';
      if (!key.startsWith(`sq-ack:${mode}:`)) continue;
      const entityId = key.split(':')[2] ?? '';
      const acked = Number(localStorage.getItem(key));
      const stored = mode === 'combined' ? await d.get('records', entityId) : await d.get('entities', entityId);
      if ((stored?.version ?? 0) < acked) lostAcknowledged += 1;
    }
    return { layout, lostAcknowledged };
  },

  // Q1: write loops that the test interrupts at a random moment.
  async startWriteLoop(account: string, mode: LoopMode, entityCount: number): Promise<void> {
    const d = await db(account);
    const session = newId('session');
    void (async () => {
      for (;;) {
        try {
        const entityId = `e${String(Math.floor(Math.random() * entityCount))}`;
        const data = { text: 'x'.repeat(200), n: loopWrites };
        if (mode === 'commit' || mode === 'combined') {
          const version =
            mode === 'commit' ? await writeEntityWithOutboxAndCommit(d, entityId, data) : await writeCombinedRecord(d, entityId, data);
          // Acknowledged: from here on the write must survive.
          localStorage.setItem(`sq-ack:${mode}:${entityId}`, String(version));
        } else if (mode === 'separate') await writeEntityThenOutboxSeparately(d, entityId, data);
        else if (mode === 'mixed-unsafe' && loopWrites % 2 === 1) await appendTimerEventAwaitingBetweenWrites(d, session, 'tick');
        else if (mode === 'mixed-unsafe') await writeEntityAwaitingBetweenWrites(d, entityId, data);
        else if (mode === 'mixed' && loopWrites % 2 === 1) await appendTimerEvent(d, session, 'tick');
        else await writeEntityWithOutbox(d, entityId, data);
        loopWrites += 1;
        } catch (error) {
          loopErrors.push(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
          return;
        }
      }
    })();
  },
  loopWrites: (): number => loopWrites,
  loopErrors: (): string[] => loopErrors,
  async invariants(account: string) {
    return checkInvariants(await db(account));
  },

  // Q5: migrations.
  async seedOutbox(account: string, count: number): Promise<number> {
    const d = await db(account);
    const batch = 500;
    for (let i = 0; i < count; i += batch) {
      const tx = d.transaction(['entities', 'outbox'], 'readwrite');
      for (let j = i; j < Math.min(count, i + batch); j += 1) {
        void tx.objectStore('entities').put({ id: `m${String(j)}`, kind: 'note', version: 1, data: { j }, updatedAt: Date.now() });
        void tx.objectStore('outbox').add({
          opId: `op-${String(j)}`,
          entityId: `m${String(j)}`,
          version: 1,
          payload: { j },
          createdAt: Date.now(),
          status: 'pending',
        });
      }
      await tx.done;
    }
    return d.count('outbox');
  },
  closeAll(): void {
    for (const d of dbs.values()) d.close();
    dbs.clear();
  },
  async upgradeTo2(account: string, failAfter?: number) {
    spike.closeAll();
    const started = performance.now();
    try {
      const d = await openSpikeDb(account, { version: 2, ...(failAfter === undefined ? {} : { failMigrationAfter: failAfter }) });
      const ms = performance.now() - started;
      const all = await d.getAll('outbox');
      const result = {
        ok: true,
        ms,
        version: d.version,
        outbox: all.length,
        transformed: all.filter((o) => o.schema === 2).length,
        hasStatusIndex: d.transaction('outbox').store.indexNames.contains('by-status'),
      };
      d.close();
      return result;
    } catch (error) {
      return { ok: false, error: error instanceof Error ? `${error.name}: ${error.message}` : String(error) };
    }
  },
  async inspect(account: string) {
    // Opens without a version, so it never upgrades.
    const raw = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open(dbName(account));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? new Error('open failed'));
    });
    const version = raw.version;
    const outbox = await new Promise<{ schema?: number }[]>((resolve, reject) => {
      const r = raw.transaction('outbox').objectStore('outbox').getAll();
      r.onsuccess = () => resolve(r.result as { schema?: number }[]);
      r.onerror = () => reject(r.error ?? new Error('read failed'));
    });
    raw.close();
    return { version, outbox: outbox.length, transformed: outbox.filter((o) => o.schema === 2).length };
  },
  async holdV1(account: string, closeOnVersionChange: boolean): Promise<void> {
    const d = await openSpikeDb(account, { version: 1, closeOnVersionChange });
    dbs.set(account, d);
  },
  async openV2Observed(account: string, timeoutMs: number) {
    let blocked = false;
    const started = performance.now();
    const opening = openSpikeDb(account, { version: 2, onBlocked: () => (blocked = true) }).then((d) => {
      const v = d.version;
      d.close();
      return v;
    });
    const timeout = new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), timeoutMs));
    const outcome = await Promise.race([opening, timeout]);
    return { blocked, outcome, ms: performance.now() - started };
  },
  async openOldVersion(account: string) {
    try {
      const d = await openSpikeDb(account, { version: 1 });
      d.close();
      return 'opened';
    } catch (error) {
      return error instanceof Error ? error.name : String(error);
    }
  },

  // Q2 and Q3: leases.
  startLease(role: string, owner: string, options: LeaseOptions, writeEveryMs: number): void {
    void (async () => {
      const d = await db('main');
      agent = new LeaseAgent(d, role, owner, { ...options, now: tabNow, suspended: () => clock.suspendedAt !== null });
      agent.start();
      setInterval(() => {
        if (clock.suspendedAt === null) void agent?.fencedWrite('shared');
      }, writeEveryMs);
    })();
  },
  /** Whether a read of the lease store completes within the timeout (detects a blocked store). */
  async probeRead(timeoutMs: number) {
    const d = await db('main');
    const started = performance.now();
    const read = d.get('leases', 'sync').then((lease) => ({ outcome: 'ok' as const, lease }));
    const timeout = new Promise<{ outcome: 'timeout' }>((r) => setTimeout(() => r({ outcome: 'timeout' }), timeoutMs));
    const result = await Promise.race([read, timeout]);
    return { ...result, ms: performance.now() - started, now: Date.now() };
  },
  /** Whether a read-write transaction on the lease store completes within the timeout. */
  async probeWrite(timeoutMs: number) {
    const d = await db('main');
    const started = performance.now();
    const write = (async () => {
      const tx = d.transaction('meta', 'readwrite');
      await Promise.all([tx.store.put({ key: 'probe', value: Date.now() }), tx.done]);
      const tx2 = d.transaction('leases', 'readwrite');
      await Promise.all([tx2.store.get('sync'), tx2.done]);
      return 'ok' as const;
    })();
    const timeout = new Promise<'timeout'>((r) => setTimeout(() => r('timeout'), timeoutMs));
    const outcome = await Promise.race([write, timeout]);
    return { outcome, ms: performance.now() - started };
  },
  /** Simulated freeze of this tab only: no timer work, and its clock stands still. */
  suspend(): void {
    clock.suspendedAt = tabNow();
  },
  /** Like a real frozen tab on wake: timers resume and the clock is the real time again. */
  wake(): void {
    clock.suspendedAt = null;
  },
  /** This tab's wall clock jumps by ms (negative goes back), as after a manual change. */
  jumpClock(ms: number): void {
    clock.offsetMs += ms;
  },
  leaseState() {
    return agent
      ? { leader: agent.isLeader, epoch: agent.epoch, acquiredAt: agent.acquiredAt, writes: agent.writes, rejected: agent.rejectedWrites }
      : null;
  },
  async writeNow(): Promise<boolean> {
    return agent ? agent.fencedWrite('shared') : false;
  },
  /** Blocks the main thread, like a frozen or throttled tab: no timer, no renewal. */
  freeze(ms: number): void {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      // busy
    }
  },
  async fencing(role: string) {
    return checkFencing(await db('main'), role);
  },
  async acquisitions(role: string) {
    const all = await (await db('main')).getAll('audit');
    return all.filter((a) => a.role === `${role}:acquire`).map((a) => ({ owner: a.owner, epoch: a.epoch, at: a.at }));
  },

  // Q6: heartbeat and large outboxes.
  async heartbeatBench(intervalMs: number, samples: number) {
    const d = await db('main');
    const longTasks: number[] = [];
    let observer: PerformanceObserver | undefined;
    const supportsLongTask = PerformanceObserver.supportedEntryTypes.includes('longtask');
    if (supportsLongTask) {
      observer = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longTasks.push(e.duration);
      });
      observer.observe({ type: 'longtask', buffered: false });
    }
    // Event loop lag probe: how late a 10 ms timer fires. Works in every engine.
    let maxLag = 0;
    let expected = performance.now() + 10;
    const probe = setInterval(() => {
      const now = performance.now();
      maxLag = Math.max(maxLag, now - expected);
      expected = now + 10;
    }, 10);
    const durations: number[] = [];
    const session = newId('session');
    for (let i = 0; i < samples; i += 1) {
      await new Promise((r) => setTimeout(r, intervalMs));
      const t0 = performance.now();
      const tx = d.transaction('heartbeat', 'readwrite');
      await tx.store.put({ key: 'heartbeat', at: Date.now(), sessionId: session });
      await tx.done;
      durations.push(performance.now() - t0);
    }
    clearInterval(probe);
    observer?.disconnect();
    return {
      outbox: await d.count('outbox'),
      heartbeat: summary(durations),
      supportsLongTask,
      longTasksOver50: longTasks.filter((x) => x > 50).length,
      maxLoopLagMs: maxLag,
    };
  },
  async outboxBench(count: number) {
    const d = await db('main');
    await d.clear('outbox');
    const t0 = performance.now();
    await spike.seedOutbox('main', count);
    const seedMs = performance.now() - t0;
    const t1 = performance.now();
    const n = await d.count('outbox');
    const countMs = performance.now() - t1;
    const t2 = performance.now();
    const first: number[] = [];
    let cursor = await d.transaction('outbox').store.openCursor();
    while (cursor && first.length < 100) {
      first.push(cursor.key);
      cursor = await cursor.continue();
    }
    const head100Ms = performance.now() - t2;
    const ordered = first.every((k, i) => i === 0 || k > (first[i - 1] ?? 0));
    const t3 = performance.now();
    const tx = d.transaction('outbox', 'readwrite');
    let removed = 0;
    let del = await tx.store.openCursor();
    while (del && removed < 1000) {
      await del.delete();
      removed += 1;
      del = await del.continue();
    }
    await tx.done;
    const confirm1000Ms = performance.now() - t3;
    const t4 = performance.now();
    const all = await d.getAll('outbox');
    const getAllMs = performance.now() - t4;
    return { count: n, seedMs, countMs, head100Ms, ordered, confirm1000Ms, getAllMs, remaining: all.length };
  },

  // Q4: storage.
  async storageInfo() {
    const s = navigator.storage as StorageManager | undefined;
    const estimate = s && typeof s.estimate === 'function' ? await s.estimate() : null;
    const persistedBefore = s && typeof s.persisted === 'function' ? await s.persisted() : null;
    let persistResult: boolean | string | null = null;
    if (s && typeof s.persist === 'function') {
      persistResult = await Promise.race([
        s.persist(),
        new Promise<string>((r) => setTimeout(() => r('no answer within 3 s'), 3000)),
      ]);
    }
    const persistedAfter = s && typeof s.persisted === 'function' ? await s.persisted() : null;
    return {
      quota: estimate?.quota ?? null,
      usage: estimate?.usage ?? null,
      persistedBefore,
      persistResult,
      persistedAfter,
      databasesApi: typeof indexedDB.databases === 'function',
    };
  },

  // Q7: codec.
  async codecBench(count: number) {
    const d = await db('main');
    const aes = await createAesCodec();
    const results: Record<string, unknown> = {};
    for (const codec of [identityCodec, bytesCodec, aes] as RecordCodec[]) {
      const t0 = performance.now();
      for (let i = 0; i < count; i += 1) {
        await writeEntityWithOutbox(d, `c-${codec.name}-${String(i % 50)}`, { text: 'y'.repeat(500), i }, codec);
      }
      const writeMs = performance.now() - t0;
      const sample = await d.get('entities', `c-${codec.name}-0`);
      const decoded = (await codec.decode(sample?.data)) as { i?: number } | undefined;
      results[codec.name] = { perWriteMs: writeMs / count, roundTrip: typeof decoded?.i === 'number' };
    }
    const hazard: Record<string, string> = {};
    for (const codec of [identityCodec, bytesCodec, aes] as RecordCodec[]) {
      hazard[codec.name] = await writeWithCodecInsideTransaction(d, `h-${codec.name}`, { z: 1 }, codec);
    }
    const inv = await checkInvariants(d);
    return { results, awaitedInsideTransaction: hazard, invariantsAfter: inv };
  },

  // Q8: namespaces.
  async accountScenario() {
    await registerAccount('a');
    await registerAccount('b');
    const a = await db('a');
    const b = await db('b');
    for (let i = 0; i < 20; i += 1) await writeEntityWithOutbox(a, `a${String(i)}`, { owner: 'a' });
    for (let i = 0; i < 30; i += 1) await writeEntityWithOutbox(b, `b${String(i)}`, { owner: 'b' });
    const aSees = (await a.getAll('entities')).map((e) => e.id);
    const bSees = (await b.getAll('entities')).map((e) => e.id);
    const isolated = aSees.every((id) => id.startsWith('a')) && bSees.every((id) => id.startsWith('b'));
    spike.closeAll();
    const before = await listDatabases();
    await deleteAccount('a', 'deleted'); // simulated crash after the database was deleted
    const afterCrash = { registry: await listRegistry(), databases: await listDatabases() };
    const recovered = await recoverDeletions();
    const after = { registry: await listRegistry(), databases: await listDatabases() };
    const bAfter = await db('b');
    const bCount = await bAfter.count('entities');
    const bInvariants = await checkInvariants(bAfter);
    return { isolated, aCount: aSees.length, bCount, before, afterCrash, recovered, after, bInvariants };
  },
};

declare global {
  interface Window {
    spike: typeof spike;
  }
}
window.spike = spike;
