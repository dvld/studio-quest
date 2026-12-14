// Spike 1. One database per account plus a registry database. Deletion is crash safe: the registry
// entry is marked "deleting" first, the account database is deleted, then the entry is removed.
// Startup finishes any deletion that was interrupted.
import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { dbName } from './db.js';

interface RegistrySchema extends DBSchema {
  accounts: { key: string; value: { account: string; dbName: string; state: 'active' | 'deleting' } };
}
const REGISTRY = 'sq-spike1-registry';

export function openRegistry(): Promise<IDBPDatabase<RegistrySchema>> {
  return openDB<RegistrySchema>(REGISTRY, 1, {
    upgrade(db) {
      db.createObjectStore('accounts', { keyPath: 'account' });
    },
  });
}

export async function registerAccount(account: string): Promise<void> {
  const registry = await openRegistry();
  await registry.put('accounts', { account, dbName: dbName(account), state: 'active' });
  registry.close();
}

export type DeleteStep = 'marked' | 'deleted' | 'done';

/** Deletes an account. `stopAfter` simulates a crash between steps. */
export async function deleteAccount(account: string, stopAfter?: DeleteStep): Promise<void> {
  const registry = await openRegistry();
  await registry.put('accounts', { account, dbName: dbName(account), state: 'deleting' });
  if (stopAfter === 'marked') return registry.close();
  await deleteDB(dbName(account));
  if (stopAfter === 'deleted') return registry.close();
  await registry.delete('accounts', account);
  registry.close();
}

/** Run at startup: finish interrupted deletions. Returns the accounts that were finished. */
export async function recoverDeletions(): Promise<string[]> {
  const registry = await openRegistry();
  const pending = (await registry.getAll('accounts')).filter((a) => a.state === 'deleting');
  registry.close();
  for (const entry of pending) await deleteAccount(entry.account);
  return pending.map((p) => p.account);
}

export async function listRegistry(): Promise<{ account: string; state: string }[]> {
  const registry = await openRegistry();
  const all = await registry.getAll('accounts');
  registry.close();
  return all.map(({ account, state }) => ({ account, state }));
}

/** Database names the browser reports, where `indexedDB.databases()` exists. */
export async function listDatabases(): Promise<string[] | null> {
  if (typeof indexedDB.databases !== 'function') return null;
  const all = await indexedDB.databases();
  return all.map((d) => d.name ?? '').filter((n) => n.startsWith('sq-spike1'));
}
