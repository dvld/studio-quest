// Spike 1. Lease records with epoch fencing, coordinated through IndexedDB and BroadcastChannel.
// The Web Locks API is optional: when enabled, a held lock lets the holder take the lease at once.
import { newId, type SpikeDb } from './db.js';

export interface LeaseOptions {
  ttlMs: number;
  renewMs: number;
  useBroadcast: boolean;
  useLocks: boolean;
  /** Expire the lease on pagehide (default true). Off simulates a crash. */
  releaseOnHide?: boolean;
  /** The tab's wall clock. Tests shift or freeze it per tab. */
  now?: () => number;
  /** While true, timers do nothing, like a frozen tab. */
  suspended?: () => boolean;
}

const CHANNEL = 'sq-spike1-lease';

export class LeaseAgent {
  epoch: number | null = null;
  acquiredAt: number | null = null;
  writes = 0;
  rejectedWrites = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private channel: BroadcastChannel | undefined;
  private holdsLock = false;
  private stopped = false;

  constructor(
    private readonly db: SpikeDb,
    readonly role: string,
    readonly owner: string,
    private readonly options: LeaseOptions,
  ) {}

  start(): void {
    if (this.options.useBroadcast) {
      this.channel = new BroadcastChannel(CHANNEL);
      this.channel.onmessage = (event: MessageEvent<{ type: string; role: string }>) => {
        if (event.data.role === this.role && event.data.type === 'released') void this.tick();
      };
    }
    if (this.options.useLocks && 'locks' in navigator) {
      void navigator.locks.request(`sq-spike1-${this.role}`, () => {
        this.holdsLock = true;
        void this.tick();
        // Held until the document goes away.
        return new Promise<void>(() => undefined);
      });
    }
    this.timer = setInterval(() => {
      if (!this.options.suspended?.()) void this.tick();
    }, this.options.renewMs);
    void this.tick();
    if (this.options.releaseOnHide !== false) addEventListener('pagehide', () => void this.release());
  }

  stop(): void {
    this.stopped = true;
    if (this.timer !== undefined) clearInterval(this.timer);
    this.channel?.close();
  }

  private now(): number {
    return this.options.now ? this.options.now() : Date.now();
  }

  get isLeader(): boolean {
    return this.epoch !== null;
  }

  /** Acquire, renew or observe the lease in one transaction. */
  async tick(): Promise<void> {
    if (this.stopped) return;
    if (this.options.useLocks && !this.holdsLock) {
      this.epoch = null;
      return;
    }
    try {
      const tx = this.db.transaction(['leases', 'audit'], 'readwrite');
      const leases = tx.objectStore('leases');
      const lease = await leases.get(this.role);
      const now = this.now();
      const mine = lease !== undefined && lease.owner === this.owner && lease.epoch === this.epoch;
      const free = lease === undefined || lease.expiresAt <= now;
      if (mine || free || this.holdsLock) {
        const epoch = mine && lease ? lease.epoch : (lease?.epoch ?? 0) + 1;
        // All writes issued together, no await between them (see db.ts).
        const writes: Promise<unknown>[] = [
          leases.put({ role: this.role, owner: this.owner, epoch, expiresAt: now + this.options.ttlMs }),
        ];
        if (!mine) {
          writes.push(tx.objectStore('audit').add({ role: `${this.role}:acquire`, epoch, owner: this.owner, at: now }));
        }
        await Promise.all([...writes, tx.done]);
        if (!mine) this.acquiredAt = now;
        this.epoch = epoch;
      } else {
        await tx.done;
        this.epoch = null;
      }
    } catch {
      this.epoch = null;
    }
  }

  /**
   * A write that only commits while this agent holds the current epoch. The lease check and the
   * write are in the same transaction, so a tab that lost the lease cannot commit.
   */
  async fencedWrite(entityId: string): Promise<boolean> {
    if (this.epoch === null) return false;
    const epoch = this.epoch;
    const tx = this.db.transaction(['leases', 'audit', 'entities', 'outbox'], 'readwrite');
    try {
      const lease = await tx.objectStore('leases').get(this.role);
      const now = this.now();
      if (!lease || lease.owner !== this.owner || lease.epoch !== epoch || lease.expiresAt <= now) {
        tx.abort();
        await tx.done.catch(() => undefined);
        this.rejectedWrites += 1;
        this.epoch = null;
        return false;
      }
      const entities = tx.objectStore('entities');
      const current = await entities.get(entityId);
      const version = (current?.version ?? 0) + 1;
      await Promise.all([
        entities.put({ id: entityId, kind: 'note', version, data: { by: this.owner }, updatedAt: now }),
        tx.objectStore('outbox').add({
          opId: newId('op'),
          entityId,
          version,
          payload: { by: this.owner },
          createdAt: now,
          status: 'pending',
        }),
        tx.objectStore('audit').add({ role: this.role, epoch, owner: this.owner, at: now }),
        tx.done,
      ]);
      this.writes += 1;
      return true;
    } catch {
      this.rejectedWrites += 1;
      return false;
    }
  }

  /** Best effort on pagehide: expire the lease and tell the other tabs. */
  async release(): Promise<void> {
    if (this.epoch === null) return;
    const epoch = this.epoch;
    this.channel?.postMessage({ type: 'released', role: this.role });
    try {
      const tx = this.db.transaction('leases', 'readwrite');
      const lease = await tx.store.get(this.role);
      if (lease && lease.owner === this.owner && lease.epoch === epoch) {
        await tx.store.put({ ...lease, expiresAt: 0 });
      }
      await tx.done;
      this.channel?.postMessage({ type: 'released', role: this.role });
    } catch {
      // The page is going away. The lease expires by itself.
    }
  }
}

export interface FencingReport {
  writes: number;
  acquisitions: number;
  epochRegressions: number;
  epochsWithSeveralOwners: number;
  owners: number;
}

/** The epoch audit oracle: commit order must never go back to an older epoch, one owner per epoch. */
export async function checkFencing(db: SpikeDb, role: string): Promise<FencingReport> {
  const audit = await db.getAll('audit');
  const writes = audit.filter((a) => a.role === role);
  const acquisitions = audit.filter((a) => a.role === `${role}:acquire`);
  let epochRegressions = 0;
  let maxEpoch = 0;
  const ownersByEpoch = new Map<number, Set<string>>();
  for (const w of writes) {
    if (w.epoch < maxEpoch) epochRegressions += 1;
    maxEpoch = Math.max(maxEpoch, w.epoch);
    const set = ownersByEpoch.get(w.epoch) ?? new Set<string>();
    set.add(w.owner);
    ownersByEpoch.set(w.epoch, set);
  }
  let epochsWithSeveralOwners = 0;
  for (const set of ownersByEpoch.values()) if (set.size > 1) epochsWithSeveralOwners += 1;
  return {
    writes: writes.length,
    acquisitions: acquisitions.length,
    epochRegressions,
    epochsWithSeveralOwners,
    owners: new Set(writes.map((w) => w.owner)).size,
  };
}
