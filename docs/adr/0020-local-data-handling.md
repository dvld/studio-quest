# ADR-0020: Handle local data with explicit user choice and isolated namespaces

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D5

## Context

Offline-first means user data lives in the browser. Sign-out, account switching and account deletion must not lose unsynchronized work silently, must not expose one account's data to another, and must not leave data behind unexpectedly. IndexedDB is not encrypted at rest.

## Decision

- **Never discard unsynchronized data silently.** Warn the user before they leave unsynchronized data behind, and offer explicit choices: synchronize now, stay signed in, sign out and retain the data on this device under that account's protected namespace, or sign out and discard it after an explicit confirmation that offers an export first.
- **Isolated namespaces.** Each account's local data is stored in its own namespace (a separate IndexedDB database per account). One account's data is never exposed to another account.
- **Authentication before access.** Protected local data is accessible only while the matching account is authenticated on this device. After sign-out, retained data is inaccessible until that account signs in again.
- **No credentials or tokens in application-managed IndexedDB records.** Authentication tokens are managed by Amplify Auth and are never copied by application code.
- **Cleanup.** Account deletion removes the account's cloud data and then its local namespace. Account removal from a device, and an explicit "clear this device" action, remove the namespace after the same unsynchronized-data warning.
- **No overclaiming.** The documentation and the user interface do not claim that ordinary IndexedDB storage protects data against compromise of the device or browser profile (see ADR-0021).

The detailed flows are in `docs/architecture/security-and-authentication.md`. Retention limits (how many retained namespaces per browser profile and for how long) are proposed there and remain Proposed.

## Consequences

- Unsynchronized work is never lost silently.
- A retained namespace may be stranded if its owner never signs in again, so a visible "clear this device" action is needed.
- Retained data after sign-out remains readable by someone with access to the browser profile, which is a recorded limitation.

## Alternatives considered

- **Always clear on sign-out:** loses unsynchronized work.
- **Block sign-out while work is pending:** can strand the user.

## Related

BR-SYN-004, BR-DAT-002, ENG-SEC-005, ENG-SEC-050 to ENG-SEC-054, ADR-0003, ADR-0021, risks R-10, R-15.

## Review trigger

User research on shared-device use, or the pre-launch encryption reassessment.
