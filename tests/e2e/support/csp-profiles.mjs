// The header definitions live in tools/hosting/security-headers.mjs, which also writes the
// Amplify Hosting headers file. The tests import them from here.
export {
  CSP_PROFILES,
  CSP_PROFILE_NAMES,
  DEPLOY_PROFILE,
  NO_CACHE_PATHS,
  SECURITY_HEADERS,
  headersFor,
} from '../../../tools/hosting/security-headers.mjs';
