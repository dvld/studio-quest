# Engineering Constitution (summary)

Full text: `docs/development/constitution.md`. Detail documents are in `docs/development/`. Decisions are in `docs/adr/`.

## Precedence

Security and data protection, then correctness and data integrity, then accessibility, then maintainability, then speed. Resolve conflicts with an ADR.

## How to work

- Work from a spec in `.kiro/specs/<feature>/` that cites stories (`US-*`), business rules (`BR-*`) and enforcement points (`EP-*`). Do not start a feature whose stories are missing from `docs/product/user-stories.md`.
- Engineering rules have IDs `ENG-<AREA>-<NNN>` and a tag: `lint`, `ci`, `test` or `review`.
- Test names include the rule or story ID.
- Business logic lives in `libs/*`, never in components, Lambda handlers or resolvers.
- Domain libraries never import Angular or AWS packages and never read the clock or generate IDs directly. Use ports.
- Authorization and entitlements are enforced on the backend. The UI only mirrors them.
- Offline-first: write locally first, never overwrite silently, never drop unsynchronized data.
- Use the terms in `docs/product/glossary.md`. Always "workflow phase" or "roadmap phase", never a bare "phase". RPG vocabulary is UI-layer only.
- Strict TypeScript. No `any`, no non-null assertions, result types for expected domain errors.
- Accessibility is part of done. Target WCAG 2.2 AA. Full conformance needs manual testing with assistive technologies and expert review.
- No new framework, component library or dependency without approval. Pin exact versions.
- Record significant decisions as ADRs.
- After changing anything in `docs/product`, `docs/development` or `docs/adr`, run `node tools/docs-check/check-docs.mjs --write` and fix failures. It checks requirements, stories, rules, feature ownership, dependencies, terminology, links, ADRs, and rewrites generated tables.

## Do not, without approval from the user

- Scaffold Angular, install dependencies, create `package.json`, or provision AWS resources before the roadmap phase is approved.
- Commit or push. When asked, stage files by name, flag possible secrets, never skip hooks, never force-push protected branches.
- Implement deferred capabilities: payment provider and checkout, Studio collaboration, AI integrations, DAW integrations, advanced analytics infrastructure.

## Definition of done

Spec cited, standards followed and CI green, tests with IDs, logic in libraries, backend enforcement where relevant, accessibility checklist, docs and ADRs updated, no secrets or unapproved dependencies, PR checklists completed.
