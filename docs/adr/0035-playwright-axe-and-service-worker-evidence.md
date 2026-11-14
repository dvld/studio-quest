# ADR-0035: Use Playwright and axe-core for end-to-end and accessibility tests, and record the service worker evidence from Chromium
- Status: Accepted
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 plan approval, decisions D-03 and D-05, milestone M7
## Context
ENG-TST-023 requires an accessibility engine in every end-to-end journey, and ENG-TST-024 requires controlled time and connectivity. Roadmap phase 04 selects the packages. ADR-0026 adopted the Angular service worker provisionally and asks for validation in roadmap phase 04.
## Decision
- **Playwright 1.65.0** (`@playwright/test`, Apache-2.0) runs the end-to-end tests against the production build, served by `tests/e2e/support/serve-dist.mjs`. `playwright-core` is pinned to the same version in the root so one copy is installed (the axe package's peer range would otherwise pull a second one).
- **axe-core through `@axe-core/playwright` 4.14.0** (MPL-2.0) is the accessibility engine. It is a development dependency that is not shipped with the application and is not modified. The owner should confirm the license fit if this changes. It checks the WCAG 2.0, 2.1 and 2.2 level A and AA tags. Automated checks find only part of the possible problems. WCAG 2.2 AA conformance still needs manual testing with assistive technologies and expert review.
- **Browsers:** Chromium on every pull request. Firefox and WebKit on demand with `E2E_BROWSERS` (D-05). The browser binaries are downloaded by `npx playwright install` and are not committed.
- **Waiting:** tests wait for observable state with `expect` and `expect.poll`. `waitForTimeout` is rejected by ESLint (ENG-TST-024). No current test depends on elapsed time. When one does, it uses Playwright's clock.
- **Service worker:** `@angular/service-worker` 22.2.6 stays adopted for the application shell and static assets only. The configuration defines no data groups, and `tools/pwa-check` fails the build if one appears. The update service never reloads without a user action. Registration is immediate and the worker is off in development builds.
## Evidence recorded in M7 (Chromium only)
- The production build registers the worker, which takes control and caches every shell file. The shell, a never-visited route and its lazy page chunk then load with the network off.
- The offline state is announced in a live region and shown as text, and is removed on reconnection.
- The built `ngsw.json` lists only same-origin static files and no data groups.
- axe reports no violations on three pages in both themes. A unit test with a fake worker covers the update prompt, since producing a second real version needs two builds.
- ADR-0026 stays provisional. Firefox and WebKit, the content security policy profiles and the update flow against a real second build are validated in M8.
## Consequences
- A failing end-to-end test uploads its report and traces in CI.
- Developers need the Chromium browser installed to run `npm run e2e`.
- The Angular service worker keeps responses of the shell in the browser cache. A change to what it caches needs a new decision, not a configuration edit.
## Alternatives considered
- **Cypress, or Selenium based tools:** not approved, and weaker clock and offline control.
- **Pa11y or Lighthouse CI as the engine:** narrower than axe inside real journeys.
- **Workbox or a custom service worker:** more code, no current need (ADR-0026).
## Related
ENG-TST-022 to ENG-TST-024, ENG-A11Y-002, ENG-A11Y-009, ENG-A11Y-012, ENG-A11Y-019, ENG-A11Y-020, ENG-NG-063, ADR-0026, R-04, R-05.
## Review trigger
M8 results for Firefox and WebKit, or a change in the axe license or the Playwright support policy.
