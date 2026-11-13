# ADR-0029: Adopt the Angular 22 CLI defaults for naming and project setup

- Status: Accepted
- Date: 2026-11-12
- Deciders: Project owner
- Source: Phase 04 milestone M2 (ENG-NG-026)

## Context

ENG-NG-026 leaves the file naming convention to the version scaffolded in roadmap phase 04. The Angular 22.2.7 CLI offers two file naming style guides, and its generated project has its own TypeScript settings and test runner. The project also has stricter TypeScript requirements (ENG-TS-001) and a zoneless architecture (ADR-0004).

## Decision

- **File naming:** the `2025` style guide, which is the CLI default. The root component is `app.ts` with `app.html`, and the class is `App`. Related files use the same short form (`app.config.ts`, `app.routes.ts`, `app.spec.ts`). The component selector prefix is `app`. The older `*.component.ts` style is not used.
- **Zoneless:** the application is zoneless. Angular 22 is zoneless by default, and the generated project loads no `zone.js`. `provideZonelessChangeDetection()` is still exported as public API and is kept in `app.config.ts` so the intent stays visible and a changed default cannot silently reintroduce zones. `zone.js` is not installed.
- **Angular workspace location:** `angular.json` lives in `apps/web`, so the Angular CLI runs from that directory through the npm workspace scripts. Build output goes to `apps/web/dist`, which is ignored by git. CLI analytics are disabled.
- **TypeScript:** `apps/web/tsconfig.json` extends the repository `tsconfig.base.json`, which carries every ENG-TS-001 flag, and adds only Angular-specific options (DOM libraries, `module: preserve`, decorators, `strictTemplates`). It does not weaken the base. The CLI-generated settings are otherwise replaced by the base.
- **Imports:** type-only imports use `import type` or inline `type` modifiers (`verbatimModuleSyntax`).
- **Unit tests:** the `@angular/build:unit-test` builder with Vitest and jsdom, run once (`--watch=false`) in scripts and CI.
- **Components:** standalone with `ChangeDetectionStrategy.OnPush` (ENG-NG-001, ENG-NG-003).

## Consequences

- Short file names and a smaller diff against future Angular scaffolds.
- The first evidence for R-01 exists: the application, with every ENG-TS-001 flag on, passes a production build and unit tests. R-01 stays **Unverified** until the same holds with PrimeNG 22 and the validation components (milestone M8).
- `zone.js` is absent, but Angular's own code still references `Zone.current` behind a runtime check. A check that fails on "zone.js" must look at dependencies and imports, not at strings in the bundle (ENG-NG-002).

## Alternatives considered

- **The `2016` style guide:** longer names, no benefit for a new project.
- **Keeping `angular.json` at the repository root:** workable, but it mixes the application configuration with the workspace root and the libraries.

## Related

ENG-NG-001 to ENG-NG-006, ENG-NG-026, ENG-TS-001, ADR-0004, R-01.

## Review trigger

A change to the Angular CLI defaults, or evidence that the setup blocks a library in `libs/*`.
