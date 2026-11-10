# Data Flows

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Each flow names the trust boundary crossings, the enforcement points involved and the stories it exercises. The designs behind them are in [offline-and-sync.md](offline-and-sync.md), [timer-reliability.md](timer-reliability.md), [security-and-authentication.md](security-and-authentication.md) and [backend-and-aws.md](backend-and-aws.md).

The trust boundary is between the browser and AWS. Data crossing it is always revalidated by the backend.

## 1. Online write

Stories: US-TSK-001, US-PRJ-007. Enforcement: EP-AUTH, EP-VER, EP-IDM.

*Diagram: Online write*

```mermaid
sequenceDiagram
  participant UI as Component
  participant S as Feature service
  participant L as Library
  participant DB as IndexedDB
  participant API as AppSync and backend
  UI->>S: Intent, for example complete task
  S->>L: Apply rule, build operation
  S->>DB: One transaction: update entity, enqueue operation
  S-->>UI: Local result shown immediately
  Note over DB,API: Trust boundary
  DB->>API: Operation with operation ID and base version
  API->>API: Authorize, validate, idempotency, version check
  API-->>DB: Applied with new version
  DB->>DB: Mark applied, update server version
```

## 2. Offline write and later synchronization

Stories: US-SYN-001, US-SYN-003, US-SYN-004, US-SYN-005. Enforcement: EP-IDM, EP-VER, EP-ENT.

*Diagram: Offline write and sync*

```mermaid
sequenceDiagram
  participant UI as UI
  participant DB as IndexedDB
  participant SE as Sync engine
  participant API as Backend
  UI->>DB: Change and enqueue, offline
  DB-->>UI: Pending status shown
  Note over SE: Connectivity returns
  SE->>DB: Read queued operations in order
  SE->>API: Send operation
  API-->>SE: Applied or typed error
  SE->>DB: Update operation state and entity version
  SE-->>UI: Status becomes synced
```

## 3. Timer start, stop and recovery

Stories: US-TMR-001 to US-TMR-003, US-REC-001 to US-REC-007, US-SYN-002. Enforcement: EP-TMR, EP-IDM.

*Diagram: Timer session with interruption*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant T as Timer owner tab
  participant DB as IndexedDB
  participant N as New runtime
  E->>T: Start
  T->>DB: Transaction: append start, update session
  loop heartbeat
    T->>DB: Write last known alive
  end
  Note over T: Browser closes or crashes
  E->>N: Reopen the app
  N->>DB: Find running session from a dead runtime
  N->>E: Recovery prompt, safe option preselected
  E->>N: Decision
  N->>DB: Append recover event and stop
```

## 4. Duplicate delivery and lost response

Stories: US-SYN-007. Enforcement: EP-IDM.

*Diagram: Duplicate delivery*

```mermaid
sequenceDiagram
  participant SE as Sync engine
  participant API as Backend
  SE->>API: Operation with operation ID
  API->>API: Apply and store idempotency record
  API--xSE: Response lost
  SE->>API: Retry same operation ID
  API-->>SE: Stored result, applied only once
  SE->>SE: Mark applied
```

## 5. Stale write and conflict record

Stories: US-CNF-001, US-CNF-010, US-SYN-008. Enforcement: EP-VER.

*Diagram: Stale write creates a conflict*

```mermaid
sequenceDiagram
  participant A as Device A
  participant API as Backend
  participant B as Device B
  A->>API: Edit note from version 3
  API-->>A: Applied, version 4
  B->>API: Edit same note from version 3, offline earlier
  API-->>B: STALE_VERSION
  B->>B: Conflict record holds base, local and server versions
  B->>B: Status becomes conflict
```

## 6. Conflict resolution

Stories: US-CNF-002 to US-CNF-004, US-CNF-009. Enforcement: EP-VER.

*Diagram: Conflict resolution*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant UI as Compare view
  participant SE as Sync engine
  participant API as Backend
  E->>UI: Open the conflict
  UI-->>E: Both versions side by side
  E->>UI: Choose one or edit a merged result
  UI->>SE: conflict.resolve built on the current server version
  SE->>API: Send resolution
  API-->>SE: Applied, new version
  SE->>SE: Close conflict record
```

## 7. Entitlement rejection

Stories: US-WFC-003, US-TIER-002, US-TIER-005, US-TIER-006. Enforcement: EP-ENT, EP-WFV, EP-CNT.

*Diagram: Entitlement rejection*

```mermaid
sequenceDiagram
  participant SE as Sync engine
  participant API as Backend
  participant UI as UI
  SE->>API: Operation, for example add workflow phase on Free
  API->>API: Entitlement and structure check fails
  API-->>SE: CAPABILITY_NOT_ALLOWED with reason
  SE->>SE: Operation becomes rejected, payload kept
  SE-->>UI: Rejection shown with reason, engineer decides
  Note over SE,API: Timer events are never rejected for entitlement reasons
```

## 8. Sign-in and local data load

Covered by the sign-in diagram in [security-and-authentication.md](security-and-authentication.md). Data crossing: tokens stay in Amplify's storage and never enter application records. The account database for the signed-in subject is opened, then the sync leader is elected and a delta pull starts.

## 9. Sign-out, account switching and account deletion

Covered by the sign-out and deletion diagrams in [security-and-authentication.md](security-and-authentication.md). Rule: unsynchronized data is never discarded silently, and one account's namespace is never opened by another.

## 10. Analytics recalculation

Stories: US-ANA-001, US-ANA-007, US-ANA-008. Enforcement: EP-ANA.

*Diagram: Analytics recalculation from source records*

```mermaid
flowchart LR
  src["Source records: timer events, task state, workflow configuration"] --> lib["analytics library: pure functions"]
  lib --> cache["Cache keyed by definition version and source watermark"]
  sync["Synchronization changes source records"] --> inv["Cache invalidated"]
  inv --> lib
  cache --> ui["Measures and observations shown"]
  api["Windowed owner-keyed queries, limited by tier"] --> src
```

Late data from offline devices changes the watermark, so the next calculation includes it. The screen says when some data is pending. Roll-ups are deferred (ADR-0023).

## 11. Knowledge content caching for offline use

Stories: US-KNW-006. Enforcement: EP-KNW.

*Diagram: Knowledge content caching*

```mermaid
sequenceDiagram
  participant UI as UI
  participant S as Knowledge service
  participant DB as IndexedDB
  participant API as Backend
  UI->>S: Open a workflow
  S->>API: Fetch content for its tasks, filtered by tier
  API-->>S: Content and versions
  S->>DB: Cache content for tasks in active workflows
  Note over UI,DB: Later, offline
  UI->>S: Open guidance
  S->>DB: Read cached content
```

## 12. Data export (design view)

Stories: US-DAT-001, US-DAT-003. Enforcement: EP-AUTH.

*Diagram: Data export*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant I as identity
  participant M as Each module
  participant API as Backend
  E->>I: Request export
  I->>M: Ask for the owner's data through DataPortability
  M->>API: Owner-keyed queries, no scans
  API-->>M: Records
  M-->>I: Module data
  I-->>E: Complete export, available on every tier
```

The export flow is future work. The flow shows the design constraint: every record is reachable by owner key.

## 13. Time correction with pending and confirmed status

Stories: US-TMR-011, US-TMR-012. Enforcement: EP-IDM, EP-ENT.

*Diagram: Time correction pending and confirmed*

```mermaid
sequenceDiagram
  participant E as Engineer
  participant T as Time tracking
  participant DB as IndexedDB
  participant API as Backend
  E->>T: Correct entry duration with a reason
  T->>T: Validate, check overlap
  T->>DB: Append adjust event, shown as pending
  T-->>E: Effective duration shown with pending label and last confirmed value
  Note over DB,API: Offline or online
  DB->>API: adjust event with adjustment ID
  API->>API: Store by conditional put, no entitlement rejection
  API-->>DB: Acknowledged with receipt time
  DB-->>E: Label changes to confirmed
```

## 14. Concurrent time adjustments

Stories: US-TMR-014. Enforcement: EP-IDM.

*Diagram: Concurrent time adjustments*

```mermaid
sequenceDiagram
  participant A as Device A
  participant API as Backend
  participant B as Device B
  participant E as Engineer
  A->>API: adjust entry from prior version 0
  B->>API: adjust same entry from prior version 0, made offline
  API->>API: Store both, derive entry as in conflict
  API-->>A: Both adjustments, entry held at last confirmed value
  API-->>B: Both adjustments, entry held at last confirmed value
  E->>B: Choose a proposal or enter a new duration
  B->>API: resolving adjustment listing both
  API-->>A: Conflict closed, effective duration updated
```
