# ADR-0031: Consume domain libraries as source through workspace packages and path mappings
- Status: Accepted
- Date: 2026-11-12
- Deciders: Project owner
- Source: Phase 04 plan approval, milestone M3
## Context
The ten domain libraries in `libs/*` must be usable by `apps/web`, `amplify` and each other without a separate build step for each library, while keeping boundaries enforceable (ADR-0016) and keeping compile feedback fast.
## Decision
- Each library is an npm workspace package named `@studioquest/<module>`. Its `package.json` `exports` map `.` to `./src/index.ts`. The libraries are consumed as TypeScript source and are not published or prebuilt.
- `tsconfig.base.json` maps `@studioquest/<module>` to `libs/<module>/src/index.ts` through `paths`. Deep paths are not mapped, so deep imports fail to resolve.
- Each library has a composite `tsconfig.json` (`declaration`, `emitDeclarationOnly`, `rootDir src`, `outDir dist`) whose `references` equal its declared workspace dependencies. The root `tsconfig.json` is a solution file that references all ten libraries, and `tsc -b` typechecks them in dependency order and rejects cycles.
- `tools/arch-check` verifies the matrix in `docs/architecture/domain-modules.md` against package manifests, tsconfig references and paths, import statements, forbidden globals and zone.js. It runs in CI.
- `EngineerLevel` (`beginner`, `intermediate`, `pro`) is defined in `shared-kernel`. It is shared vocabulary used by `identity` and `knowledge`, which ADR-0016 does not allow to import each other. ADR-0016 permits small shared types in the kernel, so no matrix change is needed. `domain-modules.md` records it.
- Library tests run in Vitest 5.1.0 with one project per library and the V8 coverage provider `@vitest/coverage-v8` 5.1.0 (version matched to Vitest). Each library has a 90% line, statement and function threshold (ENG-TEST rules).
## Consequences
- No per-library build or watch process. The Angular build and Vitest compile library source directly.
- `emitDeclarationOnly` output in `dist/` is a build artifact, ignored by git, and is used only by `tsc -b`.
- Libraries cannot be published as they are. Publishing would need a build step and an ADR.
- Path mappings and workspace packages must stay in step; the architecture checker reports a mismatch.
## Alternatives considered
- **Prebuilt libraries (`dist` exports):** adds a build graph and slower feedback for no current benefit.
- **Path mappings only, no workspace packages:** the Lambda bundler would need its own resolution, and dependency declarations would not be checkable.
- **Nx or Turborepo:** not approved (technology rule).
## Related
ADR-0016, ENG-ARC-001 to ENG-ARC-004, `docs/architecture/domain-modules.md`.
## Review trigger
The need to publish a library, or a bundler that cannot consume workspace source.
