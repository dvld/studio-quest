import { err, type Result } from '@studioquest/shared-kernel';

import {
  type LocalDatabaseError,
  LocalDatabase,
  type LocalRecord,
  deleteUserDatabase,
} from '../app/core/adapters/indexeddb/local-database';

/**
 * Hooks for the IndexedDB adapter proof. The end-to-end tests call them with `page.evaluate`, so the
 * adapter is exercised in a real browser (decision D-08). They exist only in the validation build.
 * Every value they return is plain data, so it can cross the browser boundary.
 */
export interface OpenSummary {
  readonly version: number;
  readonly stores: readonly string[];
  readonly hasKindIndex: boolean;
}

export interface ValidationHooks {
  open(userId: string, schemaVersion?: number): Promise<Result<OpenSummary, LocalDatabaseError>>;
  put(userId: string, record: LocalRecord): Promise<Result<null, LocalDatabaseError | 'NOT_OPEN'>>;
  putAll(
    userId: string,
    records: readonly LocalRecord[],
  ): Promise<Result<null, LocalDatabaseError | 'NOT_OPEN'>>;
  /** Writes the records and then one that cannot be stored, to prove the batch is all or nothing. */
  putAllThenFail(
    userId: string,
    records: readonly LocalRecord[],
  ): Promise<Result<null, LocalDatabaseError | 'NOT_OPEN'>>;
  get(
    userId: string,
    id: string,
  ): Promise<Result<LocalRecord | null, LocalDatabaseError | 'NOT_OPEN'>>;
  listByKind(
    userId: string,
    kind: string,
  ): Promise<Result<readonly LocalRecord[], LocalDatabaseError | 'NOT_OPEN'>>;
  count(userId: string): Promise<number>;
  close(userId: string): void;
  remove(userId: string): Promise<void>;
}

const handles = new Map<string, LocalDatabase>();

const notOpen = err('NOT_OPEN' as const);

const hooks: ValidationHooks = {
  async open(userId, schemaVersion) {
    const opened = await LocalDatabase.open(
      userId,
      schemaVersion === undefined ? {} : { schemaVersion },
    );
    if (!opened.ok) return opened;
    handles.get(userId)?.close();
    handles.set(userId, opened.value);
    const { schemaVersion: version, storeNames, hasKindIndex } = opened.value;
    return { ok: true, value: { version, stores: storeNames, hasKindIndex } };
  },
  async put(userId, record) {
    const database = handles.get(userId);
    if (database === undefined) return notOpen;
    const result = await database.put(record);
    return result.ok ? { ok: true, value: null } : result;
  },
  async putAll(userId, records) {
    const database = handles.get(userId);
    if (database === undefined) return notOpen;
    const result = await database.putAll(records);
    return result.ok ? { ok: true, value: null } : result;
  },
  async putAllThenFail(userId, records) {
    const database = handles.get(userId);
    if (database === undefined) return notOpen;
    // A function cannot be structured-cloned, so IndexedDB refuses this record.
    const unstorable: LocalRecord = {
      id: 'unstorable',
      ownerId: userId,
      kind: 'bad',
      data: () => 1,
    };
    const result = await database.putAll([...records, unstorable]);
    return result.ok ? { ok: true, value: null } : result;
  },
  async get(userId, id) {
    const database = handles.get(userId);
    if (database === undefined) return notOpen;
    const result = await database.get(id);
    return result.ok ? { ok: true, value: result.value ?? null } : result;
  },
  async listByKind(userId, kind) {
    const database = handles.get(userId);
    return database === undefined ? notOpen : database.listByKind(kind);
  },
  async count(userId) {
    return (await handles.get(userId)?.count()) ?? 0;
  },
  close(userId) {
    handles.get(userId)?.close();
    handles.delete(userId);
  },
  async remove(userId) {
    handles.get(userId)?.close();
    handles.delete(userId);
    await deleteUserDatabase(userId);
  },
};

Object.defineProperty(globalThis, '__studioquestValidation', { value: hooks });
