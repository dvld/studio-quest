// Spike 2 client helpers. Plain Node 24 with fetch, no packages.
import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const root = join(import.meta.dirname, '..', '..');
export const localDir = join(import.meta.dirname, '.local');

export function outputs() {
  const file = join(root, 'amplify_outputs.json');
  if (!existsSync(file)) throw new Error('amplify_outputs.json not found: deploy the sandbox first');
  const o = JSON.parse(readFileSync(file, 'utf8'));
  if (!o.auth || !o.data) throw new Error('amplify_outputs.json has no auth or data section: the last deploy did not succeed');
  return {
    region: o.auth.aws_region,
    userPoolId: o.auth.user_pool_id,
    clientId: o.auth.user_pool_client_id,
    url: o.data.url,
  };
}

export function users() {
  const file = join(localDir, 'test-users.json');
  if (!existsSync(file)) throw new Error('No test users: the owner runs users.mjs create first');
  return JSON.parse(readFileSync(file, 'utf8'));
}

export const id = (prefix) => `${prefix}-${randomUUID()}`;
export const password = () => `${randomBytes(18).toString('base64url')}Aa1!`;

async function cognito(region, target, body) {
  const res = await fetch(`https://cognito-idp.${region}.amazonaws.com/`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-amz-json-1.1', 'x-amz-target': `AWSCognitoIdentityProviderService.${target}` },
    body: JSON.stringify(body),
  });
  const json = await res.json();
  if (!res.ok) {
    const err = new Error(`${target}: ${json.__type ?? res.status}: ${json.message ?? ''}`);
    err.code = json.__type;
    throw err;
  }
  return json;
}

export async function signIn(cfg, user) {
  const r = await cognito(cfg.region, 'InitiateAuth', {
    AuthFlow: 'USER_PASSWORD_AUTH',
    ClientId: cfg.clientId,
    AuthParameters: { USERNAME: user.email, PASSWORD: user.password },
  });
  return session(r.AuthenticationResult);
}

export async function refresh(cfg, s) {
  const r = await cognito(cfg.region, 'InitiateAuth', {
    AuthFlow: 'REFRESH_TOKEN_AUTH',
    ClientId: cfg.clientId,
    AuthParameters: { REFRESH_TOKEN: s.refreshToken },
  });
  return session({ ...r.AuthenticationResult, RefreshToken: s.refreshToken });
}

export async function globalSignOut(cfg, s) {
  return cognito(cfg.region, 'GlobalSignOut', { AccessToken: s.accessToken });
}

function session(a) {
  const claims = JSON.parse(Buffer.from(a.IdToken.split('.')[1], 'base64url').toString('utf8'));
  return {
    idToken: a.IdToken,
    accessToken: a.AccessToken,
    refreshToken: a.RefreshToken,
    sub: claims.sub,
    username: claims['cognito:username'],
    owner: `${claims.sub}::${claims['cognito:username']}`,
    expiresAt: claims.exp * 1000,
  };
}

export const counters = { requests: 0, byOperation: {} };

/** One GraphQL request. Returns { data, errors, ms }. Network failures throw. */
export async function gql(cfg, s, query, variables = {}, opName = 'op') {
  counters.requests += 1;
  counters.byOperation[opName] = (counters.byOperation[opName] ?? 0) + 1;
  const t0 = performance.now();
  const res = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: s.idToken },
    body: JSON.stringify({ query, variables }),
  });
  const ms = performance.now() - t0;
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { errors: [{ message: text.slice(0, 200), errorType: `HTTP_${String(res.status)}` }] };
  }
  return { data: json.data, errors: json.errors, status: res.status, ms };
}

/** A small seeded random generator (mulberry32), so fault injection can be replayed. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const percentile = (xs, p) => {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((x, y) => x - y);
  return Math.round(s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)] * 10) / 10;
};
