# Security Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md). Backend specifics are in [backend-standards.md](backend-standards.md).

StudioQuest handles user, client and project data. Security has the highest precedence in the constitution. Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Authorization and access

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-001 | Authorization is enforced on the backend for every operation. The UI mirrors permissions for usability and is never relied on (BR-ENT-001). | test | Backend integration tests that bypass the UI (US-TIER-005) |
| ENG-SEC-002 | Data access is owner-based and default-deny. A user can read or write only their own records. Tests cover every model (EP-AUTH). | test | Authorization matrix tests |
| ENG-SEC-003 | IAM is least privilege. No wildcard actions or resources without an ADR. | review | Code review of infrastructure |
| ENG-SEC-004 | Authentication uses Amazon Cognito through Amplify Auth. The StudioQuest code does not store passwords or build its own token handling. The password policy, MFA options and account recovery settings are decided in roadmap phase 03. | review | Design review |
| ENG-SEC-005 | Tokens and credentials are never written to IndexedDB, local storage or logs by StudioQuest code. Amplify Auth manages its own session storage. | review, test | Code review; storage inspection test |

## Secrets and repository hygiene

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-010 | No secrets in the repository. Backend secrets use Amplify secrets (ENG-BE-050). | ci | `tools/secret-scan` in the `secrets` CI job and in the pre-push hook, because GitHub offers no secret scanning for this private repository (ADR-0039) |
| ENG-SEC-011 | `.gitignore` covers `amplify_outputs.json`, `.env*`, `*.pem`, `*.key`, `.amplify/`, `node_modules/`, coverage output and build output. Generated Amplify outputs are never committed. | review | Code review; checked at scaffold |
| ENG-SEC-012 | The repository stays private. `master` changes only through pull requests with passing checks (ENG-GIT-001, ENG-GIT-002, see the [Git workflow](git-workflow.md)). | review | Repository settings review |
| ENG-SEC-013 | GitHub Actions workflows use the minimum permissions (`permissions: contents: read` by default), and secrets are not echoed. Third-party actions are not used without approval. Official actions are pinned to a full commit SHA. | review, ci | Code review; workflow lint |

## Dependencies and supply chain

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-020 | CI runs `npm audit` and fails on high or critical vulnerabilities in production dependencies. Findings are fixed or documented with an ADR. | ci | `npm audit --omit=dev --audit-level=high` |
| ENG-SEC-021 | CI installs with `npm ci` from the committed lockfile. Install scripts of new dependencies are reviewed. | ci, review | `npm ci`; code review |
| ENG-SEC-022 | New dependencies follow the dependency policy in the TypeScript standards (ENG-TS-052). | review | Code review |

## Input, output and the browser

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-030 | All input is validated at every boundary (ENG-BE-004, ENG-TS-012). | test | Boundary tests |
| ENG-SEC-031 | Angular's built-in sanitization is not bypassed. `bypassSecurityTrustHtml`, `bypassSecurityTrustScript`, `bypassSecurityTrustStyle`, `bypassSecurityTrustUrl` and `bypassSecurityTrustResourceUrl` are not used without an ADR. | lint | ESLint `no-restricted-syntax` / `no-restricted-properties` |
| ENG-SEC-032 | User-written notes are treated as plain text unless a spec for rich text is approved, which must include a sanitization design. | review | Code review |
| ENG-SEC-033 | The app sets a Content Security Policy and standard security headers through Amplify Hosting custom headers: `Content-Security-Policy`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security` and framing restrictions. Compatibility of the CSP with Angular, Tailwind and PrimeNG (which injects styles at run time) is validated in roadmap phase 04. | test | Header check in the end-to-end suite |
| ENG-SEC-034 | No third-party scripts, analytics or trackers are loaded without an ADR and a privacy review. | review | Code review |
| ENG-SEC-035 | All traffic uses HTTPS. The service worker does not cache authenticated API responses (ENG-NG-063). | review | Code review |

## Logging and privacy

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-040 | Logs contain no PII, no tokens, and no note or client content. They use IDs. | test, review | Log redaction test; code review |
| ENG-SEC-041 | Tests, fixtures and demos use synthetic data only (ENG-TST-006). | review | Code review |
| ENG-SEC-042 | Every stored record carries the owner user ID so export and deletion are complete (BR-DAT-004, ENG-BE-007). | test | Schema tests |
| ENG-SEC-043 | Export and deletion are designed in from the start even though their flows are future work (BR-DAT-001 to BR-DAT-003). New data stores must provide a `DataPortability` implementation. | review | Code review |

## Local data (IndexedDB)

Offline-first means user data is stored in the browser. IndexedDB is not encrypted at rest by the browser, so the policy limits what is stored and how it is cleared.

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-050 | What may be stored locally: the signed-in user's own working data (projects, workflows, tasks, notes, timer events, conflict records, the outbox, cached knowledge content for active workflows, local settings). | review | Code review |
| ENG-SEC-051 | What may not be stored locally: passwords, tokens managed by Amplify Auth (StudioQuest code does not copy them), other users' data, and payment data (there is none in the MVP). | review, test | Code review; storage inspection test |
| ENG-SEC-052 | Local data is namespaced by user ID, and one user can never read another user's namespace on the same browser profile. | test | Integration test with two users |
| ENG-SEC-053 | Local data is never deleted silently when it has unsynchronized changes (BR-SYN-004, BR-SYN-006). | test | Integration test |
| ENG-SEC-054 | Local data follows ADR-0020 and ADR-0021. On sign-out with an empty outbox, the account's local data is cleared. With unsynchronized data, the app warns the user and offers explicit choices: synchronize, stay signed in, retain the data in the protected account namespace, or discard it after an export offer. Unsynchronized data is never discarded silently. Namespaces are isolated per account, protected data needs authentication, and account removal clears the account's local data. A "clear this device" action exists for shared devices. There is no application-level IndexedDB encryption in the MVP, the documentation never claims that IndexedDB storage protects against local device compromise, and the encryption decision is reassessed before public launch. Retention limits per browser profile are Proposed. | review | Design review; behavior covered by the ENG-SEC-052 and ENG-SEC-053 tests |

## Isolation in a single AWS account

The project uses one AWS account for sandbox, staging and production. That is cheaper and simpler, and it gives weaker isolation than separate accounts. These rules reduce the risk.

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-SEC-060 | Environments are separate Amplify deployments with separate Cognito user pools, data tables and functions. Production resources are deployed only from `master`. | review | Amplify configuration review |
| ENG-SEC-061 | Developers do not use production data in sandboxes, and developer IAM permissions do not allow writing to production resources. | review | IAM review |
| ENG-SEC-062 | Resources are tagged and named by environment (ENG-BE-032). | review | Code review |
| ENG-SEC-063 | Budgets and alarms exist per environment (ENG-BE-053). | review | Process checklist |
| ENG-SEC-064 | Moving to separate AWS accounts is a recorded option, to be revisited before production launch (ADR). | review | Process |

## Pull request security checklist

- [ ] No secrets, tokens, keys or generated Amplify outputs are committed.
- [ ] Authorization and entitlements are enforced on the backend, with a test that bypasses the UI.
- [ ] Input is validated at the boundary.
- [ ] No sanitization bypass, no new third-party script, no new dependency without review.
- [ ] Logs contain no PII or note content.
- [ ] Local storage changes follow the local data rules, and nothing unsynchronized can be deleted silently.
- [ ] New data carries the owner user ID and supports export and deletion.
- [ ] IAM changes are least privilege and scoped to the environment.

## Scope note

These standards define the project's baseline. They are not a substitute for a security review before production launch, which is planned for the production deployment roadmap phase.
