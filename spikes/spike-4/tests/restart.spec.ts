import { expect, test } from '@playwright/test';
import { open, record } from './support.js';

test.describe('Spike 4: conflicts and resolutions survive a restart and a replay (BR-CNF-010, BR-SYN-002, BR-SYN-006)', () => {
  test('S4-AC6: an open conflict survives a reload with both versions, and so does the resolution before it is sent', async ({ page, browserName }) => {
    await open(page, true);
    await page.evaluate(() => window.spike4.scenario('note'));
    await page.evaluate(() => window.spike4.persist());

    // Restart 1: the conflict is still open and holds both versions.
    expect(await open(page, false)).toBe(true);
    const afterConflict = await page.evaluate(() => window.spike4.summary());
    expect(afterConflict.A.open).toBe(1);
    expect(afterConflict.A.records[0]).toMatchObject({ status: 'open' });
    expect(afterConflict.A.records[0]?.local).toBeGreaterThan(0);
    expect(afterConflict.A.records[0]?.server).toBeGreaterThan(0);
    expect(afterConflict.B.open).toBe(0);

    // The engineer resolves while offline from the server's point of view: the resolution is queued, not sent.
    const ok = await page.evaluate(() => window.spike4.resolve('n1', {}, '[B1][A1]'));
    expect(ok).toBe(true);
    await page.evaluate(() => window.spike4.persist());

    // Restart 2: the resolution is still queued, and the record says it is being resolved.
    await open(page, false);
    const queued = await page.evaluate(() => window.spike4.summary());
    expect(queued.A.pending).toBe(1);
    expect(queued.A.records[0]?.status).toBe('resolving');

    // Send it twice, as a duplicate delivery would. The server applies it once.
    const before = queued.appliedOps['n1'] ?? 0;
    await page.evaluate(() => window.spike4.sync('A', { lostAck: 0, duplicate: 1, reorder: 0 }));
    await page.evaluate(() => window.spike4.persist());
    const sent = await page.evaluate(() => window.spike4.summary());
    expect(sent.appliedOps['n1']).toBe(before + 1);
    expect(sent.A.pending).toBe(0);
    expect(sent.A.records[0]?.status).toBe('resolved');

    // Restart 3, then a replay of the same operation: refused as a duplicate, nothing changes.
    await open(page, false);
    const replay = await page.evaluate(() => window.spike4.replay('n1'));
    expect(replay).toBe('DUPLICATE_OPERATION');
    const final = await page.evaluate(() => window.spike4.summary());
    expect(final.appliedOps['n1']).toBe(before + 1);
    expect(final.A.records[0]).toMatchObject({ status: 'resolved' });
    expect(final.A.records[0]?.local).toBeGreaterThan(0);
    expect(final.A.records[0]?.server).toBeGreaterThan(0);
    expect(final.server['n1']?.state).toEqual({ text: '[B1][A1]' });
    record('restart-note', browserName, { afterConflict, queued, sent, final });
  });

  test('S4-AC6: a lost response followed by a restart does not apply the resolution twice', async ({ page, browserName }) => {
    await open(page, true);
    await page.evaluate(() => window.spike4.scenario('project'));
    await page.evaluate(() => window.spike4.resolve('j1', { name: 'mine', bpm: 'theirs' }));
    const queued = await page.evaluate(() => window.spike4.summary());
    const before = queued.appliedOps['j1'] ?? 0;
    // The server applies it and the response is lost. The device does not know.
    await page.evaluate(() => window.spike4.sync('A', { lostAck: 1, duplicate: 0, reorder: 0 }));
    await page.evaluate(() => window.spike4.persist());
    const lost = await page.evaluate(() => window.spike4.summary());
    expect(lost.appliedOps['j1']).toBe(before + 1);
    expect(lost.A.pending).toBe(1); // still believes it is unsent

    await open(page, false);
    await page.evaluate(() => window.spike4.sync('A'));
    const after = await page.evaluate(() => window.spike4.summary());
    expect(after.appliedOps['j1']).toBe(before + 1); // not applied a second time
    expect(after.A.pending).toBe(0);
    expect(after.A.records[0]?.status).toBe('resolved');
    expect(after.server['j1']?.state).toMatchObject({ name: 'Harbour EP', bpm: 120 });
    record('restart-lost-ack', browserName, { lost, after });
  });
});
