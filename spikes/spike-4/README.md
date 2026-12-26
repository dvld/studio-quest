# Spike 4: conflict detection and resolution (throwaway)

Roadmap phase 05, milestone M5. This branch (`spike/phase-05-s4-conflicts`) is never merged. Findings: `docs/architecture/spikes/spike-4-findings.md`. The server half (a sandbox) was not run, by decision of the owner on 2026-12-25.

From the repository root on Node 24.22.3:

```
npx tsc -p spikes/spike-4/tsconfig.json                                       # type-check
npx vitest run --config spikes/spike-4/vitest.config.mts                      # model tests: sequences, classes, timers, adjustments, entitlement
cd spikes/spike-4 && npx tsc -p tsconfig.build.json                           # build the browser page into dist/
cd spikes/spike-4 && npx playwright test -c playwright.config.ts              # browser tests: compare view, accessibility, restart
```

- `src/domain.ts`, `server.ts`, `device.ts` the entities, a fake server (one version per entity, idempotency), and the device engine (pending operations, conflict records, resolution).
- `src/runner.ts`, `gen.ts` random two-device sequences and the oracle.
- `src/timers.ts` two running timers. `src/adjust.ts` and `src/adjust-sync.spec.ts` corrections in either synchronization order.
- `src/page.ts` and `browser/` the compare view and the harness that keeps two devices and the fake server in IndexedDB.
- `results/` one JSON record per run, and screenshots of the four compare views.

## Manual check of the compare view

```
node spikes/spike-4/browser/serve.mjs
```

Then open `http://localhost:4430/?scenario=note` (also `workflow`, `task`, `project`) in Safari with VoiceOver, and in Chrome and Firefox with the keyboard only. Each address starts a fresh conflict.

Random inputs come from `fast-check` 4.11.0 with fixed seeds.
