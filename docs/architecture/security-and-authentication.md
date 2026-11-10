# Security and Authentication

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Engineering rules: [security-standards.md](../development/security-standards.md). Decisions: [ADR-0019](../adr/0019-authentication-settings.md) (provisional), [ADR-0020](../adr/0020-local-data-handling.md), [ADR-0021](../adr/0021-local-data-encryption.md), [ADR-0024](../adr/0024-ownership-model.md).

Items marked **Unverified** depend on Cognito capabilities, pricing or browser behavior that has not been tested. Items marked **Proposed** need validation or your approval. Nothing here is provisioned.

## 1. Authentication architecture

- **Provider:** Amazon Cognito user pool, one per environment, accessed through Amplify Auth. The application never stores passwords and never builds its own token handling (ENG-SEC-004).
- **Sign-in method (MVP):** email address and password. Email verification is required at sign-up. Social sign-in is deferred.
- **Tokens:** Amplify Auth manages the session tokens in its own storage. Application code never copies credentials or tokens into application-managed IndexedDB records, logs or messages (ENG-SEC-005, ADR-0020). The token storage used by Amplify is browser storage that script in the page can read, so the Content Security Policy and sanitization rules are the defense (ENG-SEC-031 to ENG-SEC-035).
- **Sessions and offline:** while offline, the app continues to work if the device still holds a signed-in Amplify session. Network calls resume when connectivity returns, and tokens are refreshed then. If the refresh token has expired, synchronization pauses and the engineer is asked to sign in again. Queued operations stay in the account namespace (section 5). Whether Amplify can report the signed-in user offline from stored session data is **Unverified** and is tested in Spike 2.
- **Settings (provisional, ADR-0019):** see section 2. Capabilities and costs are to be validated before anything is provisioned.

*Diagram: Sign-in and local data unlock*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant A as Angular app
  participant AU as Amplify Auth and Cognito
  participant R as Registry database
  participant D as Account database
  E->>A: Enter email and password
  A->>AU: Sign in
  AU-->>A: Session established
  A->>R: Look up account namespace by subject
  A->>D: Open this account's database
  Note over A,D: Another account's database is never opened
  A->>A: Start sync leader election and delta pull
```

## 2. Authentication decisions (provisional)

| Topic | Setting | Notes |
|---|---|---|
| Password policy | Minimum 12 characters, no composition rules, no periodic rotation | Whether Cognito can be configured without composition rules at this length is **Unverified** |
| Multi-factor authentication | Optional, authenticator app (TOTP). No SMS. Passkeys evaluated once plan implications are verified | Available MFA types per Cognito plan are **Unverified** |
| Account recovery | Email verification code to the verified address. Responses do not reveal whether an account exists. Rate limited. No phone recovery | User-existence error prevention and rate limits to be configured and tested |
| Sign-up verification | Email verification required | |
| Production email | A proper sender is needed, because the default Cognito sender has low sending limits | Limits and the setup are **Unverified** |
| Cost | Depends on active users and the Cognito feature plan | Cost model **Unverified** |

**Validation checklist before these settings are applied to any environment (R-19):**
- [ ] The pool can enforce a 12-character minimum with composition requirements turned off.
- [ ] TOTP MFA can be offered as optional, and what the plan includes for passkeys and other features.
- [ ] Account lockout and brute-force protections and their behavior.
- [ ] Error behavior that hides account existence during sign-in and recovery.
- [ ] The email sender and its limits for staging and production.
- [ ] The cost model by active users and by feature plan.
- [ ] Whether the Amplify Gen 2 auth construct exposes all the needed settings.

## 3. Account recovery

*Diagram: Account recovery*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant A as Angular app
  participant C as Cognito
  E->>A: Request password reset with email
  A->>C: Start recovery
  C-->>A: Generic response, same whether or not the account exists
  C->>E: Verification code to the verified email, if the account exists
  E->>A: Enter code and new password
  A->>C: Confirm reset
  C-->>A: Password reset confirmed
  Note over A: Existing namespaces stay inaccessible until sign-in
```

Recovery depends on access to the email account. Losing both the password and the email means the account cannot be recovered by self-service, which is an accepted limitation for the MVP.

## 4. Authorization and resource ownership

- **Owner-based authorization on every record.** Every record carries `ownerId`, the Cognito user subject. Amplify Data authorization rules allow an owner to access only their own records (EP-AUTH, ENG-BE-001, BR-DAT-004). Default is deny.
- **Backend decisions.** Entitlements, limits, capabilities, versions and idempotency are decided by the backend (EP-ENT, EP-WFV, EP-CNT, EP-VER, EP-IDM, EP-TMR). The browser mirrors them only for display. A forged client or a forged queued operation gets the same answer (BR-ENT-012).
- **Local data is never trusted.** Operations from the outbox are validated against schemas, authorization and entitlements as if they came from any caller.
- **Administrative functions.** The mechanism that sets a tier in development and staging (BR-ENT-007) is a separate function that exists only in those environments and is restricted to administrators. It is absent from production.

### Ownership table

| Resource | Owner | Who can read | Who can write |
|---|---|---|---|
| Profile | The engineer | The engineer | The engineer, with backend validation |
| Clients, projects, songs, notes | The engineer | The engineer | The engineer |
| Workflows, task state | The engineer | The engineer | The engineer, within tier |
| Timer events | The engineer | The engineer | Append only by the engineer |
| Built-in templates and knowledge content | The platform | All signed-in engineers (within library tier) | The platform only |
| Custom templates (outside the MVP) | The engineer | The engineer | The engineer, within tier |
| Entitlement record | The platform | The engineer reads their own | Administrators in development and staging |
| Idempotency records, conflict metadata | The engineer (system managed) | The system | The system |

## 5. Account isolation and future Studio access

- **Isolation today.** One owner per record, owner-prefixed partitions, separate user pools and tables per environment, and per-account local databases.
- **Future Studio organization ownership (not implemented).** An optional reserved `organizationId` and a membership concept exist only as extension points (ADR-0024, ENG-ARC-020, ENG-ARC-021). Adding Studio access later means new access patterns, authorization rules and a migration of any record that moves from personal to organization ownership. No collaboration code, sharing control or role exists in the MVP. Seats, team permissions and shared templates remain deferred (BR-ENT-011).
- **Rule for the data model.** No key structure may assume that an organization can never exist, and none may require it. Details are decided in roadmap phase 06.

## 6. Local data handling

### 6.1 What is stored locally

Allowed: the signed-in engineer's own working data (projects, workflows, tasks, notes, timer events, the outbox, conflict records, cached knowledge content for active workflows, local settings, and a display-only entitlement snapshot). Not allowed: passwords, tokens, other accounts' data and payment data (ENG-SEC-050, ENG-SEC-051). Data minimization applies: if the app does not need it offline, it is not stored.

### 6.2 Protected access

Protected local data is accessible only while its matching account is authenticated on this device. After sign-out, retained data is inaccessible to the app until that account signs in again. Signing in requires connectivity, so retained data of a signed-out account cannot be opened offline. This is intended.

### 6.3 Sign-out

*Diagram: Sign-out with unsynchronized data*

```mermaid
flowchart TD
  A["Engineer chooses sign out"] --> B{"Unsynchronized data on this device?"}
  B -- no --> C["Sign out and clear this account's local database"]
  B -- yes --> D["Warn: show counts and age of pending data"]
  D --> E{"Engineer chooses"}
  E --> F["Synchronize now, then sign out when empty"]
  E --> G["Stay signed in"]
  E --> H["Sign out and keep the data on this device in the protected namespace"]
  E --> I["Sign out and discard, only after export is offered and discard is confirmed"]
  F --> C
```

Safeguards (ADR-0020): never discard unsynchronized data silently, warn before leaving it behind, offer explicit synchronize, retain and discard choices, and offer an export before any discard.

### 6.4 Account switching

- Each account has its own database. Switching signs the first account out through the sign-out flow (section 6.3) and signs the second in. The second account never sees the first account's namespace.
- If another account's namespace with pending data exists on the device, the app tells the engineer, and the data stays until its owner signs in again or the engineer clears the device.
- Retention limits (**Proposed**): at most a small number of retained namespaces per browser profile, a visible age on each, and a "clear this device" action. The numbers are decided with you before implementation.

### 6.5 Account deletion and removal

*Diagram: Account deletion and local cleanup*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant A as Angular app
  participant API as Backend
  participant D as Account database
  E->>A: Request account deletion and confirm
  A->>API: Delete account data through DataPortability in each module
  API-->>A: Cloud deletion confirmed
  A->>D: Delete this account's local database
  A->>A: Remove the registry entry
  Note over A,API: If offline, deletion is queued, local data stays inaccessible until confirmation
```

- Cloud deletion happens first. The local database for that account is then deleted. Other accounts' databases are untouched.
- If deletion is requested offline, it is queued, the account stays signed out and locked, and the local data is removed after the backend confirms.
- Removing an account from a device without deleting the account uses the same unsynchronized-data warning, then removes the namespace.
- Cleanup is documented for users: signing out and clearing the device removes local data for that account.

## 7. Encryption evaluation

Application-level encryption of IndexedDB is **not implemented in the MVP** (ADR-0021). The evaluation:

| Option | Protects against | Does not protect against | Cost |
|---|---|---|---|
| None (MVP) | Nothing at the application level. Relies on OS and browser profile protections | Everything that can read the browser profile or run script in the page | None |
| Field-level encryption with a non-extractable key | Copying the database files without the browser | Script in the page, someone using the signed-in browser | Complexity, key lifecycle, migration |
| Encryption with a user passphrase | Offline copy of the profile, shared device without the secret | Keyloggers, script while unlocked | Unlock step, unrecoverable data if the secret is lost, harder offline recovery |

**Extension point.** All reads and writes of stored records pass through a record codec in the storage adapter. A codec can later encrypt selected fields without changing callers.

**Limitations to state in user-facing material:** ordinary IndexedDB storage does not protect data against compromise of the device or the browser profile, against malicious extensions or against script injected into the page. Data retained after sign-out is readable by anyone with access to the profile. Do not retain data on shared devices.

**Mandatory reassessment before public launch** is a roadmap phase 15 gate (R-15).

## 8. Browser persistence and offline risks

| ID | Risk | Mitigation | Residual risk |
|---|---|---|---|
| B1 | Script injected into the page reads IndexedDB and Amplify's token storage | Strict CSP, Angular sanitization, no sanitization bypass, no third-party scripts, plain-text notes | Remains if a flaw exists. Encryption would not help here |
| B2 | Shared or lost device exposes retained data | Namespaces, authentication before access, warn on retention, clear this device, state limits | Accepted for the MVP, reassess before launch |
| B3 | A malicious browser extension reads page data | None at the application level | Accepted, documented |
| B4 | Forged or replayed queued operations | Backend validates everything, idempotency keys, version checks, entitlement checks | Low |
| B5 | Stale entitlements while offline | Entitlements decided at sync, timer events not rejected, display-only snapshot (BR-ENT-005, BR-ENT-006) | Over-limit creation attempts are rejected at sync and shown |
| B6 | Storage eviction or quota loss of unsynchronized work | Persistent storage request, early sync, warnings, pending data visible (R-10) | Possible on some browsers, bounded by sync frequency |
| B7 | Clock manipulation to inflate time | Dual clocks, receipt timestamps, discrepancy flags, confirmation for gaps | Time can still be misreported by the engineer, which is their own record |
| B8 | Tampered local data presented to the backend | Backend trusts nothing from local data | Low |
| B9 | Very large outbox used to exhaust storage or the API | Per-operation size limits, quota monitoring, server-side size and rate limits | Low |
| B10 | Cross-tab races corrupting state | Leases with epoch fencing, single-session transaction | Low, validated in Spikes 1 and 3 |
| B11 | Token refresh failure after a long offline period | Pause sync, keep operations, ask for sign-in, never discard | Engineer must sign in |
| B12 | Service worker serving a stale or malicious shell | Hosting over HTTPS only, update prompt, no data caching, CSP | Low |

## 9. Content Security Policy and headers

A strict CSP and the standard security headers are set through Amplify Hosting custom headers (ENG-SEC-033). PrimeNG injects styles at run time, and Tailwind and PrimeNG layer ordering may interact with the policy. Whether a policy without unsafe inline styles works, and whether nonces are needed, is **Unverified** (R-05) and is tested in roadmap phase 04.

## 10. Data export and deletion hooks

Every module implements `DataPortability`, and `identity` coordinates (BR-DAT-003). Every record carries `ownerId` so export and deletion find data by key without scans (BR-DAT-004). The flows themselves are future work. Local deletion follows section 6.5.

## 11. Traceability

| Rule | Design element |
|---|---|
| BR-ENT-001, BR-ENT-012 | Backend decisions and local data never trusted: sections 4 and 8 (B4, B8) |
| BR-ENT-005, BR-ENT-006 | Offline entitlement behavior: section 8 (B5) |
| BR-ENT-007 | Administrative tier assignment: section 4 |
| BR-ENT-011 | No collaboration: section 5 |
| BR-DAT-001 to BR-DAT-004 | Data hooks and deletion: sections 6.5 and 10 |
| BR-PRF-003 | Profile after first sign-in: section 1 |
| BR-SYN-004, BR-SYN-006 | Never silent loss: sections 6.3, 6.4 |

Related requirements: REQ-TIER, REQ-DAT, REQ-PRF. Related engineering rules: ENG-SEC-001 to ENG-SEC-064, ENG-BE-001, ENG-BE-007, ENG-A11Y-014.
