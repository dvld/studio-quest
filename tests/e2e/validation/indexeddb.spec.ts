import { randomUUID } from 'node:crypto';

import type { Page } from '@playwright/test';

import type { ValidationHooks } from '../../../apps/web/src/validation/test-hooks';
import { expect, test } from '../support/fixtures';

// ENG-SEC-052, ENG-SEC-005, decision D-08: the IndexedDB adapter runs in a real browser. The
// hooks are installed by the validation build. Every call goes through page.evaluate.

type HookName = keyof ValidationHooks;
type HookArgs<Name extends HookName> = Parameters<ValidationHooks[Name]>;
type HookResult<Name extends HookName> = Awaited<ReturnType<ValidationHooks[Name]>>;

async function call<Name extends HookName>(
  page: Page,
  name: Name,
  ...args: HookArgs<Name>
): Promise<HookResult<Name>> {
  const result: unknown = await page.evaluate(
    async ([hookName, hookArgs]) => {
      // The validation build installs these hooks on the page, so their shape is known here.
      const hooks = Reflect.get(globalThis, '__studioquestValidation') as Record<
        string,
        (...values: unknown[]) => unknown
      >;
      return await hooks[hookName]?.(...hookArgs);
    },
    [name, args] as const,
  );
  // The value is what the hook returned in the browser, serialized across the boundary.
  return result as HookResult<Name>;
}

const record = (owner: string, id: string, kind: string, data: unknown = { label: id }) => ({
  id,
  ownerId: owner,
  kind,
  data,
});

/** A user ID that is unique to this test, so tests never share a database. */
const newUser = (): string => `user-${randomUUID()}`;

test.describe('ENG-SEC-005: the IndexedDB adapter in a real browser', () => {
  test('opens a new database at the current schema version', async ({ page }) => {
    await page.goto('/controls');
    const user = newUser();
    const opened = await call(page, 'open', user);
    expect(opened).toEqual({
      ok: true,
      value: { version: 2, stores: ['meta', 'records'], hasKindIndex: true },
    });
    await call(page, 'remove', user);
  });

  test('upgrades an older database in place and keeps its data', async ({ page }) => {
    await page.goto('/controls');
    const user = newUser();

    const v1 = await call(page, 'open', user, 1);
    expect(v1).toEqual({
      ok: true,
      value: { version: 1, stores: ['records'], hasKindIndex: false },
    });
    expect(
      await call(page, 'putAll', user, [record(user, 'a', 'note'), record(user, 'b', 'note')]),
    ).toEqual({
      ok: true,
      value: null,
    });
    await call(page, 'close', user);

    const v2 = await call(page, 'open', user);
    expect(v2).toEqual({
      ok: true,
      value: { version: 2, stores: ['meta', 'records'], hasKindIndex: true },
    });
    expect(await call(page, 'count', user)).toBe(2);
    expect(await call(page, 'get', user, 'a')).toEqual({
      ok: true,
      value: record(user, 'a', 'note'),
    });
    const byKind = await call(page, 'listByKind', user, 'note');
    expect(byKind.ok && byKind.value.map((item) => item.id).sort()).toEqual(['a', 'b']);
    await call(page, 'remove', user);
  });

  test('refuses to open a database written by a newer schema and leaves it unchanged', async ({
    page,
  }) => {
    await page.goto('/controls');
    const user = newUser();
    await call(page, 'open', user);
    await call(page, 'put', user, record(user, 'keep', 'note'));
    await call(page, 'close', user);

    expect(await call(page, 'open', user, 1)).toEqual({ ok: false, error: 'SCHEMA_TOO_NEW' });

    await call(page, 'open', user);
    expect(await call(page, 'get', user, 'keep')).toEqual({
      ok: true,
      value: record(user, 'keep', 'note'),
    });
    await call(page, 'remove', user);
  });

  test('a transaction round trip stores, reads back and overwrites records', async ({ page }) => {
    await page.goto('/controls');
    const user = newUser();
    await call(page, 'open', user);
    const records = [
      record(user, 'r1', 'note', { text: 'first', nested: { n: 1, list: [1, 2, 3] } }),
      record(user, 'r2', 'note', 'plain text'),
      record(user, 'r3', 'task', null),
    ];
    expect(await call(page, 'putAll', user, records)).toEqual({ ok: true, value: null });
    expect(await call(page, 'count', user)).toBe(3);
    for (const item of records) {
      expect(await call(page, 'get', user, item.id)).toEqual({ ok: true, value: item });
    }
    const tasks = await call(page, 'listByKind', user, 'task');
    expect(tasks.ok && tasks.value.map((item) => item.id)).toEqual(['r3']);

    await call(page, 'put', user, record(user, 'r2', 'note', 'changed'));
    expect(await call(page, 'count', user)).toBe(3);
    const changed = await call(page, 'get', user, 'r2');
    expect(changed.ok && changed.value?.data).toBe('changed');
    await call(page, 'remove', user);
  });

  test('a batch is all or nothing: one record that cannot be stored undoes the others', async ({
    page,
  }) => {
    await page.goto('/controls');
    const user = newUser();
    await call(page, 'open', user);
    await call(page, 'put', user, record(user, 'existing', 'note'));

    const failed = await call(page, 'putAllThenFail', user, [
      record(user, 'x1', 'note'),
      record(user, 'x2', 'note'),
    ]);
    expect(failed).toEqual({ ok: false, error: 'WRITE_FAILED' });
    expect(await call(page, 'count', user)).toBe(1);
    const x1 = await call(page, 'get', user, 'x1');
    expect(x1).toEqual({ ok: true, value: null });
    await call(page, 'remove', user);
  });

  test('data survives a page reload', async ({ page }) => {
    await page.goto('/controls');
    const user = newUser();
    await call(page, 'open', user);
    await call(page, 'put', user, record(user, 'persisted', 'note'));
    await call(page, 'close', user);

    await page.reload();
    await call(page, 'open', user);
    expect(await call(page, 'get', user, 'persisted')).toEqual({
      ok: true,
      value: record(user, 'persisted', 'note'),
    });
    await call(page, 'remove', user);
  });

  test('rejects user IDs that are not safe database names', async ({ page }) => {
    await page.goto('/controls');
    for (const bad of ['', 'a/b', '../x', 'has space', 'x'.repeat(129)]) {
      expect(await call(page, 'open', bad), JSON.stringify(bad)).toEqual({
        ok: false,
        error: 'INVALID_USER',
      });
    }
  });
});

test.describe('ENG-SEC-052: local data is isolated per user', () => {
  test('one user cannot read or list another user’s records', async ({ page }) => {
    await page.goto('/controls');
    const alice = newUser();
    const bob = newUser();
    await call(page, 'open', alice);
    await call(page, 'putAll', alice, [
      record(alice, 'secret-1', 'note'),
      record(alice, 'secret-2', 'note'),
    ]);

    await call(page, 'open', bob);
    expect(await call(page, 'count', bob)).toBe(0);
    expect(await call(page, 'get', bob, 'secret-1')).toEqual({ ok: true, value: null });
    expect(await call(page, 'listByKind', bob, 'note')).toEqual({ ok: true, value: [] });

    expect(await call(page, 'count', alice)).toBe(2);
    await call(page, 'remove', alice);
    await call(page, 'remove', bob);
  });

  test('a user cannot write a record that belongs to another user', async ({ page }) => {
    await page.goto('/controls');
    const alice = newUser();
    const bob = newUser();
    await call(page, 'open', alice);
    await call(page, 'open', bob);

    expect(await call(page, 'put', bob, record(alice, 'forged', 'note'))).toEqual({
      ok: false,
      error: 'OWNER_MISMATCH',
    });
    const mixed = await call(page, 'putAll', bob, [
      record(bob, 'own', 'note'),
      record(alice, 'forged', 'note'),
    ]);
    expect(mixed).toEqual({ ok: false, error: 'OWNER_MISMATCH' });
    expect(await call(page, 'count', bob)).toBe(0);
    expect(await call(page, 'count', alice)).toBe(0);
    await call(page, 'remove', alice);
    await call(page, 'remove', bob);
  });

  test('each user has a separate database', async ({ page }) => {
    await page.goto('/controls');
    const alice = newUser();
    const bob = newUser();
    await call(page, 'open', alice);
    await call(page, 'open', bob);
    const names = await page.evaluate(async () => {
      const databases = await indexedDB.databases();
      return databases.map((database) => database.name ?? '');
    });
    expect(names).toContain(`studioquest:${alice}`);
    expect(names).toContain(`studioquest:${bob}`);
    expect(`studioquest:${alice}`).not.toBe(`studioquest:${bob}`);

    await call(page, 'remove', alice);
    const after = await page.evaluate(async () =>
      (await indexedDB.databases()).map((database) => database.name ?? ''),
    );
    expect(after).not.toContain(`studioquest:${alice}`);
    expect(after).toContain(`studioquest:${bob}`);
    await call(page, 'remove', bob);
  });
});
