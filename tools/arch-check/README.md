# Architecture checker

Dependency-free checker for the library boundaries in [ADR-0016](../../docs/adr/0016-library-dependency-matrix.md) and [ADR-0031](../../docs/adr/0031-source-only-workspace-libraries.md). It runs with plain `node`, so CI needs no install step for it.

```
node tools/arch-check/check-architecture.mjs [repo-root]
npm run arch
npm run test:tools
```

The dependency matrix is read from the table in `docs/architecture/domain-modules.md`. There is no second copy to keep in step.

## What it checks

| Code | Meaning |
|---|---|
| `IMPORT_DEEP` | A deep import such as `@studioquest/x/src/y`, or the app reaching into `libs/` by relative path |
| `IMPORT_NOT_ALLOWED` | A library imports a library the matrix does not allow |
| `IMPORT_ESCAPE` | A relative import leaves the library `src` folder |
| `IMPORT_FORBIDDEN` | An import of Angular, AWS, `idb`, Node built-ins or any unapproved package, or `vitest` outside `*.spec.ts` |
| `DEP_NOT_ALLOWED` | A `package.json` workspace dependency the matrix does not allow |
| `DEP_EXTERNAL` | A runtime dependency other than the approved `valibot` |
| `REF_MISMATCH` | tsconfig references differ from declared workspace dependencies, or the root solution file is incomplete |
| `TSCONFIG_WEAKENED` | A required strict flag is missing or weakened, or a library is not `composite` |
| `PATHS_MISMATCH` | `paths` in `tsconfig.base.json` do not map exactly the matrix libraries to `src/index.ts` |
| `FORBIDDEN_GLOBAL` | `Date.now()`, `new Date()`, `performance.now()`, `Math.random()`, `crypto.randomUUID()`, `console`, or browser storage and window globals in library source |
| `CYCLE` | A dependency cycle between libraries |
| `ZONEJS` | zone.js imported, declared or configured in the app |
| `LIB_UNKNOWN`, `FILE_MISSING`, `JSON_INVALID`, `PACKAGE_NAME`, `MATRIX_INVALID` | Structure problems |

Comments and string contents are ignored when scanning. Spec files are exempt from the forbidden globals rule.

## Limits

This is a text scanner, not a parser. It does not follow `export * from` chains or evaluate computed specifiers, and it does not read regular expression literals. The ESLint boundary rules added in a later milestone cover the same ground inside the editor.
