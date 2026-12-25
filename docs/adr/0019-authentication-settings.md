# ADR-0019: Adopt provisional Cognito authentication settings

- Status: Accepted (provisional: settings verified in the Spike 2 sandbox, the feature plan, cost, lockout and production email remain unverified)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D4

## Context

Authentication uses Amazon Cognito through Amplify Auth. The password policy, multi-factor authentication and account recovery behavior need a decision. Some Cognito features (passkeys, compromised-credential protection, MFA options) depend on the Cognito plan, and email sending limits and costs differ between plans and sender configurations. These have not been verified.

## Decision

The following settings are adopted provisionally:

- **Password policy:** minimum length 12 characters, no composition requirements and no periodic rotation.
- **Multi-factor authentication:** optional, with an authenticator app (TOTP). SMS is not offered. Passkeys are evaluated once the Cognito plan implications are verified and are not decided here.
- **Account recovery:** self-service by an email verification code to the verified address. Responses do not reveal whether an account exists. Rate limits apply. No phone-based recovery.
- **Sign-up:** email address verification is required.
- **Social sign-in:** deferred.

Before these settings are applied to any environment, the actual Cognito capabilities and costs must be validated: whether the pool can be configured with no composition rules and a 12-character minimum, which MFA types are available in the chosen plan, the cost model (by active users and by feature plan), the account lockout behavior, and the email sender and its sending limits for production. The result is recorded in this ADR or a successor.

## Consequences

- Strong passwords without forcing patterns that weaken them, and low friction for a productivity app.
- Account recovery depends on access to the email account.
- Cost and capability assumptions must be checked before anything is provisioned.
- Spike 2 result (2026-12-15, [findings](../architecture/spikes/spike-2-findings.md)): the sandbox pool had email as the username, verified at sign-up; optional MFA with TOTP only; a 12-character minimum with no composition rules; recovery by verified email only; 60-minute ID tokens and 30-day refresh tokens; token revocation on. Not verified: the feature plan (not reported by the pool), account lockout and production email sending. The default Cognito sender is not enough for production, which needs SES. After a global sign-out, AppSync still accepted the old ID token until it expired (R-75).

## Alternatives considered

- **Cognito defaults:** weaker minimum length.
- **Required MFA for everyone:** strongest, but adds friction at this stage.
- **SMS MFA or phone recovery:** cost and SIM-swap risk.
- **Support-assisted recovery only:** does not scale.

## Related

ENG-SEC-004, ENG-SEC-005, ENG-A11Y-014, `docs/architecture/security-and-authentication.md`, risk R-19.

## Review trigger

Verification of Cognito capabilities and costs, or before public launch.
