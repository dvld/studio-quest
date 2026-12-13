import { defineAuth } from '@aws-amplify/backend';

/**
 * Authentication with Amazon Cognito (ADR-0019, provisional).
 *
 * - Email sign-in, with the address verified at sign-up.
 * - Optional multi-factor authentication with an authenticator app (TOTP). No SMS.
 * - Account recovery by email only.
 *
 * The password policy (12 characters minimum, no composition rules) is not part of the
 * defineAuth props. It is set on the underlying user pool in backend.ts.
 *
 * Nothing here is deployed in roadmap phase 04. Before it is, the Cognito capabilities and costs
 * listed in ADR-0019 must be verified.
 */
export const auth = defineAuth({
  loginWith: {
    email: true,
  },
  multifactor: {
    mode: 'OPTIONAL',
    totp: true,
  },
  accountRecovery: 'EMAIL_ONLY',
});
