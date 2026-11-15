# Documentation Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md).

Documentation is part of the work, not a follow-up. The goal is a small set of accurate documents that agents and developers can trust. Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Where things live

| Kind | Location | Purpose |
|---|---|---|
| Product definition | `docs/product/` | Vision, personas, features, stories, rules, tiers, MVP, traceability, glossary |
| Engineering rules | `docs/development/` | This constitution and its detail documents |
| Architecture | `docs/architecture/` | System overview, data model, diagrams (created in roadmap phases 03 and 06) |
| Decisions | `docs/adr/` | Architectural decision records |
| Feature specs | `.kiro/specs/<feature>/` | `requirements.md`, `design.md`, `tasks.md` per feature |
| Steering | `.kiro/steering/` | Short rules loaded into Kiro sessions |
| Library docs | `libs/<module>/README.md` | One README per library |
| App and backend docs | `apps/web/README.md`, `amplify/README.md` | How to run, test and deploy |

## Rules

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-DOC-001 | Documents are written in English, in clear and professional language, and use the terms in the glossary. Bare "phase" is not used (see the glossary). | review, ci | Terminology check in the documentation checker (`tools/docs-check`); code review |
| ENG-DOC-002 | Every library has a `README.md` with its purpose, the module it implements, its public API, its ports, how to run its tests, and the business rules it implements. | review | Code review |
| ENG-DOC-003 | Public APIs of libraries have TSDoc (ENG-TS-040). | review | Code review |
| ENG-DOC-004 | Every feature has a spec in `.kiro/specs/<feature>/` before implementation starts. The spec cites the stories, business rules and enforcement points it implements. | review | Code review; spec template |
| ENG-DOC-005 | A change to a product behavior updates the product documents in the same pull request: the story, the business rule, `tiers.md` if a limit or capability changes, and `traceability.md`. IDs are never reused or renumbered. | review | Code review |
| ENG-DOC-006 | The traceability checks (every requirement has a story, every story cites a rule, every rule has an owner and a test category and is cited, MVP stories depend only on MVP stories, no dependency cycles) are re-verified whenever stories, rules, features or dependencies change, by running `node tools/docs-check/check-docs.mjs`. The checker is dependency-free, exists from roadmap phase 03, and is added to the CI workflow in roadmap phase 04. It also checks feature ownership, the engineering rule tables, the ADR log and the generated sections. See `tools/docs-check/README.md`. | ci | `node tools/docs-check/check-docs.mjs` (run locally now, wired into `ci.yml` in roadmap phase 04) |
| ENG-DOC-007 | Architectural decisions are recorded as ADRs (see `docs/adr/README.md`). A decision that changes an engineering rule, a configurable default or an approved technology needs an ADR. | review | Code review |
| ENG-DOC-008 | Diagrams are written as Mermaid in Markdown so they are reviewable as text. | review | Code review |
| ENG-DOC-009 | Documents do not contain secrets, real user data or real client data. | ci, review | The secret scan (`tools/secret-scan`); code review |
| ENG-DOC-010 | Links between documents are relative and must resolve. | ci | Link check in the documentation checker (`tools/docs-check`) |
| ENG-DOC-011 | A document has a status line (draft, approved, superseded) and links to its parent or index. Approved documents change through a pull request. | review | Code review |
| ENG-DOC-012 | Steering files are short and link to the full documents. They do not copy detail from them (ENG-DOC-013). | review | Code review |
| ENG-DOC-013 | There is one source of truth for each fact. Other documents link to it. | review | Code review |
| ENG-DOC-014 | Open items are listed in the document they affect, with the roadmap phase that decides them, and are removed when decided. Decisions that stay are recorded in an ADR. | review | Code review |
| ENG-DOC-015 | Test names cite rule or story IDs (ENG-TST-002), so documentation and tests stay connected. | review | Code review |

## Pull request documentation checklist

- [ ] Product documents updated if behavior changed (story, rule, tiers, traceability).
- [ ] Spec updated or created if the change is a feature.
- [ ] Library README updated if the public API or ports changed.
- [ ] ADR added if a rule, default or technology changed.
- [ ] Links resolve and terms match the glossary.
- [ ] `node tools/docs-check/check-docs.mjs --write` has been run when product or development documents changed, and it passes.

## Spec template (summary)

The full template is in `.kiro/specs/README.md`. A spec has three files:

- `requirements.md`: the stories (`US-*`) and rules (`BR-*`) it covers, acceptance criteria copied by reference, and non-goals.
- `design.md`: the modules involved, ports, data shapes, enforcement points (`EP-*`), failure modes and how the design satisfies the rules.
- `tasks.md`: small tasks, each stating its objective, the rules and stories it covers, the tests that prove it, and what can be demonstrated.

A spec cannot start unless the stories it covers exist in `docs/product/user-stories.md`.
