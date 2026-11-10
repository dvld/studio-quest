# StudioQuest Product Glossary

Status: Phase 01 (roadmap phase), draft for approval.

This glossary is the authoritative vocabulary for all StudioQuest product, architecture and development documents. If a term is used in another document, it must be defined here.

## Naming conventions

- **Code-facing terms are plain.** Code, data models, APIs and documents use the plain terms below. RPG-inspired vocabulary (for example "quest" or "level-up" styling) is a UI-layer concern only and must never appear in domain code, data model names or business rules.
- **"Workflow phase" vs "roadmap phase".** The word "phase" is ambiguous, so it is always qualified:
  - A **workflow phase** is a stage inside a workflow (for example "Gain staging" inside a mixing workflow).
  - A **roadmap phase** is a step in the StudioQuest development sequence (Phase 00, Phase 01, and so on).
  - Bare "phase" is not used in product documents.
- **Module names** (`identity`, `workflow-engine`, `estimation-engine`, `time-tracking`, `knowledge`, `projects`, `analytics`, `sync`, `entitlements`) refer to the domain libraries defined in the architecture. Each feature has exactly one owning module.

## Terms

### People and tiers

**Engineer**
A person using StudioQuest to plan and track audio engineering work.

**Engineer level**
The engineer's self-declared experience level: `beginner`, `intermediate` or `pro`. It drives knowledge depth and is an input to estimation. It is not the same as a subscription tier or a persona. Owned by `identity`.

**Tier**
A subscription level: Free, Pro or Studio. Tiers determine entitlements.

**Entitlement**
A capability or limit granted by a tier (for example "up to 25 custom templates"). Entitlements are configuration data, and they are enforced on the backend. Owned by `entitlements`.

**Capability level**
One of the workflow capability levels (1, 1a, 2, 2a, 3) defined in `tiers.md`. Each level is available to specific tiers.

**Persona**
A representative user profile used for product design: Beginner, Intermediate / home-studio, Pro, Full studio. Personas are a design tool and are not stored in the system.

### Projects and hierarchy

**Client**
An optional person or company the work is done for. Owned by `projects`.

**Project**
The top-level unit of work. A project is required for all work. It may have a client, may have songs, and may exist before its first workflow is added. Owned by `projects`.

**Standalone project**
A project with no client.

**Internal production project**
A project with no client and no songs, used for the engineer's own production work. It uses a project-level workflow.

**Song**
An optional unit within a project. A project may contain zero, one or many songs. Owned by `projects`.

**Collection**
An optional label on a project that describes its release shape: single, EP or album. It is a label, not a required level of the hierarchy.

**Project type**
A label describing the kind of project (for example client project, standalone project, internal production project). It is a label, not a required level of the hierarchy.

**Project-level workflow**
A workflow attached directly to a project (not to a song). Used for work that belongs to the whole project, such as album sequencing, cross-song mastering consistency, or a songless internal production.

**Song workflow**
A workflow attached to a song.

**Project total**
The sum of the estimates and tracked time of all song workflows plus the project-level workflow of one project.

### Workflows

**Template**
A reusable definition of a workflow: its workflow phases, tasks, default time budgets and references to knowledge content. Templates are immutable and versioned. Owned by `workflow-engine`.

**Built-in template**
A professionally designed template provided by StudioQuest. All tiers can use all built-in templates. The MVP includes built-in templates for recording, editing, mixing and mastering.

**Custom template**
A reusable template created by an engineer from a project workflow or from scratch. Subject to tier limits. Saving a custom template creates an immutable version.

**Template version**
An immutable snapshot of a template. Any change to a template creates a new version.

**Workflow**
A concrete, per-project instance of one or more templates. It records the source template ID(s) and version(s) it was created from. Modifying a workflow never modifies its source templates. Owned by `workflow-engine`.

**Composition**
Combining several built-in templates into a single project workflow. Available to Pro and Studio.

**Basic adjustment**
One of the project-specific changes available to every tier: skipping tasks, reordering tasks within a workflow phase, overriding a task's time budget, and adding project notes.

**Full customization**
Adding, removing and reordering workflow phases and tasks in a project workflow, including adding custom tasks. Available to Pro and Studio.

**Workflow phase**
A named stage within a workflow that groups tasks. A workflow phase is part of a workflow instance and is not a separately managed entity.

**Task**
A unit of work within a workflow phase. A task has a time budget, a link to knowledge content, a checklist derived from completion criteria, a state, and an optional review flag.

**Task state**
One of `not started`, `in progress`, `complete` or `skipped`.

**Time budget**
The planned time for a task. The default comes from the estimate. The engineer may override it.

**Checklist**
The list of items an engineer completes to finish a task. It is built from the task's completion criteria.

**Completion criteria**
The conditions that define a finished task, defined in the task's knowledge content.

**Review flag**
A marker on a task meaning "come back to this later". It is independent of task state and may carry a note.

**Revision (task)**
A recorded reopening of a completed task. Revisions feed the "repeated task revisions" analytics measure.

### Time tracking

**Timer**
A running or paused measurement of time spent on one task. Each user has at most one active timer.

**Active timer**
A timer that is running or paused and has not been stopped.

**Timer event**
An append-only record of `start`, `pause`, `resume` or `stop`, plus recovery decisions. Each event has a client-generated ID.

**Time entry**
A period of tracked work on a task, derived from timer events. Owned by `time-tracking`.

**Wall-clock timestamp**
A date and time in UTC from the device clock. It can be changed by the user or the operating system.

**Monotonic clock**
A clock that only moves forward and is not affected by changes to the wall clock. It is only valid within one uninterrupted runtime and does not survive a browser restart.

**Runtime**
One uninterrupted execution of the application (for example one browser session of the app). Each runtime has a runtime ID.

**Device ID**
A stable identifier for a device or browser profile.

**Receipt timestamp**
The time the server received an event. Stored separately from the device wall-clock timestamp and never replaces it.

**Heartbeat**
A local-only "last known alive" wall-clock timestamp written to IndexedDB while a timer runs. It needs no connectivity and makes no server calls. Its interval is configurable (default between 15 and 30 seconds, fixed in the data model roadmap phase). It bounds how much time could be wrong after an interruption.

**Interrupted session**
A timer that was running when the application stopped without a clean shutdown (browser closed, crash, power loss).

**Gap**
For an interrupted session, the time from the last heartbeat to the moment the application is reopened.

**Recovery prompt**
The screen shown whenever an interrupted session is found. It is never skipped or auto-resolved.

**Recovery trigger**
A configurable duration (default 12 hours). When the gap exceeds it, "count time through to now" is not preselected and the engineer must pick an explicit end time or deliberately confirm the full gap. Changing it goes through an ADR and needs no logic changes.

**Recovery decision**
The engineer's choice in the recovery prompt. It is stored as a timer event so it syncs and can be audited.

**Reconciliation**
Comparing device timestamps with receipt timestamps during sync. Large discrepancies are flagged for review and never silently adjusted.

### Estimation

**Estimate**
A recommended time for a task, workflow phase or workflow, produced by the estimation engine. It carries its explanation and the ruleset version used. Owned by `estimation-engine`.

**Ruleset**
A versioned, configurable set of estimation rules stored as data.

**Rule (estimation)**
One entry in a ruleset describing how an input affects an estimate.

**Explanation**
The list of rules and inputs that produced an estimate.

### Knowledge

**Knowledge content**
Structured educational content attached to a task. It has these sections: objective, recommended techniques, step-by-step guidance, educational explanation, listening criteria, completion criteria, common mistakes, and optional advanced techniques. Owned by `knowledge`.

**Content version**
An immutable version of knowledge content. A task keeps the content version it was created with unless the engineer chooses to update.

**Level variant**
A version of a knowledge content section written for one engineer level.

**Level fallback**
The rule for choosing another level's variant when the engineer's level has none.

**Core library**
The subset of knowledge content available to the Free tier.

**Full library**
All knowledge content, available to Pro and Studio.

### Offline and sync

**Offline-first**
The principle that active engineering sessions work without a connection, and data is written locally first.

**Outbox**
The durable local queue of changes waiting to be synchronized. Owned by `sync`.

**Operation**
One change in the outbox. Each operation has an idempotency key.

**Idempotency key**
A client-generated identifier that makes sure a retried operation is applied only once.

**Sync status**
The explicit state of synchronization shown to the engineer: `synced`, `pending`, `syncing`, `failed` or `conflict`.

**Local schema version**
The version number of the local IndexedDB data layout. Migrations never drop unsynchronized outbox entries.

**Optimistic concurrency**
Updates carry the version they were based on. The server rejects an update whose base version is stale, which is how conflicts are detected.

**Conflict**
Two concurrent changes to the same data that cannot be merged automatically.

**Conflict record**
A stored description of a conflict, preserving both versions until the engineer resolves it. Owned by `sync`.

**Resolution**
The engineer's decision on a conflict: choose one version, or manually merge. Compare is always available.

**Non-overlapping change**
Changes to different fields of the same entity. These merge automatically.

**Overlapping change**
Changes to the same field of the same entity. These create a conflict record.

### Analytics

**Time efficiency**
Analytics measure: actual time versus estimate, and time per task type, over time.

**Workflow consistency**
Analytics measure: skipped tasks, order changes and completion rates.

**Repeated task revisions**
Analytics measure: tasks reopened or repeated, and revisions per song.

**Observation**
A neutral analytics statement about the engineer's work (for example "mix revisions are frequent on vocal tasks"). Observations are never labelled as failures.

**Recommendation**
A suggestion attached to an observation.

**Over estimate**
A task or workflow whose actual time exceeds its estimate or time budget. This is a neutral description, not a failure.

**Roll-up**
A pre-aggregated analytics record that avoids scanning raw time entries.

### Data and platform

**Data export**
Producing a copy of all the engineer's data. Never gated by tier. Coordinated by `identity`.

**Data deletion**
Removing the engineer's data. Coordinated by `identity`.

**Extension point**
A designed-in, unimplemented hook for a deferred capability (for example an optional organization ID or an optional external references field).

**Deferred capability**
A capability that is intentionally not built in the MVP: payment provider and checkout, Studio collaboration (seats, team permissions, shared templates), AI integrations, DAW integrations, and advanced analytics infrastructure.

**MVP**
The minimum product that demonstrates the complete experience defined in `mvp.md`.

**Business rule (BR)**
A numbered, testable rule with a stable ID of the form `BR-<AREA>-<NNN>`.

**User story (US)**
A numbered story with a stable ID of the form `US-<AREA>-<NNN>` and Given/When/Then acceptance criteria.

**Requirement (REQ)**
A numbered requirement of the form `REQ-<AREA>` that groups stories.

**ADR**
Architectural decision record. Changes to configurable defaults such as the recovery trigger are recorded as ADRs.

### Entitlement and enforcement terms

**Enforcement point (EP)**
A backend mechanism that enforces a rule regardless of what the client does, identified as `EP-<NAME>` (for example `EP-CNT` for per-user counters). Defined in [tiers.md](tiers.md).

**Admin-set entitlement**
A tier assigned to an engineer by an administrator through a backend mechanism that exists only in development and staging. It is used in the MVP because the payment provider is deferred.

**Offline grace**
The rule that a device which was offline when a downgrade happened may finish its active work. The backend decides at sync time, and timer events are never rejected for entitlement reasons.

**Retention window**
The span of time history an engineer on a given tier can view (Free: 90 days). Whether older data is hidden or purged is an open decision, and until it is decided nothing is deleted by retention.

**Discrepancy limit**
The configurable difference between a device timestamp and a receipt timestamp above which an entry is flagged for review during reconciliation.

**Seat**
A place for an engineer within a Studio account. Seats are deferred.

**Team permissions**
Role-based access for several engineers in a Studio account. Deferred.

**Shared templates**
Templates shared among engineers of a Studio account. Deferred.

**Organization ID**
An optional identifier in the data model that will link records to a Studio account. An extension point and not used in the MVP.

**External references**
An optional field on projects that will hold links to external systems such as DAW sessions. An extension point and not used in the MVP.

### Documentation terms

**Feature (FEAT)**
A product capability defined in [features.md](features.md), identified as `FEAT-<NN>`, with exactly one owning module.

**Foundation story**
A user story for a general sync capability that other stories build on (for example the outbox, retry and sync status). It has no dependency on timers or tasks.

**Scenario story**
A user story that exercises a feature in a particular situation, such as offline use. It depends on the feature and on the foundation stories.

**Owning module**
The single domain module responsible for a feature or business rule.

**Test category**
One of `unit`, `integration` or `e2e`, describing how a rule or story is verified.

**Traceability matrix**
The mapping of requirements to stories, business rules, owning modules and test categories in [traceability.md](traceability.md).

### Engineering terms

**Engineering rule (ENG)**
A numbered rule in the engineering constitution with an ID of the form `ENG-<AREA>-<NNN>` (areas: TS, NG, ARC, BE, TST, SEC, A11Y, DOC, GIT).

**Enforcement tag**
The way an engineering rule is enforced: `lint`, `ci`, `test` or `review`.

**Constitution**
The engineering constitution in `docs/development/constitution.md`: principles, precedence, rule IDs and the standards documents.

**Domain library**
A pure TypeScript package under `libs/*` that implements one module's business logic and imports neither Angular nor AWS-specific packages.

**Port**
An interface a domain library depends on for something outside itself (clock, ID generation, storage, transport). Examples: `Clock`, `IdGenerator`, `OutboxStore`.

**Adapter**
An implementation of a port that talks to real infrastructure (IndexedDB, Amplify, AppSync). Adapters live in `apps/web` and `amplify`.

**Composition root**
The single place where ports are bound to adapters.

**Spec**
A feature specification in `.kiro/specs/<feature>/` made of requirements, design and tasks, citing story, rule and enforcement point IDs.

**Definition of done**
The checklist a change must satisfy before it is complete, defined in the constitution.

**Squash merge**
A merge that combines a branch into a single commit. Used for pull requests into `staging`.

**Promotion**
Merging `staging` into `master` by pull request with a merge commit, which deploys to production.

**Hotfix**
An urgent production fix branched from `master`, merged into `master`, and merged back into `staging`.
