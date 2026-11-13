# Lint fixtures

Deliberately wrong files that prove each lint rule fires. They are not part of the application, are ignored by the root ESLint run, and are not type-checked by `npm run typecheck`.

```
node --test "tools/lint-fixtures/*.test.mjs"
```

`lint-rules.test.mjs` builds the real configuration with `createConfig()` from `eslint.config.mjs`, points it at this folder, and checks:

- every file in the `FIXTURES` list reports the ESLint rules named for it,
- every file in the `CLEAN` list reports nothing,
- every Active rule tagged `lint` in `.kiro/specs/phase-04-scaffold/requirements.md` has at least one fixture. Adding a rule to the Active list without a fixture fails the suite.

The folder has the same shape as the repository (`libs/identity/src`, `apps/web/src/app/features/alpha`, and so on) because the rules are scoped by path. The dependency matrix comes from the real `docs/architecture/domain-modules.md`.

To add a fixture, add the file here and one entry to `FIXTURES`. Keep each fixture to one violation, so the failing rule is unambiguous.
