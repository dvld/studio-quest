// Content security policy profiles for the compatibility validation (risk R-05, ENG-SEC-033).
// The same definitions feed the test server (serve-dist.mjs) and the tests.
//
//   P0  no policy, the baseline
//   P1  strict: scripts and styles only from the same origin
//   P2  as P1, but style-src also allows 'unsafe-inline' (inline style elements and attributes)
//   P3  as P1, but only style elements may be inline: style-src-elem allows 'unsafe-inline',
//       and inline style attributes stay blocked
//
// Every profile that has a policy also sets the directives below. connect-src lists the hosts
// the Cognito and AppSync services will use in us-east-2. Nothing connects to them yet.

const COMMON = [
  "default-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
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
