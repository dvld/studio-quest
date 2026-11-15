# End-to-end tests

Playwright tests that run against the production build, served by `support/serve-dist.mjs`. They cover the shell, keyboard operation, accessibility (axe, WCAG 2.2 AA tags), reflow, reduced motion, the cascade layer order, and the service worker. See [ADR-0035](../../docs/adr/0035-playwright-axe-and-service-worker-evidence.md).

```
npx playwright install chromium   # once per machine, the browser is not committed
npm run build                     # the tests serve apps/web/dist
npm run e2e                       # Chromium
E2E_BROWSERS=chromium,firefox,webkit npm run e2e   # other browsers, on demand
CI=1 npm run e2e                  # also writes playwright-report/ at the repository root
```

The suite needs the PrimeNG license key in the build, in `apps/web/.env.local` locally and in the `PRIMENG_LICENSE_KEY` repository variable in CI. Without it PrimeNG adds a banner whose inline styles the content security policy blocks, so the run stops early with a message (ADR-0037).

Rules for new tests:

- Test names cite the rule or story ID (`ENG-A11Y-019: ...`).
- Wait for observable state with `expect` or `expect.poll`. `waitForTimeout` is rejected by ESLint (ENG-TST-024). Use Playwright's clock for time and `context.setOffline` for connectivity.
- Each journey that shows a main screen includes an axe check on it (ENG-TST-023).
- Use synthetic data only.
- Keep the journeys few. A new journey needs a reason (ENG-TST-022).

`tools/render-icons.mjs` regenerates the application icons with the same Chromium. Run it only when the icon design changes.
