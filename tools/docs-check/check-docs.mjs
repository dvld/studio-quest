#!/usr/bin/env node
/**
 * StudioQuest documentation checker and generator.
 *
 * Zero dependencies. Needs Node 22 or later (the project baseline is Node 24).
 *
 *   node tools/docs-check/check-docs.mjs            check only (exit 1 on any problem)
 *   node tools/docs-check/check-docs.mjs --write    regenerate generated sections, then check
 *   node tools/docs-check/check-docs.mjs --summary  also print a summary of what was parsed
 *
 * Checks (see tools/docs-check/README.md):
 *   requirement  every requirement has stories, matches the story index, maps to one feature
 *   story        fields, Given/When/Then criteria, rules cited, personas referenced
 *   rule         rule rows, owners, test categories, enforcement points, rules cited by stories
 *   feature      exactly one owning module per feature, every module owns something
 *   dependency   dependencies exist, MVP stories depend only on MVP stories, no cycles
 *   terminology  bare "phase", required glossary terms
 *   engineering  ENG rule tables, tags, references to product IDs
 *   adr          ADR numbering, index and required sections
 *   architecture architecture index, diagram inventory, state machines, matrix consistency,
 *                rule and enforcement point traceability, risk and decision registers
 *   link         relative Markdown links resolve
 *   generated    generated sections are current
 */
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative, basename, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARGS = new Set(process.argv.slice(2));
const WRITE = ARGS.has('--write');

const P = {
  glossary: 'docs/product/glossary.md',
  features: 'docs/product/features.md',
  rules: 'docs/product/business-rules.md',
  stories: 'docs/product/user-stories.md',
  tiers: 'docs/product/tiers.md',
  mvp: 'docs/product/mvp.md',
  personas: 'docs/product/personas.md',
  trace: 'docs/product/traceability.md',
  constitution: 'docs/development/constitution.md',
  adr: 'docs/adr',
  dev: 'docs/development',
};

const TEST_CATEGORIES = new Set(['unit', 'integration', 'e2e']);
const ENG_TAGS = new Set(['lint', 'ci', 'test', 'review']);
const AUTOMATED = new Set(['lint', 'ci', 'test']);
const PRIORITIES = new Set(['Must', 'Should', 'Could']);
const ENG_FILES = {
  TS: 'typescript-standards.md',
  NG: 'angular-conventions.md',
  ARC: 'architecture-rules.md',
  BE: 'backend-standards.md',
  TST: 'testing-standards.md',
  SEC: 'security-standards.md',
  A11Y: 'accessibility-standards.md',
  DOC: 'documentation-standards.md',
  GIT: 'git-workflow.md',
};
const REQUIRED_TERMS = [
  'heartbeat',
  'recovery trigger',
  'recovery prompt',
  'outbox',
  'conflict record',
  'entitlement',
  'custom template',
  'built-in template',
  'project-level workflow',
  'workflow phase',
  'roadmap phase',
  'observation',
  'ruleset',
  'engineer level',
  'collection',
  'time entry',
  'timer event',
  'enforcement point',
  'offline grace',
  'retention window',
  'discrepancy limit',
  'review flag',
  'level fallback',
  'core library',
  'full library',
  'basic adjustment',
  'composition',
  'idempotency key',
  'roll-up',
  'extension point',
  'reconciliation',
  'gap',
  'receipt timestamp',
  'monotonic clock',
  'enforcement tag',
  'domain library',
  'port',
  'adapter',
];

// ---------------------------------------------------------------- helpers
const problems = new Map(); // category -> string[]
function err(category, message) {
  if (!problems.has(category)) problems.set(category, []);
  problems.get(category).push(message);
}
const count = (category) => (problems.get(category) ?? []).length;
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const exists = (rel) => existsSync(join(ROOT, rel));

function walk(dir, out = []) {
  const abs = join(ROOT, dir);
  if (!existsSync(abs)) return out;
  for (const name of readdirSync(abs)) {
    const rel = join(dir, name);
    const st = statSync(join(ROOT, rel));
    if (st.isDirectory()) walk(rel, out);
    else if (name.endsWith('.md')) out.push(rel);
  }
  return out;
}

/** Split a Markdown table row into trimmed cells. */
function cells(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}
const strip = (s) => s.replace(/`/g, '');
const uniq = (a) => [...new Set(a)];
const csv = (s) =>
  s
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

// ---------------------------------------------------------------- parsing
function parseModules(text) {
  return [...text.matchAll(/^\| `([a-z-]+)` \|/gm)].map((m) => m[1]);
}

function parseFeatures(text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    if (!/^\| FEAT-\d\d \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 6) {
      err('feature', `${P.features}:${i + 1} expected 6 columns, found ${c.length}`);
      return;
    }
    out.push({ id: c[0], name: c[1], owner: strip(c[2]), reqs: csv(c[3]), tiers: c[4], mvp: c[5] });
  });
  return out;
}

function parseBusinessRules(text) {
  const out = new Map();
  text.split('\n').forEach((line, i) => {
    if (!/^\| BR-[A-Z]+-\d{3} \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 5) {
      err('rule', `${P.rules}:${i + 1} expected 5 columns, found ${c.length}`);
      return;
    }
    const [id, rule, owner, test, enforcement] = c;
    if (out.has(id)) err('rule', `duplicate rule ${id}`);
    out.set(id, { id, rule, owner: strip(owner), test, enforcement });
  });
  return out;
}

function parseEnforcementPoints(text) {
  return new Set([...text.matchAll(/^\| (EP-[A-Z]+) \|/gm)].map((m) => m[1]));
}

function parseStories(text) {
  const stories = new Map();
  let cur = null;
  let section = null;
  for (const raw of text.split('\n')) {
    const h = raw.match(/^### (US-[A-Z]+-\d{3}) (.+)$/);
    if (h) {
      cur = { id: h[1], title: h[2], criteria: [] };
      if (stories.has(cur.id)) err('story', `duplicate story ${cur.id}`);
      stories.set(cur.id, cur);
      section = null;
      continue;
    }
    if (!cur) continue;
    if (raw.startsWith('## ')) {
      cur = null;
      continue;
    }
    const f = raw.match(
      /^- \*\*(Persona|Requirement|Priority|MVP|Rules|Owner|Depends on|Test|Story|Criteria):\*\*\s*(.*)$/,
    );
    if (f) {
      section = f[1];
      if (section !== 'Criteria') cur[section] = f[2];
      continue;
    }
    const c = raw.match(/^\s+\d+\.\s+(.*)$/);
    if (c && section === 'Criteria') cur.criteria.push(c[1]);
  }
  return stories;
}

function parseReqIndex(text) {
  const out = new Map();
  for (const m of text.matchAll(
    /^\| (REQ-[A-Z]+) \| (US-[A-Z]+-\d{3}) to (US-[A-Z]+-\d{3}) \|/gm,
  )) {
    out.set(m[1], { first: m[2], last: m[3] });
  }
  return out;
}

function parseEngRules(files) {
  const out = new Map();
  for (const rel of files) {
    read(rel)
      .split('\n')
      .forEach((line, i) => {
        if (!/^\| ENG-[A-Z0-9]+-\d{3} \|/.test(line)) return;
        const c = cells(line);
        if (c.length !== 4) {
          err('engineering', `${rel}:${i + 1} expected 4 columns, found ${c.length}`);
          return;
        }
        const [id, rule, tag, tool] = c;
        if (out.has(id)) err('engineering', `duplicate ${id}`);
        out.set(id, { id, rule, tags: csv(tag), tool, file: basename(rel) });
      });
  }
  return out;
}

// ---------------------------------------------------------------- load
const featuresText = read(P.features);
const MODULES = parseModules(featuresText);
const FEATURES = parseFeatures(featuresText);
const RULES = parseBusinessRules(read(P.rules));
const EPS = parseEnforcementPoints(read(P.tiers));
const STORIES = parseStories(read(P.stories));
const REQ_INDEX = parseReqIndex(read(P.stories));
const REQS = [...REQ_INDEX.keys()];
const devFiles = Object.values(ENG_FILES)
  .map((n) => join(P.dev, n))
  .sort();
const ENG = parseEngRules(devFiles);
const isMvp = (id) => STORIES.get(id).MVP.startsWith('Yes');

// ---------------------------------------------------------------- checks: features, requirements
function checkFeatures() {
  if (MODULES.length === 0) err('feature', `no modules found in ${P.features}`);
  if (FEATURES.length === 0) err('feature', `no features found in ${P.features}`);
  const seen = new Set();
  for (const f of FEATURES) {
    if (seen.has(f.id)) err('feature', `duplicate ${f.id}`);
    seen.add(f.id);
    if (!MODULES.includes(f.owner)) err('feature', `${f.id} owner '${f.owner}' is not a module`);
    if (f.reqs.length === 0) err('feature', `${f.id} lists no requirement`);
  }
  for (const m of MODULES) {
    if (!FEATURES.some((f) => f.owner === m) && m !== 'shared-kernel')
      err('feature', `module ${m} owns no feature`);
  }
  // prose "Ownership check" at the end of features.md must match the catalog
  const prose = featuresText.split('## Ownership check')[1];
  if (!prose) err('feature', `${P.features} has no "Ownership check" section`);
  else {
    const fromProse = new Map();
    for (const m of prose.matchAll(/`([a-z-]+)` \(([^)]*)\)/g)) {
      for (const id of m[2].match(/FEAT-\d\d/g) ?? []) fromProse.set(id, m[1]);
    }
    for (const f of FEATURES) {
      if (fromProse.get(f.id) !== f.owner)
        err(
          'feature',
          `Ownership check prose disagrees for ${f.id}: '${fromProse.get(f.id)}' vs '${f.owner}'`,
        );
    }
  }
}

function checkRequirements() {
  const stories = [...STORIES.values()];
  const owners = new Map();
  for (const f of FEATURES)
    for (const r of f.reqs) {
      if (owners.has(r))
        err('requirement', `${r} is mapped to more than one feature (${owners.get(r)}, ${f.id})`);
      owners.set(r, f.id);
    }
  for (const r of REQS) {
    const ids = stories.filter((s) => s.Requirement === r).map((s) => s.id);
    if (ids.length === 0) err('requirement', `${r} has no stories`);
    if (!owners.has(r)) err('requirement', `${r} is not mapped to a feature in ${P.features}`);
    const idx = REQ_INDEX.get(r);
    if (ids.length > 0 && (idx.first !== ids[0] || idx.last !== ids[ids.length - 1])) {
      err(
        'requirement',
        `story index row for ${r} says ${idx.first} to ${idx.last}, stories are ${ids[0]} to ${ids[ids.length - 1]}`,
      );
    }
  }
  for (const r of owners.keys())
    if (!REQ_INDEX.has(r))
      err('requirement', `${r} is in ${P.features} but not in the story index`);
}

// ---------------------------------------------------------------- checks: rules and stories
function checkRules() {
  for (const r of RULES.values()) {
    if (!MODULES.includes(r.owner)) err('rule', `${r.id} owner '${r.owner}' is not a module`);
    const tests = csv(r.test);
    if (tests.length === 0) err('rule', `${r.id} has no test category`);
    for (const t of tests)
      if (!TEST_CATEGORIES.has(t)) err('rule', `${r.id} bad test category '${t}'`);
    for (const ep of csv(r.enforcement)) {
      if (ep !== 'n/a' && !EPS.has(ep))
        err('rule', `${r.id} names unknown enforcement point ${ep}`);
    }
  }
  const cited = new Set([...STORIES.values()].flatMap((s) => csv(s.Rules ?? '')));
  for (const id of RULES.keys()) if (!cited.has(id)) err('rule', `${id} is not cited by any story`);
}

function checkStories() {
  const personasText = read(P.personas);
  for (const s of STORIES.values()) {
    for (const field of [
      'Persona',
      'Requirement',
      'Priority',
      'MVP',
      'Rules',
      'Owner',
      'Depends on',
      'Test',
      'Story',
    ]) {
      if (!(field in s)) err('story', `${s.id} missing ${field}`);
    }
    if (!s.Requirement) continue;
    if (!REQ_INDEX.has(s.Requirement)) err('story', `${s.id} unknown requirement ${s.Requirement}`);
    if (s.Requirement !== `REQ-${s.id.split('-')[1]}`)
      err('story', `${s.id} requirement ${s.Requirement} does not match its ID prefix`);
    if (!PRIORITIES.has(s.Priority)) err('story', `${s.id} bad priority '${s.Priority}'`);
    if (!/^(Yes \(steps? [\d, ]+\)|No)$/.test(s.MVP))
      err('story', `${s.id} bad MVP field '${s.MVP}'`);
    if (!MODULES.includes(s.Owner)) err('story', `${s.id} owner '${s.Owner}' is not a module`);
    if (!s.Story?.startsWith('As ')) err('story', `${s.id} story text does not start with "As"`);
    for (const t of csv(s.Test ?? ''))
      if (!TEST_CATEGORIES.has(t)) err('story', `${s.id} bad test category '${t}'`);
    const rules = csv(s.Rules ?? '');
    if (rules.length === 0) err('story', `${s.id} cites no business rule`);
    for (const r of rules) if (!RULES.has(r)) err('story', `${s.id} cites unknown ${r}`);
    if (s.criteria.length === 0) err('story', `${s.id} has no acceptance criteria`);
    s.criteria.forEach((c, i) => {
      if (!/^Given\b/i.test(c) || !/\bWhen\b/i.test(c) || !/\bThen\b/i.test(c)) {
        err('story', `${s.id} criterion ${i + 1} is not Given / When / Then`);
      }
    });
  }
  for (const ref of uniq(personasText.match(/US-[A-Z]+-\d{3}/g) ?? [])) {
    if (!STORIES.has(ref)) err('story', `${P.personas} references unknown story ${ref}`);
  }
  const personas = new Set([...STORIES.values()].filter((s) => isMvp(s.id)).map((s) => s.Persona));
  for (const p of ['Beginner', 'Intermediate / home-studio', 'Pro', 'Full studio']) {
    if (!personas.has(p)) err('story', `persona '${p}' has no MVP story`);
  }
}

function checkDependencies() {
  for (const s of STORIES.values()) {
    s.deps = /^none$/i.test((s['Depends on'] ?? '').trim()) ? [] : csv(s['Depends on'] ?? '');
    for (const d of s.deps) {
      if (!STORIES.has(d)) err('dependency', `${s.id} depends on unknown ${d}`);
      else if (isMvp(s.id) && !isMvp(d))
        err('dependency', `MVP story ${s.id} depends on non-MVP story ${d}`);
    }
  }
  const state = new Map();
  const visit = (id, path) => {
    state.set(id, 1);
    for (const d of STORIES.get(id).deps) {
      if (!STORIES.has(d)) continue;
      if (state.get(d) === 1) {
        err('dependency', `cycle: ${[...path, id, d].join(' -> ')}`);
        continue;
      }
      if (!state.has(d)) visit(d, [...path, id]);
    }
    state.set(id, 2);
  };
  for (const id of STORIES.keys()) if (!state.has(id)) visit(id, []);
}

// ---------------------------------------------------------------- checks: terminology, engineering, adr, links
const allMd = [...walk('docs'), ...walk('.kiro')].sort();

function checkTerminology() {
  const glossary = read(P.glossary).toLowerCase();
  for (const t of REQUIRED_TERMS)
    if (!glossary.includes(t)) err('terminology', `glossary is missing '${t}'`);
  for (const rel of allMd) {
    read(rel)
      .split('\n')
      .forEach((line, i) => {
        // Kebab-case identifiers such as `phase-04-scaffold` are paths and branch names, not prose.
        const cleaned = line
          .replace(/(workflow|roadmap) phases?/gi, '')
          .replace(/Phase \d\d/g, '')
          .replace(/\bphase-\d\d[\w-]*/gi, '');
        if (/\bphases?\b/i.test(cleaned) && !/bare/i.test(line) && !line.includes('"phase"'))
          err('terminology', `${rel}:${i + 1} bare "phase": ${line.trim().slice(0, 90)}`);
      });
  }
}

function checkEngineering() {
  for (const r of ENG.values()) {
    const area = r.id.split('-')[1];
    if (!ENG_FILES[area]) err('engineering', `${r.id} has unknown area ${area}`);
    else if (r.file !== ENG_FILES[area])
      err('engineering', `${r.id} is in ${r.file}, expected ${ENG_FILES[area]}`);
    if (r.tags.length === 0) err('engineering', `${r.id} has no tag`);
    for (const t of r.tags) if (!ENG_TAGS.has(t)) err('engineering', `${r.id} bad tag '${t}'`);
    if (!r.tool) err('engineering', `${r.id} has no tool or verification`);
  }
  // IDs that are only proposed (not approved yet) may be mentioned in docs/architecture when declared with
  // <!-- PROPOSED-IDS: BR-X-001, US-X-001 --> in proposed-rule-changes.md.
  const proposedIds = new Set();
  if (exists('docs/architecture/proposed-rule-changes.md')) {
    for (const m of read('docs/architecture/proposed-rule-changes.md').matchAll(
      /<!-- PROPOSED-IDS: ([^>]+?) -->/g,
    ))
      csv(m[1]).forEach((x) => proposedIds.add(x));
  }
  for (const id of proposedIds) {
    if (RULES.has(id) || STORIES.has(id))
      err('engineering', `${id} is declared as proposed but already exists as an approved ID`);
  }
  const productIds = {
    BR: new Set([...RULES.keys(), ...proposedIds]),
    US: new Set([...STORIES.keys(), ...proposedIds]),
    EP: EPS,
  };
  for (const rel of allMd) {
    const text = read(rel);
    for (const id of uniq(text.match(/\bENG-[A-Z0-9]+-\d{3}\b/g) ?? [])) {
      if (!ENG.has(id)) err('engineering', `${rel} references unknown ${id}`);
    }
    if (!/^(docs\/development|docs\/adr|docs\/architecture|\.kiro)/.test(rel)) continue;
    for (const id of uniq(text.match(/\bBR-[A-Z]+-\d{3}\b/g) ?? []))
      if (!productIds.BR.has(id)) err('engineering', `${rel} references unknown ${id}`);
    for (const id of uniq(text.match(/\bUS-[A-Z]+-\d{3}\b/g) ?? []))
      if (!productIds.US.has(id)) err('engineering', `${rel} references unknown ${id}`);
    for (const id of uniq(text.match(/\bEP-[A-Z]+\b/g) ?? []))
      if (!productIds.EP.has(id)) err('engineering', `${rel} references unknown ${id}`);
  }
}

// docs/development/enforcement-status.md lists every rule with an automated tag exactly once, with
// its current tags, a defined status and a description, and a counts line that matches the table.
const ENFORCEMENT_STATUSES = ['Active', 'Validation', 'Harness', 'Convention', 'Later'];

function checkEnforcementStatus() {
  const rel = 'docs/development/enforcement-status.md';
  if (!exists(rel)) return;
  const text = read(rel);
  const listed = new Map();
  text.split('\n').forEach((line, i) => {
    if (!/^\| ENG-[A-Z0-9]+-\d{3} \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 4) {
      err('engineering', `${rel}:${i + 1} expected 4 columns, found ${c.length}`);
      return;
    }
    const [id, tag, status, how] = c;
    if (listed.has(id)) err('engineering', `${rel} lists ${id} twice`);
    listed.set(id, status);
    const rule = ENG.get(id);
    if (!rule) return;
    if (!rule.tags.some((t) => AUTOMATED.has(t)))
      err('engineering', `${rel} lists ${id}, which has no automated tag`);
    if (csv(tag).join(',') !== rule.tags.join(','))
      err(
        'engineering',
        `${rel}: ${id} tag '${tag}' differs from the rule ('${rule.tags.join(', ')}')`,
      );
    if (!ENFORCEMENT_STATUSES.includes(status))
      err('engineering', `${rel}: ${id} has unknown status '${status}'`);
    if (!how) err('engineering', `${rel}: ${id} does not say how it is enforced`);
  });
  for (const r of ENG.values()) {
    if (r.tags.some((t) => AUTOMATED.has(t)) && !listed.has(r.id))
      err('engineering', `${rel} does not list ${r.id}`);
  }
  const counts = ENFORCEMENT_STATUSES.map(
    (s) => `${s} ${[...listed.values()].filter((v) => v === s).length}`,
  ).join(', ');
  const expected = `Counts: ${counts}. Total ${listed.size}.`;
  if (!text.includes(expected))
    err('engineering', `${rel}: the counts line must read "${expected}"`);
}

function checkAdrs() {
  const dir = join(ROOT, P.adr);
  const files = readdirSync(dir)
    .filter((n) => /^\d{4}-.*\.md$/.test(n))
    .sort();
  const index = read(join(P.adr, 'README.md'));
  files.forEach((n, i) => {
    if (Number(n.slice(0, 4)) !== i + 1) err('adr', `ADR numbering gap or duplicate at ${n}`);
    if (!index.includes(n)) err('adr', `${n} is missing from the ADR index`);
    const text = read(join(P.adr, n));
    for (const sec of [
      '- Status:',
      '- Date:',
      '- Deciders:',
      '## Context',
      '## Decision',
      '## Consequences',
      '## Alternatives considered',
      '## Related',
      '## Review trigger',
    ]) {
      if (!text.includes(sec)) err('adr', `${n} is missing '${sec}'`);
    }
  });
}

function checkLinks() {
  for (const rel of allMd) {
    for (const m of read(rel).matchAll(/\]\(([^)#\s]+)(#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(m[1])) continue;
      const target = normalize(join(dirname(rel), m[1]));
      if (!exists(target)) err('link', `${rel} has a broken link to ${m[1]}`);
    }
  }
}

// ---------------------------------------------------------------- checks: architecture documents
const ADR_STATUS = /^(Proposed|Accepted|Rejected|Deprecated|Superseded by ADR-\d{4})\b/;
const RISK_STATUS = new Set([
  'Open',
  'Unverified',
  'Mitigated',
  'Accepted',
  'Accepted until launch',
  'Deferred',
  'Closed',
]);
const DECISION_STATUS = /^(Decided|Provisional|Deferred)\b/;

function libraryMatrix(text) {
  const out = new Map();
  let inTable = false;
  for (const line of text.split('\n')) {
    if (/^\| Library \| May import \|/.test(line)) {
      inTable = true;
      continue;
    }
    if (!inTable) continue;
    if (!line.startsWith('|')) {
      if (out.size) break;
      continue;
    }
    if (/^\|[-| ]+\|$/.test(line)) continue;
    const c = cells(line);
    const name = strip(c[0]);
    out.set(
      name,
      uniq(c[1].match(/`[a-z-]+`/g)?.map(strip) ?? [])
        .sort()
        .join(','),
    );
  }
  return out;
}

function checkArchitecture() {
  const archFiles = walk('docs/architecture').sort();
  if (archFiles.length === 0) return;
  const readme = read('docs/architecture/README.md');

  // every architecture document is linked from the README
  for (const f of archFiles) {
    const rel = relative('docs/architecture', f);
    if (rel === 'README.md') continue;
    if (!readme.includes(`(${rel})`))
      err('architecture', `${rel} is not linked from docs/architecture/README.md`);
  }

  // diagram inventory <-> diagrams
  const inventory = new Map();
  const invSection = readme.split('## Diagram inventory')[1]?.split(/\n## /)[0] ?? '';
  for (const line of invSection.split('\n')) {
    if (!line.startsWith('| ') || /^\| (Caption|-)/.test(line)) continue;
    const c = cells(line);
    if (c.length === 2) inventory.set(c[0], c[1]);
  }
  if (inventory.size === 0)
    err('architecture', 'the diagram inventory in docs/architecture/README.md is empty');
  for (const [caption, file] of inventory) {
    const rel = join('docs/architecture', file);
    if (!exists(rel)) {
      err('architecture', `inventory lists ${file}, which does not exist`);
      continue;
    }
    const text = read(rel);
    if (!text.includes(`*Diagram: ${caption}*`))
      err('architecture', `${file} has no '*Diagram: ${caption}*' caption`);
    if (!text.includes('```mermaid')) err('architecture', `${file} has no Mermaid block`);
  }
  const captions = new Set();
  for (const f of archFiles) {
    for (const m of read(f).matchAll(/^\*Diagram: (.+)\*$/gm)) {
      captions.add(m[1]);
      if (!inventory.has(m[1]))
        err('architecture', `${f} has diagram '${m[1]}' that is not in the inventory`);
    }
  }
  for (const c of inventory.keys())
    if (!captions.has(c))
      err('architecture', `inventory diagram '${c}' was not found in any document`);

  // state machines: STATES and TRANSITIONS markers
  for (const f of archFiles) {
    const text = read(f);
    for (const m of text.matchAll(/<!-- STATES:([\w-]+): ([^>]+?) -->/g)) {
      const name = m[1];
      const states = csv(m[2]);
      const start = text.indexOf(`<!-- TRANSITIONS:${name} -->`);
      if (start < 0) {
        err('architecture', `${f}: no TRANSITIONS table for ${name}`);
        continue;
      }
      const used = new Set();
      const seen = new Set();
      for (const line of text.slice(start).split('\n').slice(1)) {
        if (!line.startsWith('|')) {
          if (seen.size) break;
          continue;
        }
        if (/^\|[-| ]+\|$/.test(line) || /^\| From \|/.test(line)) continue;
        const c = cells(line);
        if (c.length !== 3) {
          err('architecture', `${f}: ${name} transition row has ${c.length} columns`);
          continue;
        }
        const key = `${c[0]}|${c[1]}`;
        if (seen.has(key))
          err(
            'architecture',
            `${f}: ${name} has a duplicate transition for '${c[0]}' on '${c[1]}'`,
          );
        seen.add(key);
        for (const s of [c[0], c[2]]) {
          if (!states.includes(s)) err('architecture', `${f}: ${name} uses undefined state '${s}'`);
          used.add(s);
        }
      }
      for (const s of states)
        if (!used.has(s)) err('architecture', `${f}: state '${s}' of ${name} has no transition`);
    }
  }

  // dependency matrix consistency: architecture-rules, domain-modules, ADR-0016
  const sources = {
    'architecture-rules.md': read('docs/development/architecture-rules.md'),
    'domain-modules.md': read('docs/architecture/domain-modules.md'),
    'ADR-0016': read('docs/adr/0016-library-dependency-matrix.md'),
  };
  const matrices = Object.entries(sources).map(([k, t]) => [k, libraryMatrix(t)]);
  const [baseName, base] = matrices[0];
  if (base.size === 0) err('architecture', `${baseName} has no dependency matrix`);
  for (const [name, mx] of matrices.slice(1)) {
    for (const lib of new Set([...base.keys(), ...mx.keys()])) {
      if (base.get(lib) !== mx.get(lib))
        err(
          'architecture',
          `dependency matrix for '${lib}' differs between ${baseName} and ${name}`,
        );
    }
  }
  for (const lib of base.keys())
    if (lib !== 'shared-kernel' && !MODULES.includes(lib))
      err('architecture', `matrix lists '${lib}', which is not a module`);

  // rule and enforcement point coverage in the design documents
  const offline = read('docs/architecture/offline-and-sync.md');
  const timer = read('docs/architecture/timer-reliability.md');
  const backend = read('docs/architecture/backend-and-aws.md');
  for (const id of RULES.keys()) {
    if (/^BR-(SYN|CNF)-/.test(id) && !offline.includes(id))
      err('architecture', `${id} is not traced in offline-and-sync.md`);
    if (/^BR-(TMR|REC)-/.test(id) && !timer.includes(id))
      err('architecture', `${id} is not traced in timer-reliability.md`);
  }
  for (const ep of EPS)
    if (!backend.includes(ep)) err('architecture', `${ep} is not realized in backend-and-aws.md`);

  // risk register
  const riskText = read('docs/architecture/risk-register.md');
  const risks = new Set();
  riskText.split('\n').forEach((line, i) => {
    if (!/^\| R-\d+ \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 8) {
      err('architecture', `risk-register.md:${i + 1} expected 8 columns, found ${c.length}`);
      return;
    }
    if (risks.has(c[0])) err('architecture', `duplicate risk ${c[0]}`);
    risks.add(c[0]);
    if (!RISK_STATUS.has(c[7])) err('architecture', `${c[0]} has invalid status '${c[7]}'`);
    if (!c[6]) err('architecture', `${c[0]} has no owner roadmap phase`);
    if (!c[5]) err('architecture', `${c[0]} has no mitigation`);
  });
  // R-02 and R-03 need a deployed environment, so they stay Unverified until that test is run.
  // R-02 was run at gate G2: it may leave Unverified only when the row links to the deployed
  // evidence in environments.md and that section exists. R-03 was run in Spike 2 (below).
  // R-01, R-04 and R-05 are tested by the compatibility validation, so they may leave Unverified
  // only when the evidence document and the recorded results exist and the row links to them.
  const evidenceFiles = [
    'docs/architecture/compatibility-validation.md',
    'docs/architecture/evidence/phase-04-compatibility-results.json',
  ];
  for (const id of ['R-01', 'R-02', 'R-03', 'R-04', 'R-05']) {
    const row = riskText.split('\n').find((l) => l.startsWith(`| ${id} |`));
    if (!row) {
      err('architecture', `${id} must be present in the risk register`);
      continue;
    }
    const unverified = row.trim().endsWith('| Unverified |');
    if (unverified) continue;
    if (id === 'R-02') {
      const envText = exists('docs/development/environments.md')
        ? read('docs/development/environments.md')
        : '';
      if (!row.includes('development/environments.md') || !envText.includes('Verified at gate G2'))
        err(
          'architecture',
          'R-02 is marked tested but does not link to the gate G2 evidence in environments.md',
        );
      continue;
    }
    if (id === 'R-03') {
      // R-03 was run in the Spike 2 sandbox: it may leave Unverified only when the row links to
      // the Spike 2 findings and they record the deployed Node 24 function.
      const findings = 'docs/architecture/spikes/spike-2-findings.md';
      const findingsText = exists(findings) ? read(findings) : '';
      if (
        !row.includes('spike-2-findings.md') ||
        !findingsText.includes('A trivial Node 24 function deploys and runs | Met')
      )
        err(
          'architecture',
          'R-03 is marked tested but does not link to the Spike 2 evidence of a deployed Node 24 function',
        );
      continue;
    }
    for (const file of evidenceFiles) {
      if (!exists(file)) err('architecture', `${id} is marked tested but ${file} does not exist`);
    }
    if (!row.includes('compatibility-validation.md'))
      err(
        'architecture',
        `${id} is marked tested but does not link to compatibility-validation.md`,
      );
  }
  for (const f of [...archFiles, ...walk('docs/adr')]) {
    for (const id of uniq(read(f).match(/\bR-\d+\b/g) ?? [])) {
      if (!risks.has(id) && f !== 'docs/architecture/risk-register.md')
        err('architecture', `${f} references unknown risk ${id}`);
    }
  }

  // decision register
  const decText = read('docs/architecture/decision-register.md');
  const decisions = new Set();
  decText.split('\n').forEach((line, i) => {
    if (!/^\| D\d+ \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 7) {
      err('architecture', `decision-register.md:${i + 1} expected 7 columns, found ${c.length}`);
      return;
    }
    decisions.add(c[0]);
    if (!DECISION_STATUS.test(c[2])) err('architecture', `${c[0]} has invalid status '${c[2]}'`);
    const link = c[5].match(/\(\.\.\/adr\/([^)]+\.md)\)/);
    if (!link || !exists(join(P.adr, link[1]))) {
      err('architecture', `${c[0]} does not link to an existing ADR`);
      return;
    }
    const status = read(join(P.adr, link[1])).match(/^- Status: (.*)$/m)?.[1] ?? '';
    if (!/^Accepted/.test(status))
      err('architecture', `${c[0]} is ${c[2]} but its ADR status is '${status}'`);
  });
  for (let n = 1; n <= 15; n++)
    if (!decisions.has(`D${n}`))
      err('architecture', `decision D${n} is missing from the decision register`);

  // ADR status values
  for (const n of readdirSync(join(ROOT, P.adr)).filter((x) => /^\d{4}-/.test(x))) {
    const status = read(join(P.adr, n)).match(/^- Status: (.*)$/m)?.[1] ?? '';
    if (!ADR_STATUS.test(status)) err('architecture', `${n} has invalid status '${status}'`);
  }

  // rule changes: every PC has a section and a valid status row; proposed IDs are not yet approved IDs
  const pc = read('docs/architecture/proposed-rule-changes.md');
  for (const id of uniq(pc.match(/PC-\d{2}/g) ?? [])) {
    if (!new RegExp(`^## ${id}:`, 'm').test(pc))
      err('architecture', `${id} has no section in proposed-rule-changes.md`);
  }
  pc.split('\n').forEach((line, i) => {
    if (!/^\| PC-\d{2} \|/.test(line)) return;
    const c = cells(line);
    if (c.length !== 4) {
      err(
        'architecture',
        `proposed-rule-changes.md:${i + 1} expected 4 columns, found ${c.length}`,
      );
      return;
    }
    if (!/^(Approved|Proposed|Rejected)\b/.test(c[3]))
      err('architecture', `${c[0]} has invalid status '${c[3]}'`);
  });

  // forbidden content: a main branch, other AWS regions
  for (const f of archFiles) {
    read(f)
      .split('\n')
      .forEach((line, i) => {
        if (/`main`/.test(line) && !/\bno\b[^.]*`main`|not[^.]*`main`/i.test(line))
          err('architecture', `${f}:${i + 1} mentions a main branch`);
        for (const m of line.matchAll(/\b(us|eu|ap|sa|ca|me|af)-[a-z]+-\d\b/g)) {
          if (m[0] !== 'us-east-2') err('architecture', `${f}:${i + 1} mentions region ${m[0]}`);
        }
      });
  }
}

// ---------------------------------------------------------------- generators
function replaceGenerated(text, name, body) {
  const re = new RegExp(
    `(<!-- BEGIN GENERATED:${name} -->)[\\s\\S]*?(<!-- END GENERATED:${name} -->)`,
  );
  if (!re.test(text)) return { text, missing: true };
  return { text: text.replace(re, (_, a, b) => `${a}\n${body}\n${b}`), missing: false };
}

function ruleCounts() {
  const rules = [...ENG.values()];
  const has = (r, t) => r.tags.includes(t);
  const auto = (r) => r.tags.some((t) => AUTOMATED.has(t));
  const total = rules.length;
  const review = rules.filter((r) => has(r, 'review')).length;
  const reviewOnly = rules.filter((r) => r.tags.every((t) => t === 'review')).length;
  const anyAuto = rules.filter(auto).length;
  const autoOnly = rules.filter((r) => auto(r) && !has(r, 'review')).length;
  const both = rules.filter((r) => auto(r) && has(r, 'review')).length;
  const per = (t) => rules.filter((r) => has(r, t)).length;
  return {
    total,
    review,
    reviewOnly,
    anyAuto,
    autoOnly,
    both,
    per,
    checkSum: reviewOnly + autoOnly + both === total,
  };
}

function countsBlock() {
  const c = ruleCounts();
  return [
    'Categories overlap, because a rule can carry several tags. The three exclusive groups add up to the total.',
    '',
    '| Measure | Rules |',
    '|---|---|',
    `| Engineering rules in total | ${c.total} |`,
    '| **Exclusive groups** | |',
    `| Enforced by review only (tag \`review\` and nothing else) | ${c.reviewOnly} |`,
    `| Automated only (at least one of \`lint\`, \`ci\`, \`test\`, no \`review\`) | ${c.autoOnly} |`,
    `| Automated and also reviewed (overlap) | ${c.both} |`,
    '| **Overlapping views** | |',
    `| Carrying a \`review\` tag, alone or with others (review only + overlap) | ${c.review} |`,
    `| Carrying at least one automated tag, alone or with \`review\` (automated only + overlap) | ${c.anyAuto} |`,
    '| **Per tag (a rule counts once for each tag it carries)** | |',
    `| \`lint\` | ${c.per('lint')} |`,
    `| \`ci\` | ${c.per('ci')} |`,
    `| \`test\` | ${c.per('test')} |`,
    `| \`review\` | ${c.per('review')} |`,
    '',
    'Automated enforcement is a commitment to build a check. Until the check exists, every rule is enforced in review.',
  ].join('\n');
}

function backlogBlock() {
  const rows = [...ENG.values()].filter((r) => r.tags.some((t) => AUTOMATED.has(t)));
  return [
    `Rules listed: ${rows.length} (every rule carrying at least one of \`lint\`, \`ci\` or \`test\`).`,
    '',
    '| Rule | Tags | Tool / verification |',
    '|---|---|---|',
    ...rows.map((r) => `| ${r.id} | ${r.tags.join(', ')} | ${r.tool} |`),
  ].join('\n');
}

function stepTable() {
  const names = {
    1: 'Create an engineer profile',
    2: 'Create a client, project and song, or a standalone project',
    3: 'Select or compose a production workflow',
    4: 'Receive recommended time estimates',
    5: 'Access engineering guidance',
    6: 'Complete tasks using checklists and completion criteria',
    7: 'Track actual time',
    8: 'Pause, resume and recover interrupted sessions',
    9: 'Flag tasks for later review',
    10: 'Work offline with synchronization',
    11: 'Review productivity results',
  };
  const steps = new Map();
  for (const s of STORIES.values()) {
    const m = s.MVP.match(/^Yes \(steps? ([\d, ]+)\)$/);
    if (!m) continue;
    for (const n of m[1].match(/\d+/g)) {
      if (!steps.has(+n)) steps.set(+n, []);
      steps.get(+n).push(s.id);
    }
  }
  const rows = ['| Step | Description | Stories | IDs |', '|---|---|---|---|'];
  for (let n = 1; n <= 11; n++) {
    const ids = steps.get(n) ?? [];
    if (ids.length === 0) err('story', `MVP step ${n} has no story`);
    rows.push(`| ${n} | ${names[n]} | ${ids.length} | ${ids.join(', ')} |`);
  }
  const mvp = [...STORIES.keys()].filter(isMvp).length;
  rows.push('', `Total MVP stories: ${mvp}. Stories outside the MVP: ${STORIES.size - mvp}.`);
  return rows.join('\n');
}

function dependencyTable() {
  const rows = ['| Story | Depends on |', '|---|---|'];
  for (const s of STORIES.values())
    if (isMvp(s.id)) rows.push(`| ${s.id} | ${s.deps.length ? s.deps.join(', ') : 'none'} |`);
  return rows.join('\n');
}

function traceabilityDoc() {
  const status = (cat) => (count(cat) === 0 ? 'Pass' : 'Fail');
  const stories = [...STORIES.values()];
  const reqFeature = new Map();
  for (const f of FEATURES) for (const r of f.reqs) reqFeature.set(r, f.id);
  const ruleCited = new Map();
  for (const s of stories)
    for (const r of csv(s.Rules ?? '')) {
      if (!ruleCited.has(r)) ruleCited.set(r, []);
      ruleCited.get(r).push(s.id);
    }
  const out = [];
  out.push(
    '# StudioQuest Traceability Matrix',
    '',
    'Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md).',
    '',
    'This file is generated. Do not edit it by hand. Regenerate it with `node tools/docs-check/check-docs.mjs --write`.',
    '',
    'This matrix links every requirement to its stories, every story to its business rules and owning module, and every business rule back to the stories that exercise it. It is the acceptance check for roadmap phase 01.',
    '',
    'Related documents: [user-stories.md](user-stories.md), [business-rules.md](business-rules.md), [features.md](features.md), [mvp.md](mvp.md), [tiers.md](tiers.md).',
    '',
    '## Completeness checks',
    '',
    'Results of the last run of the documentation checker. See `tools/docs-check/README.md`.',
    '',
    '| Check | Result |',
    '|---|---|',
    `| Every requirement has at least one story, matches the story index and maps to one feature | ${status('requirement')} |`,
    `| Every story has the required fields, cites at least one business rule and has Given / When / Then criteria | ${status('story')} |`,
    `| Every business rule has a stable ID, an owner, a test category and valid enforcement points, and is cited by a story | ${status('rule')} |`,
    `| Every feature has exactly one owning module, and every module owns a feature | ${status('feature')} |`,
    `| Every MVP story depends only on MVP stories, and the dependency graph is acyclic | ${status('dependency')} |`,
    '',
    '## Requirement summary',
    '',
    '| Requirement | Feature | Owning module(s) of stories | Stories | MVP stories |',
    '|---|---|---|---|---|',
  );
  for (const r of REQS) {
    const ids = stories.filter((s) => s.Requirement === r);
    const owners = uniq(ids.map((s) => s.Owner)).sort();
    out.push(
      `| ${r} | ${reqFeature.get(r) ?? 'none'} | ${owners.map((o) => `\`${o}\``).join(', ')} | ${ids.length} | ${ids.filter((s) => isMvp(s.id)).length} |`,
    );
  }
  out.push(
    '',
    '## Feature ownership',
    '',
    '| Feature | Owning module | Requirements | Stories | MVP stories |',
    '|---|---|---|---|---|',
  );
  for (const f of FEATURES) {
    const ids = stories.filter((s) => f.reqs.includes(s.Requirement));
    out.push(
      `| ${f.id} ${f.name} | \`${f.owner}\` | ${f.reqs.join(', ')} | ${ids.length} | ${ids.filter((s) => isMvp(s.id)).length} |`,
    );
  }
  out.push(
    '',
    '## Story matrix',
    '',
    'Columns: requirement, story, priority, MVP, business rules, owning module, test categories.',
    '',
    '| Requirement | Story | Priority | MVP | Business rules | Owner | Test |',
    '|---|---|---|---|---|---|---|',
  );
  for (const r of REQS)
    for (const s of stories.filter((x) => x.Requirement === r)) {
      out.push(
        `| ${r} | ${s.id} ${s.title} | ${s.Priority} | ${s.MVP} | ${csv(s.Rules).join(', ')} | \`${s.Owner}\` | ${s.Test} |`,
      );
    }
  out.push(
    '',
    '## Business rule coverage',
    '',
    '| Rule | Owner | Test | Enforcement | Stories |',
    '|---|---|---|---|---|',
  );
  for (const r of RULES.values())
    out.push(
      `| ${r.id} | \`${r.owner}\` | ${r.test} | ${r.enforcement || 'n/a'} | ${(ruleCited.get(r.id) ?? []).join(', ')} |`,
    );
  out.push(
    '',
    '## Story ownership versus rule ownership',
    '',
    "A story's owner is the module that delivers the user-visible behavior. A story may exercise rules owned by another module. Rules are always owned by exactly one module, and the rule table in [business-rules.md](business-rules.md) is authoritative.",
    '',
  );
  const mismatches = stories.filter(
    (s) => !csv(s.Rules).some((r) => RULES.get(r)?.owner === s.Owner),
  );
  if (mismatches.length === 0)
    out.push("Every story's owner owns at least one rule the story cites.");
  else {
    out.push(
      'Stories whose owner does not own any cited rule:',
      '',
      '| Story | Story owner | Rule owners |',
      '|---|---|---|',
    );
    for (const s of mismatches) {
      const owners = uniq(csv(s.Rules).map((r) => RULES.get(r)?.owner)).sort();
      out.push(`| ${s.id} | \`${s.Owner}\` | ${owners.map((o) => `\`${o}\``).join(', ')} |`);
    }
  }
  out.push('', '## Persona coverage (MVP stories)', '', '| Persona | MVP stories |', '|---|---|');
  const byPersona = new Map();
  for (const s of stories.filter((x) => isMvp(x.id)))
    byPersona.set(s.Persona, (byPersona.get(s.Persona) ?? 0) + 1);
  for (const p of [...byPersona.keys()].sort()) out.push(`| ${p} | ${byPersona.get(p)} |`);
  out.push('');
  return out.join('\n');
}

// ---------------------------------------------------------------- run
checkFeatures();
checkRequirements();
checkRules();
checkStories();
checkDependencies();
checkTerminology();
checkEngineering();
checkEnforcementStatus();
checkAdrs();
checkArchitecture();
checkLinks();

const generated = [
  { file: P.mvp, name: 'step-table', body: stepTable() },
  { file: P.mvp, name: 'dependency-table', body: dependencyTable() },
  { file: P.constitution, name: 'rule-counts', body: countsBlock() },
  { file: P.constitution, name: 'enforcement-backlog', body: backlogBlock() },
];
const pending = new Map();
for (const g of generated) {
  const current = pending.get(g.file) ?? read(g.file);
  const { text, missing } = replaceGenerated(current, g.name, g.body);
  if (missing) {
    err('generated', `${g.file} has no GENERATED:${g.name} markers`);
    continue;
  }
  pending.set(g.file, text);
}
pending.set(P.trace, traceabilityDoc());

for (const [file, text] of pending) {
  const current = exists(file) ? read(file) : '';
  if (current === text) continue;
  if (WRITE) writeFileSync(join(ROOT, file), text, 'utf8');
  else
    err('generated', `${file} is out of date. Run: node tools/docs-check/check-docs.mjs --write`);
}

// The traceability file reports pass/fail from the checks above, so it must be rewritten after a write run
// if its content depended on errors found in this run.
if (WRITE) {
  const text = traceabilityDoc();
  if (read(P.trace) !== text) writeFileSync(join(ROOT, P.trace), text, 'utf8');
}

if (ARGS.has('--summary') || WRITE) {
  const c = ruleCounts();
  console.log(
    `modules ${MODULES.length}, features ${FEATURES.length}, requirements ${REQS.length}, stories ${STORIES.size} (MVP ${[...STORIES.keys()].filter(isMvp).length}), business rules ${RULES.size}, enforcement points ${EPS.size}`,
  );
  console.log(
    `engineering rules ${c.total}: review only ${c.reviewOnly}, automated only ${c.autoOnly}, both ${c.both}; carrying review ${c.review}; carrying automated ${c.anyAuto}; sum check ${c.checkSum ? 'ok' : 'FAILED'}`,
  );
  console.log(
    `documents scanned ${allMd.length}, ADRs ${readdirSync(join(ROOT, P.adr)).filter((n) => /^\d{4}-/.test(n)).length}`,
  );
}

const categories = [
  'requirement',
  'story',
  'rule',
  'feature',
  'dependency',
  'terminology',
  'engineering',
  'adr',
  'architecture',
  'link',
  'generated',
];
let failed = 0;
for (const cat of categories) {
  const list = problems.get(cat) ?? [];
  console.log(
    `${list.length === 0 ? 'PASS' : 'FAIL'}  ${cat}${list.length ? ` (${list.length})` : ''}`,
  );
  for (const m of list) console.log(`        ${m}`);
  failed += list.length;
}
if (!ruleCounts().checkSum) {
  console.log('FAIL  rule counts do not add up');
  failed += 1;
}
process.exit(failed === 0 ? 0 : 1);
