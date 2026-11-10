# StudioQuest Product Summary

StudioQuest is a standalone, DAW-independent audio engineering productivity application. It is professional first, with subtle RPG-inspired branding that lives in the UI layer only. Code and data models use plain terms.

Detail lives in `docs/product/`. Use these documents as the source of truth and cite story IDs (`US-...`) and business rule IDs (`BR-...`) in specs.

- Vocabulary: `docs/product/glossary.md`
- Vision and non-goals: `docs/product/vision.md`
- Personas: `docs/product/personas.md`
- Features and module ownership: `docs/product/features.md`
- Business rules: `docs/product/business-rules.md`
- User stories and acceptance criteria: `docs/product/user-stories.md`
- Tiers and backend enforcement points: `docs/product/tiers.md`
- MVP scope, dependencies and open items: `docs/product/mvp.md`
- Traceability: `docs/product/traceability.md`

## Core product rules

- Terminology: always "workflow phase" for stages inside a workflow and "roadmap phase" for the development sequence. Never a bare "phase".
- Templates are immutable and versioned. A workflow records its source template ID(s) and version(s). Project-specific changes never modify a template.
- Capability levels: use a template (all tiers), basic adjustments (all tiers), composition and full customization (Pro, Studio), reusable custom templates (Pro up to 25, Studio future). Free gets 0 custom templates.
- Basic adjustments are only: skip tasks, reorder tasks within a workflow phase, override a task time budget, add project notes.
- Entitlements are enforced on the backend. The UI only mirrors them. Over-limit means existing data stays readable and only creation is blocked.
- Offline use of active sessions and data export are never gated.
- Hierarchy: Client, Project, Song, Workflow, Workflow phase, Task. Only the project and its workflow are required. A workflow attaches to a song or to the project, and a project can have both.

## Time and offline rules

- In the MVP, creating clients, projects, songs and workflows requires connectivity. The interface says so and never shows an offline creation as succeeded. Existing synchronized projects and workflows stay usable offline, including task completion, notes and time tracking (BR-SYN-010).
- Automatic merging applies only to independent fields of client, project, song and profile records in a tested mergeable set. Notes, workflow configuration and task state conflicts need explicit resolution (BR-CNF-003, BR-CNF-006).
- Original timer events are immutable. Time corrections are separate, immutable adjustment events with replacement durations, a complete audit history, pending versus confirmed status and explicit overlap confirmation. Concurrent adjustments from the same prior version are preserved and held at the last confirmed duration until the engineer resolves them. Adjustments are never rejected for entitlement reasons (BR-TMR-013 to BR-TMR-016).

- One active timer per user. Timer events (`start`, `pause`, `resume`, `stop`) are append-only with client-generated IDs.
- Each event has a UTC wall-clock timestamp, a monotonic reading, a device ID and a runtime ID. The server receipt timestamp is stored separately.
- A local heartbeat is written to IndexedDB while a timer runs. An interrupted session always shows the recovery prompt. The preselected option is always "keep time up to the last heartbeat". The recovery trigger is configurable (default 12 hours) and changes through an ADR.
- Offline: IndexedDB through `idb`, a custom outbox, idempotent sync, retry with visible status, local schema versioning. No Amplify DataStore.
- Conflicts preserve both versions of notes and workflow edits. The engineer can compare, choose or manually merge. Non-overlapping field changes merge automatically. No silent overwrites and no universal last-writer-wins.

## Estimation, knowledge and analytics

- Estimates are explainable, deterministic, produced from rules stored as data, and tagged with the ruleset version.
- Knowledge content is structured (objective, techniques, step-by-step guidance, explanation, listening criteria, completion criteria, common mistakes, advanced techniques), versioned, level-adaptive and stored separately from workflows.
- Analytics have three measures: time efficiency, workflow consistency, repeated task revisions. Exceeding a budget is "over estimate", never a failure. Analytics are derived from source records with owner-scoped, window-bounded, paginated queries and no unbounded scans. Roll-ups are deferred.

## Module ownership

`identity`, `workflow-engine`, `estimation-engine`, `time-tracking`, `knowledge`, `projects`, `analytics`, `sync`, `entitlements`. Each feature has exactly one owner. Domain libraries never import Angular or AWS packages.

## Deferred (extension points only, never built in the MVP)

Payment provider and checkout, Studio collaboration (seats, team permissions, shared templates), AI integrations, DAW integrations, advanced analytics infrastructure.

## Technical context

Node.js 24 LTS (minimum 24.15.0), Angular 22 (zoneless, signals), TypeScript 6.0.x, Tailwind CSS 4, PrimeNG 22, AWS Amplify Gen 2, npm workspaces, Vitest, Playwright, ESLint with angular-eslint, Prettier, IndexedDB via `idb`, AWS region us-east-2, one AWS account with sandbox, staging and production. `master` is production and `staging` is integration. The repository is private and proprietary, all rights reserved.

## Open items

See the "Open items" section of `docs/product/mvp.md`. The main ones: tier limits are provisional, custom templates are assumed outside the MVP experience, the heartbeat interval and retention behavior are decided in the data modeling roadmap phase, and the Free "core library" content is chosen in the engineering knowledge roadmap phase.
