# StudioQuest Subscription Tiers

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md). Rules are in [business-rules.md](business-rules.md).

All limits in this document are **provisional**. They are written as entitlement-ready configuration data (see "Entitlement configuration") so they can change without code changes. There are no prices, billing details or payment provider decisions in this document, because the payment provider and checkout are deferred.

## Tiers

| Tier | Intended for | Persona |
|---|---|---|
| Free | Learning and light use | Beginner |
| Pro | Regular and professional use by one engineer | Intermediate / home-studio, Pro |
| Studio | Studios (single-user behavior in the MVP, team features planned and deferred) | Full studio |

## Workflow capability levels

| Level | Capability | Free | Pro | Studio |
|---|---|---|---|---|
| 1 | Use professionally designed built-in templates (recording, editing, mixing, mastering) | Yes | Yes | Yes |
| 1a | Basic project-specific adjustments: skip tasks, reorder tasks within a workflow phase, override a task's time budget, add project notes | Yes | Yes | Yes |
| 2 | Combine built-in templates into a project workflow (composition) | No | Yes | Yes |
| 2a | Full customization: add, remove and reorder workflow phases and tasks, including custom tasks | No | Yes | Yes |
| 3 | Create, save and reuse custom templates | 0 | Up to 25 | Unlimited (future capability) |

Rules for all levels:
- A project workflow records the source template ID(s) and version(s).
- Project-specific modifications never modify the original template (BR-TPL-004).
- Editing a custom template creates a new version, and existing projects keep their original version (BR-CTP-002, BR-CTP-003).
- Custom templates (level 3) are not part of the MVP experience. The limits and enforcement are fixed now so the data model is ready.

## Tier matrix

| Capability | Free | Pro | Studio |
|---|---|---|---|
| Built-in templates | All | All | All |
| Basic adjustments (level 1a) | Yes | Yes | Yes |
| Composition (level 2) | No | Yes | Yes |
| Full customization (level 2a) | No | Yes | Yes |
| Custom templates (level 3) | 0 | Up to 25 | Unlimited (future capability) |
| Active projects | 3 | Unlimited | Unlimited |
| Clients | 3 | Unlimited | Unlimited |
| Time estimates | Basic (total time) | Full, per-step with explanations | Full, per-step with explanations |
| Educational resources | Core library | Full library | Full library |
| Analytics | Last 30 days, basic totals | Full history and trends | Full (team roll-ups deferred) |
| Time history retention | 90 days | Unlimited | Unlimited |
| Task timers and time tracking | Yes | Yes | Yes |
| Time corrections (adjustment events, never gated) | Yes | Yes | Yes |
| Interrupted-session recovery | Yes | Yes | Yes |
| Offline use of active sessions (never gated) | Yes | Yes | Yes |
| Data export (never gated) | Yes | Yes | Yes |
| Seats | 1 | 1 | Provisional, planned, deferred |
| Team permissions | No | No | Planned, deferred |
| Shared templates | No | No | Planned, deferred |
| Collaboration | No | No | Planned, deferred |

Studio collaboration, seats, team permissions and shared templates are **planned, deferred**. They are not implemented in the MVP. In the MVP the Studio tier behaves like Pro for a single user (BR-ENT-011).

## Behavior rules

- **Over-limit:** existing data stays readable. Only creation of new items is blocked (BR-ENT-003).
- **Downgrade:** the same rule applies. Existing custom templates, projects and clients remain readable and usable (BR-CTP-005).
- **Offline grace:** entitlement is decided by the backend at sync time. A device that was offline after a downgrade may finish active work, and the backend decides when it synchronizes. Timer events are never rejected for entitlement reasons (BR-ENT-005, BR-ENT-006).
- **Never gated:** offline use of active sessions, time corrections and data export (BR-ENT-006, BR-TMR-013).
- **MVP tier assignment:** an admin-set backend entitlement in development and staging only. No payment provider and no checkout (BR-ENT-007).

## Backend enforcement points

Every gated capability names its backend enforcement point. The UI mirrors entitlements for usability, but the UI is never the enforcement (BR-ENT-001). The mechanisms below are product-level definitions, and the exact implementation is fixed in the data model and backend design.

| ID | Enforcement point | What it does |
|---|---|---|
| EP-AUTH | Amplify Data authorization rules | Owner-based access through Cognito identity. Used for all per-user data. |
| EP-ENT | Lambda entitlement check | Reads the engineer's entitlement record and decides whether a capability is allowed. Reads limits from configuration data. |
| EP-WFV | Backend workflow-write validation | Rejects workflow writes whose structural change exceeds the tier, and rejects any write that would alter a template version. |
| EP-CNT | Conditional write against a per-user counter | Enforces quantity limits (projects, clients, custom templates) atomically. |
| EP-VER | Conditional write on a version attribute | Optimistic concurrency. Rejects stale updates so conflicts are detected. |
| EP-IDM | Conditional write on an idempotency key | Applies a repeated operation only once. |
| EP-TMR | Single active timer check | Rejects a second active timer for one user. |
| EP-EST | Estimate delivery filter | Delivers per-step estimate detail and the full ruleset only to entitled tiers. |
| EP-KNW | Knowledge delivery filter | Delivers only the core library to Free. |
| EP-ANA | Analytics query range limit | Limits analytics queries and time history views to the tier's window. |

### Gated capability to enforcement point

| Gated capability | Enforcement point(s) | Rules |
|---|---|---|
| Composition (level 2) | EP-ENT, EP-WFV | BR-WFC-001, BR-WFC-003, BR-WFC-005 |
| Full customization (level 2a) | EP-WFV | BR-WFC-004, BR-WFC-005 |
| Basic adjustments scope on Free | EP-WFV | BR-WFC-002 |
| Custom templates (level 3) | EP-CNT | BR-CTP-001, BR-CTP-004 |
| Active projects limit | EP-CNT | BR-ENT-008 |
| Clients limit | EP-CNT | BR-ENT-009 |
| Estimate detail (basic vs full) | EP-EST | BR-EST-006 |
| Educational library (core vs full) | EP-KNW | BR-KNW-006 |
| Analytics depth and window | EP-ANA | BR-ANA-005 |
| Time history retention | EP-ANA | BR-ENT-010 |
| Studio collaboration, seats, team permissions, shared templates | EP-ENT (no capability is granted in the MVP) | BR-ENT-011 |
| Studio unlimited custom templates | EP-ENT (not granted in the MVP) | BR-CTP-006 |
| Tier assignment (development and staging) | EP-ENT, EP-AUTH | BR-ENT-007 |

Ungated by design, with the enforcement that keeps them reliable:

| Capability | Enforcement | Rules |
|---|---|---|
| Offline use of active sessions | Timer events are never rejected for entitlement reasons (EP-ENT) | BR-ENT-006 |
| Data export | EP-AUTH only | BR-DAT-001 |
| Time corrections | Adjustment events are never rejected for entitlement reasons (EP-ENT) | BR-TMR-013 |
| One active timer per user (not tier-dependent) | EP-TMR | BR-TMR-001 |

## Entitlement configuration

Entitlement limits are configuration data keyed by tier. The values are **provisional**.

| Key | Free | Pro | Studio | Status |
|---|---|---|---|---|
| `workflow.composition` | false | true | true | provisional |
| `workflow.fullCustomization` | false | true | true | provisional |
| `templates.custom.max` | 0 | 25 | unlimited (future) | Free and Pro fixed, Studio future |
| `projects.active.max` | 3 | unlimited | unlimited | provisional |
| `clients.max` | 3 | unlimited | unlimited | provisional |
| `history.retentionDays` | 90 | unlimited | unlimited | provisional |
| `estimates.detail` | `basic` | `full` | `full` | provisional |
| `analytics.windowDays` | 30 | unlimited | unlimited | provisional |
| `analytics.depth` | `basic` | `full` | `full` | provisional |
| `knowledge.library` | `core` | `full` | `full` | provisional |
| `seats.max` | 1 | 1 | deferred | provisional, deferred |
| `collaboration.enabled` | false | false | false (planned) | deferred |

Notes for the data model roadmap phase:
- Free-tier history retention and the analytics window must be implemented with access patterns and TTL or index-based approaches, not table scans (BR-ANA-004, BR-ENT-010).
- Whether data older than the retention window is hidden or purged is an open item. Until it is decided, no data is deleted by retention.
- Per-user counters for projects, clients and custom templates need a decision on how archived or deleted items count.
- Estimation is computed locally so it works offline. EP-EST therefore controls which ruleset detail is delivered to the client. The exact mechanism is decided in the data model roadmap phase.

## Deferred tier capabilities

| Deferred | Extension point |
|---|---|
| Payment provider and checkout | Entitlements read a subscription state through an interface |
| Studio collaboration, seats, team permissions, shared templates | Optional `organizationId` and membership concept in the data model |
