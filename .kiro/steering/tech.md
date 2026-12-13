# Technology (summary)

Approved stack. Do not introduce alternatives without approval. Details: `docs/development/constitution.md`.

- Node.js 24 LTS, minimum 24.15.0 (`.nvmrc`, `engines`, `engine-strict`)
- Angular 22, zoneless, signals, standalone components
- TypeScript 6.0.x (Angular 22 requires `>=6.0 <6.1`)
- Tailwind CSS 4, PrimeNG 22 under the PrimeUI Community License (ADR-0032). The license key comes from `PRIMENG_LICENSE_KEY` or the gitignored `apps/web/.env.local`, never from a committed file. CSS layer order: `theme, base, primeui, components, utilities`.
- AWS Amplify Gen 2: Cognito, AppSync / Amplify Data, DynamoDB, Lambda (set `runtime: 24` explicitly), CDK through Amplify
- npm workspaces. No Nx or Turborepo.
- Vitest (unit, integration, component), Playwright (end-to-end)
- ESLint with angular-eslint and typescript-eslint, Prettier
- IndexedDB through `idb` with a custom sync outbox. No Amplify DataStore.
- GitHub Actions for CI. Amplify Hosting builds and deploys.
- AWS region us-east-2, one account: developer sandbox, staging (`staging` branch), production (`master` branch)

Versions at the Phase 00 check: Angular 22.2.x, PrimeNG 22.1.x, Tailwind CSS 4.3.x, Vitest 5.1.x, `@aws-amplify/backend` 1.25.x, `aws-amplify` 6.22.x, angular-eslint 22.6.x, typescript-eslint 8.72.x. Verify real compatibility at scaffold time and pin exact versions with a committed `package-lock.json`.

Approved provisionally: the Angular service worker (`@angular/service-worker`) for the application shell and static assets only, validated in roadmap phase 04 (ADR-0026). Schemas are the single source of truth at boundaries (ADR-0018), using Valibot 1.5.0 (ADR-0030). Domain libraries are consumed as source through workspace packages and path mappings, tested with Vitest and `@vitest/coverage-v8` (ADR-0031). Cognito settings are provisional (ADR-0019).

Packages not yet approved (decide in roadmap phase 04): Lint plugins for boundaries, dependency update automation. IndexedDB through `idb` 8.0.4, one database per user, tested in real browsers (ADR-0036). PrimeNG is used through `shared/ui` wrappers that supply the focus, labelling and tooltip behavior it lacks (ADR-0036). The content security policy is profile P3, generated into `customHttp.yml` (ADR-0037). Approved in M7: Playwright 1.65.0 and axe-core through `@axe-core/playwright` (ADR-0035).

Synchronization uses AppSync GraphQL mutations with a custom outbox. No Amplify DataStore, no real-time subscriptions, no DynamoDB Streams or roll-up infrastructure in the MVP (ADR-0023). Tabs coordinate with BroadcastChannel and IndexedDB leases, and the Web Locks API is optional (ADR-0022).

Deferred, extension points only: payment provider and checkout, Studio collaboration, AI integrations, DAW integrations, advanced analytics infrastructure.
