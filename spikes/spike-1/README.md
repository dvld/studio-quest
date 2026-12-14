# Spike 1: IndexedDB persistence (throwaway)

Roadmap phase 05, milestone M1. This branch (`spike/phase-05-s1-indexeddb`) is never merged. Findings: `docs/architecture/spikes/spike-1-findings.md`.

Run from this directory on Node 24.22.3:

```
npx tsc -p tsconfig.json                 # compile src/ to dist/
npx playwright test -c playwright.config.ts [file] [-g pattern]
SPIKE_BROWSERS=firefox SPIKE_KILLS=1000 npx playwright test -c playwright.config.ts atomicity
```

- `src/` the stores, write paths, leases, registry, codec and the browser harness (`window.spike`).
- `tests/` Playwright tests. Random inputs come from `fast-check` 4.11.0 with fixed seeds.
- `results/` one JSON record per test and browser. `results/run-1/` holds the first Firefox runs.
- `serve.mjs` serves the harness on port 4410.
