# TypeScript Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md).

These standards apply to all TypeScript in the repository: `apps/web`, `libs/*` and `amplify`. TypeScript is pinned to the 6.0.x line, which Angular 22 requires.

Each rule has an ID, an enforcement tag and the tool or check that enforces it. Tags are defined in the constitution. Tools are implemented in roadmap phase 04.

## Compiler configuration

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-001 | `strict` is enabled everywhere. In addition: `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` and `isolatedModules`. The flags are confirmed against Angular 22 and PrimeNG 22 during the scaffold. Any flag that cannot be enabled needs an ADR. | ci | `tsc --noEmit` per project (TypeScript compiler) |
| ENG-TS-002 | One shared `tsconfig.base.json` holds the strict options. Each project extends it and may only add options, never weaken them. | ci | TypeScript compiler, plus a config check script |
| ENG-TS-003 | Libraries are TypeScript project references so that dependency cycles and undeclared dependencies fail the build. | ci | `tsc --build` |

## Types and safety

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-010 | No `any`, explicit or implicit. Use `unknown` and narrow. | lint | ESLint `@typescript-eslint/no-explicit-any`, `no-unsafe-assignment`, `no-unsafe-call`, `no-unsafe-member-access`, `no-unsafe-return` |
| ENG-TS-011 | No non-null assertions (`!`) and no `as` casts that widen or bypass checks. A cast is allowed only at a validated boundary, with a comment. | lint | ESLint `@typescript-eslint/no-non-null-assertion`, `no-unnecessary-type-assertion` |
| ENG-TS-012 | Data from outside the type system (network, IndexedDB, local storage, `JSON.parse`) is `unknown` until validated. Validation lives in the adapter. Validation uses schemas from Valibot, wrapped by `parseUnknown` in `shared-kernel` ([ADR-0030](../adr/0030-valibot-for-boundary-validation.md)). | review | Code review and boundary tests |
| ENG-TS-013 | Expected domain outcomes are returned as result types, not thrown. Exceptions are for programmer errors and unrecoverable states. A result type has a discriminated `ok` / `error` shape with a typed error code. | review | Code review, unit tests on error paths |
| ENG-TS-014 | Unions of states or variants are discriminated unions. `switch` statements over them are exhaustive. | lint | ESLint `@typescript-eslint/switch-exhaustiveness-check` |
| ENG-TS-015 | Prefer string-literal unions over `enum`. | lint | ESLint `no-restricted-syntax` (`TSEnumDeclaration`) |
| ENG-TS-016 | Data is `readonly` by default: readonly properties and arrays, and `as const` for fixed data. Mutation is local and deliberate. | lint, review | ESLint `@typescript-eslint/prefer-readonly` (class members); readonly data structures are checked in review |
| ENG-TS-017 | Identifiers are branded types (`UserId`, `ProjectId`, `TaskId`, `OperationId`, `TemplateVersionId`) so they cannot be mixed up. Branded types and constructors live in `shared-kernel`. | review | Code review and type tests |
| ENG-TS-018 | Floating promises are forbidden. Promises are awaited, returned or explicitly voided with a reason. | lint | ESLint `@typescript-eslint/no-floating-promises`, `no-misused-promises` |
| ENG-TS-019 | Time values have distinct types: `UtcTimestamp` (wall clock, ISO 8601 UTC string at boundaries), `MonotonicMs` (monotonic reading, valid only inside one runtime) and `DurationMs`. A `MonotonicMs` is never compared across runtimes (BR-TMR-004). | review, test | Code review and unit tests for BR-TMR-003, BR-TMR-004 |

## Domain code rules

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-020 | Domain code never reads the clock or generates random IDs directly. No `Date.now()`, `new Date()` with no argument, `performance.now()`, `Math.random()` or `crypto.randomUUID()` in `libs/*` outside the adapter that implements the clock or ID port. | lint | ESLint `no-restricted-properties` and `no-restricted-globals` scoped to `libs/*` |
| ENG-TS-021 | No `console` calls in libraries. Libraries return data or call a logger port. | lint | ESLint `no-console` |
| ENG-TS-022 | Domain logic is pure where possible: same inputs give the same outputs, with side effects behind ports. | review | Code review, unit tests with fake ports |

## Modules, naming and layout

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-030 | Each library has one public entry point, `src/index.ts`. Other code imports only from the package name (`@studioquest/<module>`) and never from deep paths. | lint | ESLint `no-restricted-imports` with deep-path patterns |
| ENG-TS-031 | No default exports in libraries. | lint | ESLint `no-restricted-exports` (`restrictDefaultExports`) |
| ENG-TS-032 | Use `import type` for type-only imports. | lint | ESLint `@typescript-eslint/consistent-type-imports` |
| ENG-TS-033 | Naming: `PascalCase` for types and classes, `camelCase` for values and functions, `UPPER_SNAKE_CASE` only for true constants, `kebab-case` file names, no `I` prefix on interfaces, boolean names start with `is`, `has`, `can` or `should`. | lint | ESLint `@typescript-eslint/naming-convention` |
| ENG-TS-034 | One concept per file. A file over about 300 lines is a signal to split it. | review | Code review |
| ENG-TS-035 | Identifiers and names in code use the plain terms from the glossary. RPG vocabulary stays in the UI layer. | review | Code review |

## Comments and documentation in code

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-040 | Public APIs of libraries have TSDoc. Comments explain why, not what. | review | Code review |
| ENG-TS-041 | Code that implements a business rule cites its ID in a short comment or in the test name, for example `BR-REC-006`. | review | Code review, and the rule coverage check in tests |
| ENG-TS-042 | No commented-out code. No `TODO` without an issue reference. | lint | ESLint `no-warning-comments` rejects `TODO` and `FIXME` comments. A referenced TODO needs an `eslint-disable-next-line no-warning-comments -- <issue>` comment, because the rule cannot read a reference |

## Formatting and dependencies

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-TS-050 | Prettier is the only authority on formatting. ESLint does not enforce style. | ci | `prettier --check` |
| ENG-TS-051 | Dependencies are pinned to exact versions, and `package-lock.json` is committed. Install in CI with `npm ci`. | ci | `.npmrc` with `save-exact=true`, `npm ci`, lockfile diff check |
| ENG-TS-052 | A new dependency needs a reason in the PR, a check that the name is the intended package (no typosquats), a license check (must be compatible with proprietary use) and a size and maintenance check. Libraries under `libs/*` must not add Angular or AWS packages (ENG-ARC-002). | review | Code review |
| ENG-TS-053 | Only technologies in the approved list are used. A new framework or component library needs approval first. | review | Code review |
| ENG-TS-054 | `engines` in the root `package.json` requires Node `>=24.15.0`, `.nvmrc` pins Node 24, and `engine-strict=true` is set in `.npmrc`. | ci | `npm ci` fails on the wrong Node version |

## Notes

- Strict flags are written down now so that the scaffold starts strict. Whether every flag works with the generated Angular 22 project is verified in roadmap phase 04, not assumed. Typescript-eslint 8.72.x and angular-eslint 22.6.x both declare support for the TypeScript 6.0 and Angular 22 line, which was checked in the package metadata. Running them against this repository is a Phase 04 task.
- Validation of untrusted input needs a mechanism. Hand-written type guards, or a schema library, are both options. The choice is an ADR in roadmap phase 03, and no library is approved until then.
