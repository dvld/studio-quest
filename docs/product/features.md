# StudioQuest Feature Definitions and Ownership

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md). Rules are in [business-rules.md](business-rules.md), stories in [user-stories.md](user-stories.md) and tier detail in [tiers.md](tiers.md).

## Ownership rule

Every feature has exactly one owning module. Other modules use a feature only through the owner's interface. Domain modules are pure TypeScript libraries and never import Angular or AWS-specific packages.

## Module responsibilities

| Module | Responsibility |
|---|---|
| `identity` | Engineer profile and engineer level. Coordination of data export and deletion. |
| `workflow-engine` | Template catalog, versioning, composition, project workflow instances, workflow phases, tasks, task state, review flags. |
| `estimation-engine` | Estimation rules (configurable data, ruleset-versioned, explainable) and estimates. |
| `time-tracking` | Timer events, time entries, interrupted-session recovery logic. |
| `knowledge` | Structured educational content. |
| `projects` | Clients, projects, songs, collections. |
| `analytics` | Productivity measures and observations. |
| `sync` | Local persistence, outbox, sync status, conflict detection and conflict records. |
| `entitlements` | Tier limits and capability checks. |

The conflict resolution screens are an application feature. They consume conflict records from `sync`, and each owning module supplies its own compare and merge semantics.

## Feature catalog

| ID | Feature | Owning module | Requirement | Tiers | MVP |
|---|---|---|---|---|---|
| FEAT-01 | Engineer profile and experience levels | `identity` | REQ-PRF | All | Yes |
| FEAT-02 | Built-in workflow templates | `workflow-engine` | REQ-TPL | All | Yes |
| FEAT-03 | Composable and customizable project workflows, reusable custom templates | `workflow-engine` | REQ-WFC, REQ-CTP | Basic adjustments: all. Composition and full customization: Pro, Studio. Custom templates: Pro, Studio. | Composition and customization: Yes. Custom templates: No |
| FEAT-04 | Rules-based project complexity and time estimation | `estimation-engine` | REQ-EST | Basic: Free. Full: Pro, Studio. | Yes |
| FEAT-05 | Guided tasks and educational resources | `knowledge` | REQ-KNW | Core library: Free. Full library: Pro, Studio. | Yes |
| FEAT-06 | Task timers and time tracking | `time-tracking` | REQ-TMR | All | Yes |
| FEAT-07 | Client, project and song management | `projects` | REQ-PRJ | All, with quantity limits | Yes |
| FEAT-08 | Productivity analytics | `analytics` | REQ-ANA | Basic: Free. Full: Pro, Studio. | Yes |
| FEAT-09 | Offline functionality and synchronization | `sync` | REQ-SYN | All, never gated | Yes |
| FEAT-10 | Subscription tiers and entitlements | `entitlements` | REQ-TIER | All | Yes (admin-set, no payments) |
| FEAT-11 | Conflict detection and resolution | `sync` | REQ-CNF | All | Yes |
| FEAT-12 | Interrupted-session recovery | `time-tracking` | REQ-REC | All | Yes |
| FEAT-13 | Task completion, checklists and review flags | `workflow-engine` | REQ-TSK | All | Yes |
| FEAT-14 | Data export and deletion | `identity` | REQ-DAT | All, never gated | No (design constraint) |

FEAT-01 to FEAT-10 are the ten original capabilities. FEAT-11 to FEAT-14 make concerns that cross several capabilities explicit, each with one owner.

## Feature definitions

### FEAT-01 Engineer profile and experience levels
- **Definition:** The engineer creates a profile and selects an engineer level (`beginner`, `intermediate`, `pro`).
- **In scope:** Profile creation and editing, engineer level selection and change.
- **Out of scope:** Team or organization profiles (deferred), public profiles.
- **Owner:** `identity`. **Depends on:** authentication (Cognito). **Used by:** `knowledge` (depth), `estimation-engine` (input).

### FEAT-02 Built-in workflow templates
- **Definition:** A catalog of professionally designed, versioned, immutable templates for recording, editing, mixing and mastering.
- **In scope:** Browsing and selecting templates, template versions, instantiating a project workflow.
- **Out of scope:** Editing built-in templates, marketplace or shared templates (deferred).
- **Owner:** `workflow-engine`. **Depends on:** `projects` (a workflow belongs to a project). **Used by:** estimation, knowledge, time tracking.

### FEAT-03 Composable and customizable project workflows, reusable custom templates
- **Definition:** Three capability levels beyond using a template: basic adjustments (level 1a), composition and full customization (levels 2 and 2a), and reusable custom templates (level 3).
- **In scope:** Combining built-in templates, adding, removing and reordering workflow phases and tasks, saving a custom template as a new immutable version, the custom template limit (Pro: 25).
- **Out of scope:** Shared templates, team permissions and Studio unlimited custom templates (future capability).
- **Owner:** `workflow-engine`. The tier check on capability is `entitlements`, and structure validation is `workflow-engine`.
- **Depends on:** FEAT-02, FEAT-10.
- **Invariant:** Project-specific modifications never modify the original template.

### FEAT-04 Rules-based project complexity and time estimation
- **Definition:** Recommended times for tasks, workflow phases and workflows, produced by configurable rules from the workflow, project attributes and the engineer level. Every estimate carries its explanation and ruleset version.
- **In scope:** Total and per-step estimates, explanations, time budget overrides, ruleset versioning.
- **Out of scope:** Machine-learning or AI-based estimation (deferred, extension point only).
- **Owner:** `estimation-engine`. **Depends on:** FEAT-01, FEAT-02, FEAT-03.

### FEAT-05 Guided tasks and educational resources
- **Definition:** Structured knowledge content per task: objective, recommended techniques, step-by-step guidance, educational explanation, listening criteria, completion criteria, common mistakes and optional advanced techniques, with depth adjusted by engineer level.
- **In scope:** Content model, level variants and fallback, content versioning, offline availability of content for active workflows.
- **Out of scope:** Authoring tools for content, video hosting, AI-generated guidance (deferred).
- **Owner:** `knowledge`. **Depends on:** FEAT-01, FEAT-02. Stored separately from workflows so content can grow without workflow engine changes.

### FEAT-06 Task timers and time tracking
- **Definition:** Append-only timer events on a task, with one active timer per user, two clocks, a local heartbeat, and time entries derived from events. Recorded time can be corrected through separate, immutable adjustment events that replace an entry's effective duration and keep a complete audit history.
- **In scope:** Start, pause, resume, stop, persistence in IndexedDB, reconciliation with the server, time corrections with audit history, pending and confirmed status, and overlap confirmation.
- **Out of scope:** Automatic activity detection, DAW-based tracking (deferred).
- **Owner:** `time-tracking`. **Depends on:** FEAT-13, FEAT-09.

### FEAT-07 Client, project and song management
- **Definition:** The hierarchy Client, Project, Song, Workflow, Workflow phase, Task. Only the project and its workflow are required.
- **In scope:** Standalone projects, client projects, single-song and multi-song projects, EPs, albums, internal production projects, project-level and song workflows, project notes, quantity limits.
- **Out of scope:** Client portals, invoicing, contracts.
- **Owner:** `projects`. **Depends on:** FEAT-01, FEAT-10.
- **Extension points (not implemented):** optional `organizationId`, optional `externalRefs`.

### FEAT-08 Productivity analytics
- **Definition:** Three distinct measures (time efficiency, workflow consistency, repeated task revisions), delivered as neutral observations and recommendations, derived from authoritative source records through owner-scoped, window-bounded, paginated queries. Roll-ups are not part of the MVP, and the analytics contract allows them to be added later.
- **In scope:** Per-measure views, observations, recommendations, tier-based history depth.
- **Out of scope:** Scores that penalize, team roll-ups (deferred), advanced analytics infrastructure (deferred).
- **Owner:** `analytics`. **Depends on:** FEAT-04, FEAT-06, FEAT-13.

### FEAT-09 Offline functionality and synchronization
- **Definition:** Durable local persistence in IndexedDB (via `idb`), an outbox, idempotent synchronization, retry handling, explicit sync status and local schema versioning, over AppSync / Amplify Data. Amplify DataStore is not used.
- **In scope:** Offline timers, task completion, notes and workflow edits for active engineering sessions; sync on reconnect.
- **Out of scope:** Offline creation of clients, projects, songs and workflows in the MVP (see [mvp.md](mvp.md)). Existing synchronized projects and workflows remain usable offline.
- **Owner:** `sync`. **Depends on:** FEAT-01 (authentication).

### FEAT-10 Subscription tiers and entitlements
- **Definition:** Free, Pro and Studio tiers with configurable limits, enforced on the backend.
- **In scope:** Entitlement data, backend enforcement points, over-limit behavior, offline grace at sync time, admin-set tiers in development and staging.
- **Out of scope:** Payment provider, checkout, Studio collaboration, seats, team permissions, shared templates (all deferred).
- **Owner:** `entitlements`. **Depends on:** FEAT-01.
- **Extension point (not implemented):** subscription state read through an interface.

### FEAT-11 Conflict detection and resolution
- **Definition:** Conflicts are detected by optimistic concurrency. Conflicting notes and workflow edits preserve both versions, and the engineer can compare, choose or manually merge. Workflow configuration and task-state conflicts require explicit resolution. Independent changes to fields of client, project, song and profile records merge automatically only where they are safe, cannot violate relationships, ownership or business invariants, and are covered by tests. Other overlapping or unsafe changes create a conflict record. Adjustments to the same time entry based on the same prior version are preserved and held for explicit resolution.
- **In scope:** Conflict records, compare, choose, manual merge, the two-running-timers conflict, concurrent time adjustments.
- **Out of scope:** Real-time collaborative editing.
- **Owner:** `sync` (detection and records). The resolution screens are an application feature that uses each owning module's compare and merge semantics.
- **Depends on:** FEAT-09.

### FEAT-12 Interrupted-session recovery
- **Definition:** A recovery prompt that always appears for an interrupted session, with four options and a configurable recovery trigger (default 12 hours).
- **In scope:** Heartbeat-based gap calculation, options, explicit confirmation rules, recovery decisions stored as events.
- **Out of scope:** Automatic recovery without engineer input.
- **Owner:** `time-tracking`. **Depends on:** FEAT-06.

### FEAT-13 Task completion, checklists and review flags
- **Definition:** Tasks are completed through a checklist built from completion criteria. Tasks can be skipped, reopened (recording a revision) and flagged for later review.
- **In scope:** Task states, checklist, review flags with optional notes, offline completion.
- **Out of scope:** Task assignment to other people (deferred with collaboration).
- **Owner:** `workflow-engine`. **Depends on:** FEAT-02, FEAT-05.

### FEAT-14 Data export and deletion
- **Definition:** Future capability to export or delete all of an engineer's data. The MVP must be designed so that it is possible.
- **In scope in the MVP:** Design constraints only (per-user ownership on every record, per-module export and deletion interfaces).
- **Out of scope in the MVP:** Export and deletion screens and flows.
- **Owner:** `identity` coordinates. Each module provides its own export and deletion through an interface. **Depends on:** all modules.

## Extension points for deferred capabilities

None of these is implemented in the MVP.

| Deferred capability | Extension point |
|---|---|
| Payment provider and checkout | `entitlements` reads a subscription state through an interface |
| Studio collaboration (seats, team permissions, shared templates) | Optional `organizationId` and membership concept in the data model |
| AI integrations | Provider-agnostic interfaces for guidance and estimation |
| DAW integrations | Optional `externalRefs` on projects |
| Advanced analytics infrastructure | Immutable, aggregable event shapes and roll-ups |

## Ownership check

Each feature in the catalog has exactly one owning module: `identity` (FEAT-01, FEAT-14), `workflow-engine` (FEAT-02, FEAT-03, FEAT-13), `estimation-engine` (FEAT-04), `knowledge` (FEAT-05), `time-tracking` (FEAT-06, FEAT-12), `projects` (FEAT-07), `analytics` (FEAT-08), `sync` (FEAT-09, FEAT-11), `entitlements` (FEAT-10).
