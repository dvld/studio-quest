# ADR-0026: Use the Angular service worker provisionally for application-shell and static-asset caching only

- Status: Accepted (provisional: compatibility is validated in roadmap phase 04)
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D13

## Context

The application is a responsive Angular single-page application with PWA capabilities. A service worker is needed so the application shell loads offline. Application data is stored in IndexedDB and synchronized by the sync engine, so the service worker must not become a second data cache.

## Decision

- The Angular service worker (`@angular/service-worker`, a first-party package of the Angular family) is adopted **provisionally** for caching the **application shell and static assets only**.
- The service worker never caches authenticated API responses or any user data (ENG-NG-063, ENG-SEC-035). Offline data comes from IndexedDB.
- Updates use an explicit "update available" prompt that the user can accept at a safe moment, never in the middle of an active timer session without warning.
- Compatibility with Angular 22, zoneless change detection, the planned Content Security Policy and PrimeNG is validated in roadmap phase 04. If it fails, a custom service worker or another approach needs a new ADR.
- The package is added in roadmap phase 04 with exact version pinning, and nothing is installed in this roadmap phase.

## Consequences

- A tested, maintained approach for the shell and static assets, with configuration instead of custom code.
- Some control is given up compared to a custom worker.
- Offline behavior of the shell and of the data layer are tested separately.

## Alternatives considered

- **A custom service worker:** more code and risk.
- **No service worker:** the application would not load offline.

## Related

ENG-NG-063, ENG-SEC-033, ENG-SEC-035, ENG-A11Y-020, `docs/architecture/frontend-architecture.md`, risks R-04, R-05.

## Review trigger

Roadmap phase 04 compatibility results.
