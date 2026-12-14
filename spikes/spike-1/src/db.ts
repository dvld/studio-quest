// Spike 1 (throwaway, never merged). Store layout, schema versions and the two atomic write paths.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { identityCodec, type RecordCodec } from './codec.js';

export interface EntityRecord {
  id: string;
  kind: string;
  version: number;
  data: unknown; // encoded by the codec
  updatedAt: number;
}
export interface OutboxEntry {
  seq?: number;
  opId: string;
  entityId: string;
  version: number;
  payload: unknown; // encoded by the codec
  createdAt: number;
  status: 'pending' | 'confirmed';
  schema?: number;
}
export interface TimerEvent {
  eventId: string;
  sessionId: string;
  type: string;
  at: number;
}
export interface TimerProjection {
  key: string;
  sessionId: string;
  eventCount: number;
  lastEventId: string;
}
export interface Lease {
  role: string;
  owner: string;
  epoch: number;
  expiresAt: number;
}
export interface AuditEntry {
  seq?: number;
  role: string;
  epoch: number;
  owner: string;
  at: number;
}

export interface SpikeSchema extends DBSchema {
  entities: { key: string; value: EntityRecord; indexes: { 'by-kind': string } };
  outbox: {
    key: number;
    value: OutboxEntry;
    indexes: { 'by-entity': string; 'by-status': string };
  };
  timerEvents: { key: string; value: TimerEvent; indexes: { 'by-session': string } };
  projections: { key: string; value: TimerProjection };
  heartbeat: { key: string; value: { key: string; at: number; sessionId: string } };
  conflicts: { key: string; value: { id: string; entityId: string } };
  leases: { key: string; value: Lease };
  audit: { key: number; value: AuditEntry };
  meta: { key: string; value: { key: string; value: unknown } };
  /** Alternative layout: the entity and its pending operations in one record (one put). */
  records: { key: string; value: CombinedRecord; indexes: { 'by-pending': number } };
}

export interface CombinedRecord {
  id: string;
  version: number;
  data: unknown;
  /** Set while operations are pending: the sequence of the oldest one, for outbox order. */
  pendingSince?: number;
  pending: { opId: string; version: number; seq: number; payload: unknown }[];
}
export type SpikeDb = IDBPDatabase<SpikeSchema>;

export const dbName = (account: string): string => `sq-spike1:${account}`;

export interface OpenOptions {
  version?: number;
  /** Abort the v1 to v2 upgrade after this many outbox entries were transformed. */
  failMigrationAfter?: number;
  /** Close this connection when a newer version is requested elsewhere. */
  closeOnVersionChange?: boolean;
  onBlocked?: () => void;
}

export async function openSpikeDb(account: string, options: OpenOptions = {}): Promise<SpikeDb> {
  const version = options.version ?? 1;
  const db = await openDB<SpikeSchema>(dbName(account), version, {
    async upgrade(database, oldVersion, newVersion, tx) {
      const target = newVersion ?? version;
      if (oldVersion < 1) {
        database.createObjectStore('entities', { keyPath: 'id' });
        const outbox = database.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true });
        outbox.createIndex('by-entity', 'entityId');
        const events = database.createObjectStore('timerEvents', { keyPath: 'eventId' });
        events.createIndex('by-session', 'sessionId');
        database.createObjectStore('projections', { keyPath: 'key' });
        database.createObjectStore('heartbeat', { keyPath: 'key' });
        database.createObjectStore('conflicts', { keyPath: 'id' });
        database.createObjectStore('leases', { keyPath: 'role' });
        database.createObjectStore('audit', { keyPath: 'seq', autoIncrement: true });
        database.createObjectStore('meta', { keyPath: 'key' });
        const records = database.createObjectStore('records', { keyPath: 'id' });
        records.createIndex('by-pending', 'pendingSince');
      }
      if (oldVersion >= 1 && oldVersion < 2 && target >= 2) {
        // v2: new indexes, and every pending outbox entry is rewritten into the v2 envelope.
        tx.objectStore('entities').createIndex('by-kind', 'kind');
        const outbox = tx.objectStore('outbox');
        outbox.createIndex('by-status', 'status');
        let transformed = 0;
        let cursor = await outbox.openCursor();
        while (cursor) {
          if (options.failMigrationAfter !== undefined && transformed >= options.failMigrationAfter) {
            tx.abort();
            return;
          }
          await cursor.update({ ...cursor.value, schema: 2, payload: { v: 2, body: cursor.value.payload } });
          transformed += 1;
          cursor = await cursor.continue();
        }
      } else if (oldVersion < 1 && target >= 2) {
        tx.objectStore('entities').createIndex('by-kind', 'kind');
        tx.objectStore('outbox').createIndex('by-status', 'status');
      }
    },
    blocked() {
      options.onBlocked?.();
    },
  });
  if (options.closeOnVersionChange) {
    db.addEventListener('versionchange', () => db.close());
  }
  return db;
}

let counter = 0;
export const newId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/** Entity change and its outbox entry in one transaction (the design under test). */
export async function writeEntityWithOutbox(
  db: SpikeDb,
  entityId: string,
  data: unknown,
  codec: RecordCodec = identityCodec,
): Promise<number> {
  // Encode before the transaction opens: an asynchronous codec (WebCrypto) resolves in a later
  // task, and awaiting it inside the transaction lets IndexedDB auto-commit (see the hazard below).
  const encoded = await codec.encode(data);
  const tx = db.transaction(['entities', 'outbox'], 'readwrite');
  const entities = tx.objectStore('entities');
  // Reads first. Then every write is issued in the same synchronous step, with no await between
  // them. If the page is torn down after the first write, the rest are already queued, so the
  // transaction cannot commit half (Firefox commits a transaction whose script stopped issuing
  // requests; see the findings).
  const current = await entities.get(entityId);
  const version = (current?.version ?? 0) + 1;
  const now = Date.now();
  const writes = [
    entities.put({ id: entityId, kind: 'note', version, data: encoded, updatedAt: now }),
    tx.objectStore('outbox').add({
      opId: newId('op'),
      entityId,
      version,
      payload: encoded,
      createdAt: now,
      status: 'pending',
    }),
  ];
  await Promise.all([...writes, tx.done]);
  return version;
}

/** The same write path, plus an explicit commit() once every write is issued. */
export async function writeEntityWithOutboxAndCommit(db: SpikeDb, entityId: string, data: unknown): Promise<number> {
  const tx = db.transaction(['entities', 'outbox'], 'readwrite');
  const entities = tx.objectStore('entities');
  const current = await entities.get(entityId);
  const version = (current?.version ?? 0) + 1;
  const now = Date.now();
  const writes = [
    entities.put({ id: entityId, kind: 'note', version, data, updatedAt: now }),
    tx.objectStore('outbox').add({
      opId: newId('op'),
      entityId,
      version,
      payload: data,
      createdAt: now,
      status: 'pending',
    }),
  ];
  tx.commit();
  await Promise.all([...writes, tx.done]);
  return version;
}

let combinedSeq = 0;
/** Alternative layout: one record holds the entity and its pending operations, written by one put. */
export async function writeCombinedRecord(db: SpikeDb, entityId: string, data: unknown): Promise<number> {
  const tx = db.transaction('records', 'readwrite');
  const current = await tx.store.get(entityId);
  const version = (current?.version ?? 0) + 1;
  // A real design takes the sequence from a counter in the same transaction or a hybrid clock.
  const seq = Date.now() * 1000 + (combinedSeq++ % 1000);
  const pending = [...(current?.pending ?? []), { opId: newId('op'), version, seq, payload: data }];
  await Promise.all([
    tx.store.put({ id: entityId, version, data, pendingSince: pending[0]?.seq ?? seq, pending }),
    tx.done,
  ]);
  return version;
}

/** Oracle for the combined layout: every version from 1 to the current one has its operation. */
export async function checkCombined(db: SpikeDb): Promise<{ records: number; missingOps: number }> {
  const all = await db.getAll('records');
  let missingOps = 0;
  for (const r of all) {
    const versions = new Set(r.pending.map((p) => p.version));
    for (let v = 1; v <= r.version; v += 1) if (!versions.has(v)) missingOps += 1;
  }
  return { records: all.length, missingOps };
}

/** The first version of the write path: each write awaited before the next is issued. */
export async function writeEntityAwaitingBetweenWrites(db: SpikeDb, entityId: string, data: unknown): Promise<number> {
  const tx = db.transaction(['entities', 'outbox'], 'readwrite');
  const entities = tx.objectStore('entities');
  const current = await entities.get(entityId);
  const version = (current?.version ?? 0) + 1;
  const now = Date.now();
  await entities.put({ id: entityId, kind: 'note', version, data, updatedAt: now });
  await tx.objectStore('outbox').add({
    opId: newId('op'),
    entityId,
    version,
    payload: data,
    createdAt: now,
    status: 'pending',
  });
  await tx.done;
  return version;
}

/** Hazard demonstration: the codec is awaited inside the transaction. */
export async function writeWithCodecInsideTransaction(
  db: SpikeDb,
  entityId: string,
  data: unknown,
  codec: RecordCodec,
): Promise<string> {
  const tx = db.transaction(['entities', 'outbox'], 'readwrite');
  try {
    const entities = tx.objectStore('entities');
    const current = await entities.get(entityId);
    const version = (current?.version ?? 0) + 1;
    const encoded = await codec.encode(data);
    await entities.put({ id: entityId, kind: 'note', version, data: encoded, updatedAt: Date.now() });
    await tx.objectStore('outbox').add({
      opId: newId('op'),
      entityId,
      version,
      payload: encoded,
      createdAt: Date.now(),
      status: 'pending',
    });
    await tx.done;
    return 'committed';
  } catch (error) {
    return error instanceof Error ? error.name : 'unknown';
  }
}

/** Negative control: the same change in two separate transactions. */
export async function writeEntityThenOutboxSeparately(db: SpikeDb, entityId: string, data: unknown): Promise<number> {
  const current = await db.get('entities', entityId);
  const version = (current?.version ?? 0) + 1;
  const now = Date.now();
  await db.put('entities', { id: entityId, kind: 'note', version, data, updatedAt: now });
  await db.add('outbox', {
    opId: newId('op'),
    entityId,
    version,
    payload: data,
    createdAt: now,
    status: 'pending',
  });
  return version;
}

/** Timer event plus projection update in one transaction. */
export async function appendTimerEvent(db: SpikeDb, sessionId: string, type: string): Promise<void> {
  const tx = db.transaction(['timerEvents', 'projections'], 'readwrite');
  const eventId = newId('ev');
  const projections = tx.objectStore('projections');
  const current = await projections.get(sessionId);
  await Promise.all([
    tx.objectStore('timerEvents').add({ eventId, sessionId, type, at: Date.now() }),
    projections.put({
      key: sessionId,
      sessionId,
      eventCount: (current?.eventCount ?? 0) + 1,
      lastEventId: eventId,
    }),
    tx.done,
  ]);
}

/** The first version: the event write is awaited, then the projection is read and written. */
export async function appendTimerEventAwaitingBetweenWrites(db: SpikeDb, sessionId: string, type: string): Promise<void> {
  const tx = db.transaction(['timerEvents', 'projections'], 'readwrite');
  const eventId = newId('ev');
  await tx.objectStore('timerEvents').add({ eventId, sessionId, type, at: Date.now() });
  const projections = tx.objectStore('projections');
  const current = await projections.get(sessionId);
  await projections.put({
    key: sessionId,
    sessionId,
    eventCount: (current?.eventCount ?? 0) + 1,
    lastEventId: eventId,
  });
  await tx.done;
}

export interface InvariantReport {
  entities: number;
  outbox: number;
  entitiesWithoutOutbox: number;
  outboxWithoutEntity: number;
  timerEvents: number;
  projectionMismatches: number;
  mismatchDetails: { session: string; events: number; projected: number | null }[];
}

/** The oracle for atomicity: every entity version has its outbox entry and the reverse. */
export async function checkInvariants(db: SpikeDb): Promise<InvariantReport> {
  const tx = db.transaction(['entities', 'outbox', 'timerEvents', 'projections'], 'readonly');
  const entities = await tx.objectStore('entities').getAll();
  const outbox = await tx.objectStore('outbox').getAll();
  const events = await tx.objectStore('timerEvents').getAll();
  const projections = await tx.objectStore('projections').getAll();
  await tx.done;
  const opsByEntity = new Map<string, Set<number>>();
  for (const op of outbox) {
    const set = opsByEntity.get(op.entityId) ?? new Set<number>();
    set.add(op.version);
    opsByEntity.set(op.entityId, set);
  }
  const entityVersion = new Map(entities.map((e) => [e.id, e.version]));
  let entitiesWithoutOutbox = 0;
  for (const e of entities) {
    const versions = opsByEntity.get(e.id);
    // Every version from 1 to the current one must have exactly its outbox entry.
    for (let v = 1; v <= e.version; v += 1) if (!versions?.has(v)) entitiesWithoutOutbox += 1;
  }
  let outboxWithoutEntity = 0;
  for (const op of outbox) {
    const v = entityVersion.get(op.entityId);
    if (v === undefined || v < op.version) outboxWithoutEntity += 1;
  }
  const eventsBySession = new Map<string, number>();
  for (const ev of events) eventsBySession.set(ev.sessionId, (eventsBySession.get(ev.sessionId) ?? 0) + 1);
  let projectionMismatches = 0;
  const mismatchDetails: { session: string; events: number; projected: number | null }[] = [];
  for (const [session, count] of eventsBySession) {
    const p = projections.find((x) => x.sessionId === session);
    if (!p || p.eventCount !== count) {
      projectionMismatches += 1;
      mismatchDetails.push({ session, events: count, projected: p?.eventCount ?? null });
    }
  }
  for (const p of projections)
    if (!eventsBySession.has(p.sessionId)) {
      projectionMismatches += 1;
      mismatchDetails.push({ session: p.sessionId, events: 0, projected: p.eventCount });
    }
  return {
    entities: entities.length,
    outbox: outbox.length,
    entitiesWithoutOutbox,
    outboxWithoutEntity,
    timerEvents: events.length,
    projectionMismatches,
    mismatchDetails,
  };
}
