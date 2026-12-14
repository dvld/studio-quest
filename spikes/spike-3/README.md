# Spike 3: interrupted timer recovery (throwaway)

Roadmap phase 05, milestone M2. This branch (`spike/phase-05-s3-timer`) is never merged.

From the repository root on Node 24.22.3:

```
npx tsc -p spikes/spike-3/tsconfig.json
npx vitest run --config spikes/spike-3/vitest.config.mts
SPIKE_RUNS=2000 npx vitest run --config spikes/spike-3/vitest.config.mts property
```

- `src/model.ts` the pure timer model: events, state machine, two clocks, recovery decisions, adoption, suspension detection.
- `src/sim.ts` a simulated device for the generated sequences (true time, wall clock jumps, runtimes, throttled heartbeats, crashes, sleep, a second tab, an engineer).
- `src/adjust.ts` adjustment events: replacement durations, conflicts, overlap checks.
- `browser/` the manual heartbeat and sleep measurement page: `node spikes/spike-3/browser/serve.mjs`, then open http://localhost:4420 in each browser. Results are saved to `results/manual-*.json`.
- `results/` one JSON record per generated run.

Random inputs come from `fast-check` 4.11.0 with fixed seeds.
