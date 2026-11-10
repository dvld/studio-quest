# ADR-0002: Use a monorepo with npm workspaces and pure domain libraries

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval

## Context

StudioQuest has an Angular application, an Amplify backend and several domain modules (workflow engine, estimation, time tracking, sync and others). The workflow engine, estimation, time tracking and sync need to be tested independently of Angular and AWS and shared between the browser and the backend. The team is small, and infrastructure complexity should stay low.

## Decision

One repository with npm workspaces: `apps/web` (Angular), `libs/*` (independent TypeScript domain libraries named `@studioquest/<module>`), `amplify` (Amplify Gen 2 backend), `docs` and `.kiro`. Domain libraries never import Angular or AWS-specific packages. Dependencies point one way from apps and backend into libraries. Nx and Turborepo are not introduced at this stage.

## Consequences

- Business logic is testable in isolation and reusable in the browser and Lambda.
- Boundaries need enforcement through ESLint and TypeScript project references (ENG-ARC-001 to ENG-ARC-004).
- Build orchestration is simple but has no caching or task graph. If builds become slow, adopting a build tool needs a new ADR.
- Every module is a package with a README and its own tests.

## Alternatives considered

- **Single Angular project with folders:** boundaries are convention only, and logic tends to leak into components.
- **Nx or Turborepo:** more capability than needed now, and extra tooling to learn and maintain.
- **Multiple repositories:** more overhead for coordination and versioning.

## Related

ENG-ARC-001 to ENG-ARC-004, `docs/development/architecture-rules.md`, features.md module ownership.

## Review trigger

Build or test times become a problem, or a library needs independent publishing.
