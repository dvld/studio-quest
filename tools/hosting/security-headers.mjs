// The single source of the HTTP response headers of the web app (ENG-SEC-033, ADR-0037).
// Dependency-free. Three places read it, so they cannot drift apart:
//   - tools/hosting/write-custom-http.mjs writes customHttp.yml for Amplify Hosting
//   - tests/e2e/support/serve-dist.mjs sends the same headers to the end-to-end suite
//   - tests/e2e/playwright.config.ts serves the product with DEPLOY_PROFILE
//
// Content security policy profiles, measured in roadmap phase 04 (compatibility-validation.md):
//   P0  no policy, the baseline
//   P1  strict: scripts and styles only from the same origin. PrimeNG and Angular break.
//   P2  as P1, but style-src also allows 'unsafe-inline' (inline style elements and attributes)
//   P3  as P1, but only style elements may be inline: style-src-elem allows 'unsafe-inline',
//       and inline style attributes stay blocked

const COMMON = [
  "default-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  // The Cognito and AppSync hosts in us-east-2. Nothing connects to them yet.
  "connect-src 'self' https://cognito-idp.us-east-2.amazonaws.com https://*.appsync-api.us-east-2.amazonaws.com",
];

/** Header value per profile. An empty string means the header is not sent. */
export const CSP_PROFILES = {
  P0: '',
  P1: [...COMMON, "script-src 'self'", "style-src 'self'"].join('; '),
  P2: [...COMMON, "script-src 'self'", "style-src 'self' 'unsafe-inline'"].join('; '),
  P3: [
    ...COMMON,
    "script-src 'self'",
    "style-src 'self'",
    "style-src-elem 'self' 'unsafe-inline'",
  ].join('; '),
};

export const CSP_PROFILE_NAMES = Object.keys(CSP_PROFILES);

/** The profile the deployed app uses. ADR-0037 proposes P3 and awaits the owner's decision. */
export const DEPLOY_PROFILE = 'P3';

/**
 * The standard security headers of ENG-SEC-033, sent on every response. HSTS has no `preload`,
 * because that is hard to undo and needs its own decision.
 */
export const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy':
    'accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/**
 * Files that the browser must always revalidate. The service worker decides when the app updates,
 * so its script, its manifest and the entry page must never be served from the HTTP cache.
 */
export const NO_CACHE_PATHS = [
  '/ngsw-worker.js',
  '/ngsw.json',
  '/index.html',
  '/manifest.webmanifest',
];

/** Every header for a response, for a given profile. */
export function headersFor(profile) {
  if (!(profile in CSP_PROFILES))
    throw new Error(`Unknown content security policy profile ${String(profile)}.`);
  const policy = CSP_PROFILES[profile];
  return { ...SECURITY_HEADERS, ...(policy === '' ? {} : { 'Content-Security-Policy': policy }) };
}
