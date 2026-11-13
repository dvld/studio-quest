# ADR-0030: Use Valibot for boundary validation
- Status: Accepted
- Date: 2026-11-12
- Deciders: Project owner
- Source: Phase 04 plan approval, decision D-05
## Context
ADR-0018 requires schemas as the single source of truth at system boundaries and defers the package choice to roadmap phase 04. The candidates were Valibot and Zod. The browser bundle size matters because validation runs in the offline outbox path, and the same schemas are used by Lambda handlers.
## Measurement
The same schema was built with each package: a batch of timer events (`start`, `pause`, `resume`, `stop`) with branded IDs, UTC timestamps and monotonic readings. The result was bundled and minified with esbuild. All three variants typecheck under TypeScript 6.0.3 with the repository strict flags. All three are MIT licensed.

| Package | Minified | Gzip |
|---|---|---|
| Valibot 1.5.0 | 5,555 B | 2,008 B |
| Zod (full) | 454,208 B | 93,550 B |
| Zod mini | 21,725 B | 7,425 B |

The figures are for this one schema. They are not a general benchmark.
## Decision
Use Valibot 1.5.0, pinned exactly. Today only `shared-kernel` depends on it. `shared-kernel` provides `parseUnknown(schema, input)`, which returns a `Result` with plain validation issues, so callers handle expected errors without touching the Valibot error types. A library that defines its own schemas (ADR-0018: the owning module owns its schema) declares `valibot` as its own dependency. The architecture checker allows the package name `valibot` and no other runtime package in libraries.
Zod mini is the documented fallback if Valibot proves unsuitable.
## Consequences
- The smallest bundle of the three candidates for the offline path.
- A modular, tree-shakeable API. Contributors need to learn it.
- The dependency policy (ENG-TS-052) is satisfied: pinned, MIT, actively maintained, no install script.
- `tools/arch-check` lists `valibot` as the only approved external runtime package for libraries.
## Alternatives considered
- **Zod (full):** well known, but about 45 times larger for this schema.
- **Zod mini:** about four times larger than Valibot, and a reasonable fallback.
- **Hand-written guards:** rejected in ADR-0018.
## Related
ADR-0018, ENG-TS-012, ENG-TS-052, `libs/shared-kernel/src/validation.ts`.
## Review trigger
A Valibot security issue, loss of maintenance, or a need that Valibot cannot meet.
