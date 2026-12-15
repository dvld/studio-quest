// Spike 2 scenarios against the sandbox API. Only application traffic with the test users' tokens:
// no AWS management calls. Usage: node spikes/spike-2/run.mjs [scenario ...]
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { counters, globalSignOut, gql, id, outputs, percentile, refresh, rng, signIn, users } from './lib.mjs';

const resultsDir = join(import.meta.dirname, 'results');
function record(name, data) {
  mkdirSync(resultsDir, { recursive: true });
  writeFileSync(join(resultsDir, `${name}.json`), `${JSON.stringify({ at: new Date().toISOString(), ...data }, null, 2)}\n`);
  console.log(`${name}: ${JSON.stringify(data.summary ?? data).slice(0, 400)}`);
}

const WRITE_RESULT = 'status version detail';
const M = {
  create: `mutation ($id: ID!, $body: String!, $opId: String!) { syncCreateNote(id: $id, body: $body, opId: $opId) { ${WRITE_RESULT} } }`,
  update: `mutation ($id: ID!, $body: String!, $v: Int!, $opId: String!) { syncUpdateNote(id: $id, body: $body, expectedVersion: $v, opId: $opId) { ${WRITE_RESULT} } }`,
  project: `mutation ($id: ID!, $name: String!) { syncCreateProject(id: $id, name: $name) { ${WRITE_RESULT} } }`,
  timer: `mutation ($id: ID!, $s: String!, $t: String!, $w: Float!, $m: Float!, $d: String!, $q: Int!) { syncTimerEvent(id: $id, sessionId: $s, type: $t, wall: $w, mono: $m, deviceId: $d, seq: $q) { ${WRITE_RESULT} } }`,
  getNote: `query ($id: ID!) { getNote(id: $id) { id body version lastOpId owner updatedAt } }`,
  listProjects: `query { listProjects(limit: 100) { items { id } } }`,
  getControl: `query ($id: ID!) { getControl(id: $id) { id kind count activeSessionId expiresAt } }`,
  delta: `query ($owner: String!, $since: String!, $next: String) { notesByOwnerUpdated(owner: $owner, updatedAt: { gt: $since }, limit: 100, nextToken: $next) { items { id version updatedAt } nextToken } }`,
  runtime: `query { runtimeCheck }`,
  genCreateProject: `mutation ($id: ID!) { createProject(input: { id: $id, name: "direct" }) { id } }`,
  genUpdateNote: `mutation ($id: ID!) { updateNote(input: { id: $id, version: 999, body: "direct" }) { id } }`,
  genCreateTimer: `mutation ($id: ID!) { createTimerEvent(input: { id: $id, sessionId: "x", type: "start", wall: 0, mono: 0, deviceId: "x", seq: 0 }) { id } }`,
};

const cfg = outputs();
const [ua, ub] = users();
let sa = await signIn(cfg, ua);
let sb = await signIn(cfg, ub);

/** Sends one write until it gets a final status. Network errors and RETRY are retried with backoff. */
async function send(s, query, vars, opName, stats) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      const r = await gql(cfg, s, query, vars, opName);
      const field = r.data ? Object.values(r.data)[0] : null;
      if (field && field.status !== 'RETRY') return { ...field, ms: r.ms };
      if (field?.status === 'RETRY') stats.retries = (stats.retries ?? 0) + 1;
      else if (r.errors) return { status: 'GRAPHQL_ERROR', detail: r.errors.map((e) => `${e.errorType}: ${e.message}`).join('; '), ms: r.ms };
    } catch (error) {
      stats.networkErrors = (stats.networkErrors ?? 0) + 1;
      if (attempt === 7) throw error;
    }
    await new Promise((r) => setTimeout(r, 50 * 2 ** attempt));
  }
  return { status: 'GAVE_UP' };
}

const scenarios = {
  async runtime() {
    const r = await gql(cfg, sa, M.runtime, {}, 'runtimeCheck');
    const value = r.data?.runtimeCheck ? JSON.parse(r.data.runtimeCheck) : null;
    record('runtime', { summary: { value, errors: r.errors ?? null } });
  },

  // AC1: 1,000 operations with duplicates, lost responses, outages and reordering across entities.
  async replay() {
    const rand = rng(Number(process.env.SPIKE_SEED ?? 20261216));
    const NOTES = 20;
    const OPS = Number(process.env.SPIKE_OPS ?? 1000);
    const notes = Array.from({ length: NOTES }, () => ({ id: id('note'), queue: [], version: 0, body: '' }));
    // Build each note's operations locally, as the outbox would: create, then updates on the local version.
    for (let i = 0; i < OPS; i += 1) {
      const n = notes[i < NOTES ? i : Math.floor(rand() * NOTES)];
      const body = n.body ? `${n.body},${String(i)}` : String(i);
      n.queue.push(n.version === 0 ? { kind: 'create', opId: id('op'), body } : { kind: 'update', opId: id('op'), body, expected: n.version });
      n.version += 1;
      n.body = body;
    }
    const stats = { sent: 0, applied: 0, duplicateAnswers: 0, injectedDuplicates: 0, lostResponses: 0, outages: 0, unexpected: [] };
    let outageUntil = 0;
    const latencies = [];
    const worker = async (n) => {
      for (const op of n.queue) {
        const q = op.kind === 'create' ? M.create : M.update;
        const vars = op.kind === 'create' ? { id: n.id, body: op.body, opId: op.opId } : { id: n.id, body: op.body, v: op.expected, opId: op.opId };
        let done = false;
        let applied = false;
        while (!done) {
          if (Date.now() < outageUntil) {
            await new Promise((r) => setTimeout(r, 20));
            continue;
          }
          if (rand() < 0.01) {
            outageUntil = Date.now() + 200 + Math.floor(rand() * 800); // an outage: nothing can be sent
            stats.outages += 1;
            continue;
          }
          stats.sent += 1;
          const r = await send(sa, q, vars, op.kind, stats);
          latencies.push(r.ms ?? 0);
          if (rand() < 0.1) {
            stats.lostResponses += 1; // the response is lost: the client does not know and sends again
            if (r.status === 'APPLIED') applied = true;
            continue;
          }
          if (r.status === 'APPLIED') applied = true;
          else if (r.status === 'DUPLICATE_OPERATION') stats.duplicateAnswers += 1;
          else stats.unexpected.push({ op: op.opId, status: r.status, detail: r.detail });
          done = true;
          if (rand() < 0.1) {
            stats.injectedDuplicates += 1; // a duplicate delivery after success
            const d = await send(sa, q, vars, `${op.kind}-dup`, stats);
            if (d.status !== 'DUPLICATE_OPERATION') stats.unexpected.push({ op: op.opId, dupStatus: d.status });
            else stats.duplicateAnswers += 1;
          }
        }
        if (applied) stats.applied += 1;
      }
    };
    // Entities run in random interleavings, 8 at a time; each entity's operations stay in order.
    const order = [...notes].sort(() => rand() - 0.5);
    const pool = [];
    for (const n of order) {
      pool.push(worker(n));
      if (pool.length >= 8) await Promise.race(pool.map((p, i) => p.then(() => i))).then((i) => pool.splice(i, 1));
    }
    await Promise.all(pool);
    // Oracle: every note has exactly one version per operation and the body built locally.
    let mismatched = 0;
    for (const n of notes) {
      const r = await gql(cfg, sa, M.getNote, { id: n.id }, 'getNote');
      const got = r.data?.getNote;
      if (!got || got.version !== n.version || got.body !== n.body) mismatched += 1;
    }
    record('replay', {
      summary: { operations: OPS, notes: NOTES, mismatchedNotes: mismatched, ...stats, unexpected: stats.unexpected.length },
      latencyMs: { p50: percentile(latencies, 50), p95: percentile(latencies, 95), max: percentile(latencies, 100) },
      unexpected: stats.unexpected.slice(0, 20),
    });
  },

  // AC2: a stale update is rejected and changes nothing.
  async stale() {
    const nid = id('note');
    await send(sa, M.create, { id: nid, body: 'v1', opId: id('op') }, 'create', {});
    await send(sa, M.update, { id: nid, body: 'v2', v: 1, opId: id('op') }, 'update', {});
    const staleResult = await send(sa, M.update, { id: nid, body: 'stale', v: 1, opId: id('op') }, 'update', {});
    const after = (await gql(cfg, sa, M.getNote, { id: nid }, 'getNote')).data?.getNote;
    record('stale', { summary: { staleResult: staleResult.status, after: { version: after?.version, body: after?.body } } });
  },

  // AC3: 20 concurrent creations against a limit of 3.
  async limit() {
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => send(sa, M.project, { id: id('project'), name: `p${String(i)}` }, 'project', {})));
    const byStatus = {};
    for (const r of results) byStatus[r.status] = (byStatus[r.status] ?? 0) + 1;
    const listed = (await gql(cfg, sa, M.listProjects, {}, 'listProjects')).data?.listProjects?.items?.length;
    const counter = (await gql(cfg, sa, M.getControl, { id: `counter#projects#${sa.sub}` }, 'getControl')).data?.getControl;
    // A retry of an applied creation is a duplicate, not a second project.
    const first = results.findIndex((r) => r.status === 'APPLIED');
    record('limit', { summary: { byStatus, listed, counter: counter?.count ?? null, firstApplied: first } });
  },

  // AC4: a second concurrent timer start is rejected.
  async timer() {
    const ev = (s, t, q) => ({ id: id('ev'), s, t, w: Date.now(), m: q * 1000, d: 'dev-1', q });
    const s1 = id('session');
    const s2 = id('session');
    const [r1, r2] = await Promise.all([send(sa, M.timer, ev(s1, 'start', 1), 'timer', {}), send(sa, M.timer, ev(s2, 'start', 1), 'timer', {})]);
    const winner = r1.status === 'APPLIED' ? s1 : s2;
    const loser = winner === s1 ? s2 : s1;
    const startAgain = ev(winner, 'resume', 2);
    const dupe1 = await send(sa, M.timer, startAgain, 'timer', {});
    const dupe2 = await send(sa, M.timer, startAgain, 'timer', {});
    const wrongPause = await send(sa, M.timer, ev(loser, 'pause', 3), 'timer', {});
    const stop = await send(sa, M.timer, ev(winner, 'stop', 4), 'timer', {});
    const restart = await send(sa, M.timer, ev(loser, 'start', 5), 'timer', {});
    const cleanup = await send(sa, M.timer, ev(loser, 'stop', 6), 'timer', {});
    record('timer', {
      summary: {
        concurrentStarts: [r1.status, r2.status].sort(),
        resumeTwice: [dupe1.status, dupe2.status],
        pauseOfOtherSession: wrongPause.status,
        stop: stop.status,
        startAfterStop: restart.status,
        cleanup: cleanup.status,
      },
    });
  },

  // AC5: a modified client calling the API directly gets the same decisions.
  async direct() {
    const out = {};
    const pick = (r) => (r.errors ? r.errors.map((e) => e.errorType ?? e.message).join('; ') : 'ACCEPTED');
    out.generatedCreateProject = pick(await gql(cfg, sa, M.genCreateProject, { id: id('project') }, 'direct'));
    const nid = id('note');
    await send(sa, M.create, { id: nid, body: 'mine', opId: id('op') }, 'create', {});
    out.generatedUpdateNote = pick(await gql(cfg, sa, M.genUpdateNote, { id: nid }, 'direct'));
    out.generatedCreateTimerEvent = pick(await gql(cfg, sa, M.genCreateTimer, { id: id('ev') }, 'direct'));
    out.otherUserUpdate = (await send(sb, M.update, { id: nid, body: 'theirs', v: 1, opId: id('op') }, 'update', {})).status;
    const otherRead = await gql(cfg, sb, M.getNote, { id: nid }, 'getNote');
    out.otherUserRead = otherRead.errors ? pick(otherRead) : otherRead.data?.getNote === null ? 'NULL' : 'VISIBLE';
    const after = (await gql(cfg, sa, M.getNote, { id: nid }, 'getNote')).data?.getNote;
    out.noteAfter = { version: after?.version, body: after?.body };
    const badType = await gql(cfg, sa, M.timer, { id: id('ev'), s: 'x', t: 'explode', w: 0, m: 0, d: 'x', q: 0 }, 'direct');
    out.invalidTimerType = pick(badType);
    record('direct', { summary: out });
  },

  // Q8 and Q10: delta pull by owner and updatedAt, paginated.
  async delta() {
    const since = new Date(Date.now() - 1000).toISOString();
    const ids = [];
    for (let i = 0; i < 5; i += 1) {
      const nid = id('note');
      ids.push(nid);
      await send(sa, M.create, { id: nid, body: `d${String(i)}`, opId: id('op') }, 'create', {});
    }
    let next = null;
    let pages = 0;
    let items = [];
    const t0 = performance.now();
    do {
      const r = await gql(cfg, sa, M.delta, { owner: sa.owner, since, next }, 'delta');
      if (r.errors) {
        record('delta', { summary: { errors: r.errors.map((e) => e.message) } });
        return;
      }
      items = items.concat(r.data.notesByOwnerUpdated.items);
      next = r.data.notesByOwnerUpdated.nextToken;
      pages += 1;
    } while (next);
    const ms = performance.now() - t0;
    const allNew = ids.every((x) => items.some((it) => it.id === x));
    const otherUser = await gql(cfg, sb, M.delta, { owner: sa.owner, since, next: null }, 'delta');
    record('delta', {
      summary: {
        pages,
        items: items.length,
        allNewFound: allNew,
        ms: Math.round(ms),
        otherUserWithAOwner: otherUser.errors ? otherUser.errors.map((e) => e.errorType).join(';') : `${String(otherUser.data?.notesByOwnerUpdated?.items?.length)} items`,
      },
    });
  },

  // Q5: throughput and throttling with 50 parallel writers.
  async burst() {
    const stats = {};
    const latencies = [];
    const notes = Array.from({ length: 50 }, () => id('note'));
    const t0 = performance.now();
    const results = await Promise.all(
      notes.map(async (nid) => {
        const out = [];
        let v = 0;
        for (let i = 0; i < 4; i += 1) {
          const r = v === 0 ? await send(sa, M.create, { id: nid, body: 'b', opId: id('op') }, 'create', stats) : await send(sa, M.update, { id: nid, body: `b${String(i)}`, v, opId: id('op') }, 'update', stats);
          latencies.push(r.ms ?? 0);
          out.push(r.status);
          if (r.status === 'APPLIED') v += 1;
        }
        return out;
      }),
    );
    const elapsed = performance.now() - t0;
    const byStatus = {};
    for (const s of results.flat()) byStatus[s] = (byStatus[s] ?? 0) + 1;
    record('burst', {
      summary: { writers: 50, operations: 200, byStatus, retries: stats.retries ?? 0, networkErrors: stats.networkErrors ?? 0, seconds: Math.round(elapsed / 100) / 10 },
      latencyMs: { p50: percentile(latencies, 50), p95: percentile(latencies, 95), max: percentile(latencies, 100) },
    });
  },

  // Q6: refresh, and what a signed-out user's tokens still allow.
  async tokens() {
    const out = {};
    sb = await refresh(cfg, sb);
    out.refreshWorks = Boolean(sb.idToken);
    out.idTokenLifetimeMinutes = Math.round((sb.expiresAt - Date.now()) / 60000);
    const before = await gql(cfg, sb, M.listProjects, {}, 'listProjects');
    out.beforeSignOut = before.errors ? before.errors.map((e) => e.errorType).join(';') : 'OK';
    await globalSignOut(cfg, sb);
    const after = await gql(cfg, sb, M.listProjects, {}, 'listProjects');
    out.idTokenAfterGlobalSignOut = after.errors ? after.errors.map((e) => e.errorType ?? e.message).join(';') : 'STILL ACCEPTED';
    try {
      await refresh(cfg, sb);
      out.refreshAfterGlobalSignOut = 'STILL WORKS';
    } catch (error) {
      out.refreshAfterGlobalSignOut = error.code ?? String(error);
    }
    sb = await signIn(cfg, ub);
    out.signInAgain = Boolean(sb.idToken);
    record('tokens', { summary: out });
  },
};

const chosen = process.argv.slice(2);
for (const name of chosen.length ? chosen : Object.keys(scenarios)) {
  if (!scenarios[name]) throw new Error(`Unknown scenario ${name}`);
  await scenarios[name]();
}
record('requests', { summary: counters });
