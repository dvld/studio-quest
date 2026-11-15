import { err, ok, type Result } from '@studioquest/shared-kernel';
import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type IDBPTransaction } from 'idb';

/**
 * A minimal proof of the IndexedDB approach (ADR-0036): one database per user, a versioned schema,
 * atomic multi-record writes and typed errors. It is not the offline data layer. The real stores,
 * outbox and sync metadata are designed in the data modeling roadmap phase.
 *
 * Isolation (ENG-SEC-052): a database is named after the user ID, so an instance opened for one
 * user has no handle on another user's data. Every record also carries its owner ID, and a record
 * with a different owner is refused (ENG-SEC-042).
 */

/** The schema version the application writes. Older databases are upgraded in place. */
export const SCHEMA_VERSION = 2;

export type LocalDatabaseError =
  | 'INVALID_USER'
  | 'UNAVAILABLE'
  | 'SCHEMA_TOO_NEW'
  | 'OWNER_MISMATCH'
  | 'INVALID_RECORD'
  | 'WRITE_FAILED';

export interface LocalRecord {
  readonly id: string;
  readonly ownerId: string;
  readonly kind: string;
  readonly data: unknown;
}

interface LocalSchema extends DBSchema {
  records: {
    key: string;
    value: LocalRecord;
    indexes: { 'by-kind': string };
  };
  meta: {
    key: string;
    value: { readonly key: string; readonly value: number };
  };
}

type Database = IDBPDatabase<LocalSchema>;

const USER_ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const BY_KIND = 'by-kind';

export function databaseName(userId: string): string {
  return `studioquest:${userId}`;
}

function upgrade(
  database: Database,
  oldVersion: number,
  targetVersion: number | null,
  transaction: IDBPTransaction<LocalSchema, ArrayLike<'records' | 'meta'>, 'versionchange'>,
): void {
  const target = targetVersion ?? SCHEMA_VERSION;
  if (oldVersion < 1 && target >= 1) {
    database.createObjectStore('records', { keyPath: 'id' });
  }
  if (oldVersion < 2 && target >= 2) {
    transaction.objectStore('records').createIndex(BY_KIND, 'kind');
    database.createObjectStore('meta', { keyPath: 'key' });
  }
}

function isLocalRecord(value: unknown): value is LocalRecord {
  if (typeof value !== 'object' || value === null) return false;
  return (
    'id' in value &&
    typeof value.id === 'string' &&
    'ownerId' in value &&
    typeof value.ownerId === 'string' &&
    'kind' in value &&
    typeof value.kind === 'string' &&
    'data' in value
  );
}

function errorName(error: unknown): string {
  return error instanceof DOMException || error instanceof Error ? error.name : 'Error';
}

/** A handle on one user's local database. */
export class LocalDatabase {
  public readonly userId: string;
  /** False for a database still at schema version 1, which has no kind index. */
  public readonly hasKindIndex: boolean;
  private readonly database: Database;

  private constructor(userId: string, database: Database, hasKindIndex: boolean) {
    this.userId = userId;
    this.database = database;
    this.hasKindIndex = hasKindIndex;
  }

  /**
   * Opens, and if needed creates or upgrades, the database of one user. `schemaVersion` exists so
   * tests can create an older database. The application always uses the default.
   */
  public static async open(
    userId: string,
    options: { readonly schemaVersion?: number } = {},
  ): Promise<Result<LocalDatabase, LocalDatabaseError>> {
    if (!USER_ID_PATTERN.test(userId)) return err('INVALID_USER');
    if (typeof indexedDB === 'undefined') return err('UNAVAILABLE');
    const version = options.schemaVersion ?? SCHEMA_VERSION;
    try {
      const database = await openDB<LocalSchema>(databaseName(userId), version, {
        upgrade: (db, oldVersion, targetVersion, transaction) => {
          upgrade(db, oldVersion, targetVersion, transaction);
        },
      });
      // Another tab is upgrading the schema. Close this connection, so it does not block that tab.
      database.addEventListener('versionchange', () => {
        database.close();
      });
      const hasKindIndex =
        database.objectStoreNames.contains('records') &&
        database.transaction('records').store.indexNames.contains(BY_KIND);
      return ok(new LocalDatabase(userId, database, hasKindIndex));
    } catch (error) {
      // A database written by a newer version of the app is never downgraded or overwritten.
      return err(errorName(error) === 'VersionError' ? 'SCHEMA_TOO_NEW' : 'UNAVAILABLE');
    }
  }

  public get schemaVersion(): number {
    return this.database.version;
  }

  public get storeNames(): readonly string[] {
    return [...this.database.objectStoreNames];
  }

  /** Writes records in one transaction. All are stored, or none are. */
  public async putAll(records: readonly LocalRecord[]): Promise<Result<void, LocalDatabaseError>> {
    if (records.some((record) => record.ownerId !== this.userId)) return err('OWNER_MISMATCH');
    const transaction = this.database.transaction('records', 'readwrite');
    const writes: Promise<unknown>[] = [];
    try {
      for (const record of records) {
        // A record that cannot be cloned throws here, and that alone does not abort the transaction.
        writes.push(transaction.store.put(record));
      }
      await Promise.all([...writes, transaction.done]);
      return ok(undefined);
    } catch {
      // Abort explicitly, so that records written before the failing one are not committed.
      try {
        transaction.abort();
      } catch {
        // The transaction had already finished or aborted on its own.
      }
      // Every pending write now rejects with an AbortError. They were already issued, so mark them
      // as handled. Otherwise each one is reported as an unhandled promise rejection.
      for (const write of writes) write.catch(() => undefined);
      await transaction.done.catch(() => undefined);
      return err('WRITE_FAILED');
    }
  }

  public put(record: LocalRecord): Promise<Result<void, LocalDatabaseError>> {
    return this.putAll([record]);
  }

  public async get(id: string): Promise<Result<LocalRecord | undefined, LocalDatabaseError>> {
    const value: unknown = await this.database.get('records', id);
    if (value === undefined) return ok(undefined);
    if (!isLocalRecord(value)) return err('INVALID_RECORD');
    // Defence in depth: a record that is not this user's is never returned.
    return value.ownerId === this.userId ? ok(value) : err('OWNER_MISMATCH');
  }

  public async listByKind(
    kind: string,
  ): Promise<Result<readonly LocalRecord[], LocalDatabaseError>> {
    const rows: unknown[] = this.hasKindIndex
      ? await this.database.getAllFromIndex('records', BY_KIND, kind)
      : (await this.database.getAll('records')).filter((row) => row.kind === kind);
    const records: LocalRecord[] = [];
    for (const row of rows) {
      if (!isLocalRecord(row)) return err('INVALID_RECORD');
      if (row.ownerId !== this.userId) return err('OWNER_MISMATCH');
      records.push(row);
    }
    return ok(records);
  }

  public async count(): Promise<number> {
    return this.database.count('records');
  }

  public close(): void {
    this.database.close();
  }
}

/**
 * Deletes one user's whole database. For tests and a future sign-out flow. A caller must first
 * make sure nothing unsynchronized is lost (ENG-SEC-053).
 */
export async function deleteUserDatabase(userId: string): Promise<void> {
  if (USER_ID_PATTERN.test(userId)) await deleteDB(databaseName(userId));
}
