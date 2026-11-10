# Frontend Architecture

Status: Phase 03 (roadmap phase), draft for approval. Part of the [architecture set](README.md). Terms are defined in the [glossary](../product/glossary.md). Engineering rules: [angular-conventions.md](../development/angular-conventions.md). Decisions: [ADR-0004](../adr/0004-zoneless-angular-with-signals.md), [ADR-0017](../adr/0017-indexeddb-adapter-placement.md), [ADR-0026](../adr/0026-pwa-service-worker.md) (provisional).

The frontend is a responsive Angular 22 single-page application with PWA capabilities, zoneless change detection and signals. It contains no business rules. It connects the user interface to domain libraries through services, and the libraries to the browser and AWS through adapters. Nothing here is implemented or installed.

## 1. Layering

*Diagram: Angular application layers*

```mermaid
graph TD
  feat["Features: smart and presentational components"] --> fs["Feature services"]
  fs --> libs["Domain libraries (@studioquest/*)"]
  fs --> core["Core services: session, sync status, timer, connectivity"]
  core --> libs
  libs --> ports["Ports"]
  adapters["Adapters in core/adapters"] -.implements.-> ports
  adapters --> browser["IndexedDB, BroadcastChannel, Amplify, clock"]
  root["Composition root app.config.ts"] --> adapters
  root --> core
```

| Layer | Responsibility | May depend on | Must not |
|---|---|---|---|
| Features (`features/<feature>`) | Screens, routing, presentation | Feature services, `shared/` | Use IndexedDB, Amplify, `fetch` or other features (P-14, P-15) |
| Feature services | Orchestrate libraries for a feature, expose signals and intent methods | Libraries, core services | Contain business rules |
| Core services (`core/`) | App-wide state: session, sync status, timer, connectivity, entitlements display | Libraries, ports | Contain business rules |
| Adapters (`core/adapters`) | Implement ports with real infrastructure | Browser APIs, Amplify, `idb` | Import Angular (ADR-0017), be imported by features |
| Shared (`shared/`) | Reusable UI such as wrapped PrimeNG components | Angular, PrimeNG | Know any feature |
| Composition root | Bind ports to adapters, configure providers | Everything | Hold logic |

## 2. Adapters

Written without Angular imports so they can move to a package later (ADR-0017).

| Adapter | Implements | Backed by |
|---|---|---|
| IndexedDB entity and outbox stores | `OutboxStore`, `ProjectStore`, `WorkflowStore`, `TimerStore`, `HeartbeatStore` | `idb` |
| Record codec | Encode and decode of stored records (the encryption extension point, ADR-0021) | Identity function in the MVP |
| AppSync transport | `SyncTransport` | Amplify Data client |
| Connectivity monitor | `ConnectivityMonitor` | Online and offline events plus a reachability probe |
| Browser clock | `Clock` | Wall clock and monotonic clock |
| ID generator | `IdGenerator` | Cryptographically secure random IDs |
| Coordinator | `Coordinator` | IndexedDB lease records and BroadcastChannel (Web Locks optional) |
| Auth adapter | Session information for the app | Amplify Auth |
| Logger | `Logger` | A console or backend sink without PII |

## 3. State model (zoneless and signals)

- Adapters change IndexedDB. Core services read from IndexedDB and publish **signals** for the UI. Cross-tab changes arrive by BroadcastChannel and trigger a re-read, never a data copy.
- Component-local state stays in the component. Feature state lives in feature services. App-wide state (session, sync status, timer, connectivity) lives in core services (ENG-NG-014).
- Services expose read-only signals and intent methods (ENG-NG-015). Writable signals are private.
- `computed()` is used for derived values. `effect()` is only for side effects outside the signal graph (ENG-NG-012).
- The timer display re-renders on an interval, but elapsed time is computed by the `time-tracking` library from events and the `Clock` port (ENG-NG-064).
- Zoneless means asynchronous callbacks must update signals. Code that relied on zone-triggered detection is not allowed (ENG-NG-002). PrimeNG components are verified for this (R-04, ENG-NG-051).

## 4. PWA shell

*Diagram: PWA offline states*

```mermaid
stateDiagram-v2
  [*] --> online
  online --> offline: connectivity lost
  offline --> online: connectivity restored
  online --> updateAvailable: new version found
  updateAvailable --> online: update accepted at a safe moment
```

- **Service worker (provisional, ADR-0026):** caches the application shell and static assets only. It never caches authenticated API responses or user data (ENG-NG-063, ENG-SEC-035). Offline data comes from IndexedDB.
- **Updates:** the user is told when an update is available and accepts it at a safe moment. The app never reloads in the middle of an active timer session without warning, and the recovery flow handles a reload anyway.
- **Install:** the app can be installed. Behavior of installed apps and storage persistence differs between browsers and is tested in Spike 1.
- **Offline UX:** an offline indicator, the sync status (section 5 of the offline document), and clear messages for online-only actions (see the next bullet). All offline and update messages are announced to assistive technology (ENG-A11Y-005, ENG-A11Y-020).
- **Online-only creation (approved PC-03, BR-SYN-010, US-SYN-013):** creating clients, projects, songs and workflows requires connectivity. The controls stay visible and carry an accessible description saying a connection is required. Attempting the action offline shows a clear message. The app never creates a local entity, never queues the creation and never shows a success state for it. Existing synchronized projects and workflows stay fully usable offline, including task completion, notes and time tracking. Exact wording and layout are decided in the design system roadmap phase.
- **Time corrections (approved PC-04):** the entry history shows the original values, every adjustment with a text status (pending, confirmed or conflict, never by color alone) and the effective duration. The overlap confirmation shows the overlapping entry, the overlapping time and the effect on totals before the engineer can accept. A conflicting entry shows its held duration and both proposals. Layout and wording are decided in the design system roadmap phase (ENG-A11Y-021).
- **Compatibility** of the Angular service worker with Angular 22, zoneless, the CSP and PrimeNG is **Unverified** and is validated in roadmap phase 04 (R-04, R-05).

## 5. Multi-tab behavior

- A **sync leader** tab runs the outbox delivery and delta pull. Other tabs write operations to the outbox and read results.
- A **timer owner** tab writes heartbeats. Starting a session is a transaction that checks the session projection, so two tabs cannot both start one.
- Leases and epoch fencing are described in [offline-and-sync.md](offline-and-sync.md), section 13. Web Locks may be used where supported but are never required (ADR-0022).

## 6. Routing and structure

- Feature folders under `apps/web/src/app`: `core/`, `shared/`, `features/<feature>/`. Features are lazy-loaded (ENG-NG-020 to ENG-NG-022).
- Initial features follow the MVP steps: profile, projects, workflow, estimates and guidance, tasks, timer and recovery, sync and conflicts, analytics.
- Route guards only check that a session exists. They do not make entitlement decisions that matter (the backend does).
- Conflict resolution screens are a feature that consumes `sync` conflict records and each module's `ConflictPolicy` (ENG-ARC-008).

## 7. Local persistence responsibilities

| Concern | Owner |
|---|---|
| Opening the right account database; refusing any other | `sync` library via the IndexedDB adapter, after the session is confirmed |
| Atomic entity and outbox writes | IndexedDB adapter, called by the `sync` library |
| Heartbeat and timer events | IndexedDB adapter, called by `time-tracking` |
| Schema versioning and migrations | IndexedDB adapter with the `sync` library's migration plan |
| Quota and persistence monitoring | A core service using the adapter |
| Clearing or retaining a namespace on sign-out | A core service following the user's choice (ADR-0020) |

## 8. Accessibility and branding

- Accessibility is built in from the first screen: keyboard operation, focus management for the recovery prompt and conflict compare, live regions for status, reflow and contrast (ENG-A11Y-001 to ENG-A11Y-020).
- Branding is a theme and content layer and must not change layout, contrast or accessibility (ENG-NG-055). Design system work happens in roadmap phase 07.

## 9. Traceability

Related requirements: REQ-SYN, REQ-TMR, REQ-REC, REQ-CNF. Related features: FEAT-06, FEAT-09, FEAT-11, FEAT-12. Related engineering rules: ENG-NG-001 to ENG-NG-064, ENG-A11Y-004, ENG-A11Y-005, ENG-A11Y-020, ENG-ARC-005, ENG-ARC-009.
