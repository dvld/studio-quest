# ADR-0021: No application-level IndexedDB encryption for the MVP, with an extension point and mandatory reassessment

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D6

## Context

Local data is stored in IndexedDB, which is not encrypted at rest by the browser. Application-level encryption in a browser has an inherent limit: the key must be available to the page, so it does not defend against script running in the page (for example through a cross-site scripting flaw) or against someone using the signed-in browser. Encryption with a user-held secret adds an unlock step and creates a risk of unrecoverable data.

## Decision

No application-level encryption of IndexedDB records is implemented for the MVP.

The architecture includes an **encryption extension point**: all reads and writes of stored records go through a record codec in the storage adapter, so selected fields can be encrypted and decrypted later without changing callers.

Safeguards that apply instead:
- Data minimization: only the signed-in user's working data is stored locally, and no credentials or tokens are stored in application-managed IndexedDB records.
- Account namespaces and authentication before access (ADR-0020).
- A strict Content Security Policy, Angular sanitization and no third-party scripts (ENG-SEC-031 to ENG-SEC-035).
- The explicit unsynchronized-data choices on sign-out and a "clear this device" action.

**Limitations (recorded, and stated in user-facing documentation):**
- Ordinary IndexedDB storage does not protect data against local device compromise, a compromised browser profile, malicious browser extensions or script injected into the page.
- Data retained on a device after sign-out can be read by anyone with access to the browser profile.
- On a shared device, the user should not retain data after sign-out.

**Mandatory reassessment before public launch.** The roadmap phase 15 checklist includes this ADR as a launch gate. The reassessment evaluates field-level encryption with a non-extractable key, and passphrase-derived encryption, against the product's shared-device use and the sensitivity of stored data.

## Consequences

- Simple, offline unlock works with no extra secret, and there is no key-loss data loss.
- Residual risk is accepted for the MVP and is visible in the risk register (R-15).
- Adding encryption later is possible without changing callers, but needs a migration of existing records.

## Alternatives considered

- **Field-level encryption with a non-extractable key:** defeats casual copying of database files but not script in the page, and adds complexity.
- **Encryption with a user passphrase:** strongest at rest, with an unlock step on every session and risk of unrecoverable data.

## Related

ENG-SEC-050 to ENG-SEC-054, ADR-0020, `docs/architecture/security-and-authentication.md`, risk R-15.

## Review trigger

Before public launch (mandatory), a security finding, or evidence of shared-device use.
