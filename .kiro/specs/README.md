# Feature Specs

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](../../docs/development/constitution.md). Terms are defined in the [glossary](../../docs/product/glossary.md).

Every feature is built from a spec in `.kiro/specs/<feature-name>/` before implementation starts. A spec turns approved product stories into a design and a task list. It does not invent product behavior. If a story is missing or wrong, change `docs/product` first.

## Preconditions

- The stories the spec covers exist in `docs/product/user-stories.md`, with business rules in `docs/product/business-rules.md`.
- The roadmap phase that this feature belongs to has been approved.
- Open items that affect the feature are decided or listed in the spec.

## Files

```
.kiro/specs/<feature-name>/
  requirements.md
  design.md
  tasks.md
```

Feature names are kebab-case and describe the capability, for example `timer-recovery`.

### requirements.md

```markdown
# <Feature> Requirements

Status: draft | approved
Roadmap phase: <number and name>
Owning module: <module>

## Scope
Stories covered: US-..., US-...
Business rules covered: BR-..., BR-...
Enforcement points: EP-... (if any)
Engineering rules that need attention: ENG-...

## Acceptance criteria
Reference the criteria in user-stories.md by story ID. Add criteria only if the story is
refined, and then update user-stories.md in the same pull request.

## Non-goals
What this spec deliberately does not do, including deferred capabilities.

## Open items
Anything undecided, with the roadmap phase that decides it.
```

### design.md

```markdown
# <Feature> Design

## Modules and boundaries
Which libraries, adapters and Angular features are involved. Follow architecture-rules.md.

## Data and ports
Types, events, ports and adapters. Owner ID and version attributes. Configurable data.

## Backend
Authorization, enforcement points, conditional writes, error codes. Access patterns.

## Offline and sync
Local-first behavior, outbox operations, conflict handling.

## Failure modes
What happens on crash, restart, duplicate delivery, stale write, entitlement rejection.

## Rule traceability
A table mapping each BR to the part of the design that satisfies it.

## Accessibility
Keyboard, focus, announcements, contrast, motion for any UI.

## Risks and alternatives
```

### tasks.md

```markdown
# <Feature> Tasks

## Task N: <title>
- Objective:
- Covers: US-..., BR-..., ENG-...
- Implementation notes:
- Tests: <category> tests citing the IDs above
- Demo: what can be shown when this task is done
- Done when: the general definition of done in the constitution
```

Tasks are small, ordered, and each ends in something demonstrable. The first tasks write tests for the pure domain logic. UI tasks come after the logic they depend on.

## Rules for specs

- Cite IDs everywhere. A spec without story and rule IDs is incomplete.
- Prefer a failing test as the first step of a task.
- Do not add dependencies in a spec without approval. List needed ones as open items.
- If the design changes a rule, a default or an approved technology, include an ADR.
- Keep specs current. When the feature changes, update the spec in the same pull request.
