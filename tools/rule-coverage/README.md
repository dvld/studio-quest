# Rule coverage check

Implements ENG-TST-003. It lists every business rule in `docs/product/business-rules.md` whose Test column includes `unit` or `integration`, and reports the ones that no test file cites by ID.

```
npm run rules                 # warning mode, always exits 0
node tools/rule-coverage/check-rule-coverage.mjs --strict   # exits 1 when a rule is uncited
node --test "tools/rule-coverage/*.test.mjs"
```

Test files are `*.spec.ts` and `*.test.mjs` outside `node_modules`. Test files under `tools/` are not counted, because they use sample IDs.

The check starts as a warning because the product features that carry most rules are not built yet. It becomes an error (`--strict` in CI) before the MVP exit criteria are evaluated, as ENG-TST-003 requires. A citation shows that a test names the rule. It does not show that the test is adequate, which stays a review task.
