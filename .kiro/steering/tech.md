# Technology (summary)

Approved stack. Do not introduce alternatives without approval. Details: `docs/development/constitution.md`.

- Node.js 24 LTS, minimum 24.15.0 (`.nvmrc`, `engines`, `engine-strict`)
- Angular 22, zoneless, signals, standalone components
- TypeScript 6.0.x (Angular 22 requires `>=6.0 <6.1`)
- Tailwind CSS 4, PrimeNG 22
- AWS Amplify Gen 2: Cognito, AppSync / Amplify Data, DynamoDB, Lambda (set `runtime: 24` explicitly), CDK through Amplify
- npm workspaces. No Nx or Turborepo.
- Vitest (unit, integration, component), Playwright (end-to-end)
- ESLint with angular-eslint and typescript-eslint, Prettier
- IndexedDB through `idb` with a custom sync outbox. No Amplify DataStore.
- GitHub Actions for CI. Amplify Hosting builds and deploys.
- AWS region us-east-2, one account: developer sandbox, staging (`staging` branch), production (`master` branch)

Versions at the Phase 00 check: Angular 22.2.x, PrimeNG 22.1.x, Tailwind CSS 4.3.x, Vitest 5.1.x, `@aws-amplify/backend` 1.25.x, `aws-amplify` 6.22.x, angular-eslint 22.6.x, typescript-eslint 8.72.x. Verify real compatibility at scaffold time and pin exact versions with a committed `package-lock.json`.

Packages not yet approved (decide in roadmap phase 04): DOM test environment, coverage provider, IndexedDB test strategy, accessibility engine for Playwright, lint plugins for boundaries, input validation library, dependency update automation.

Deferred, extension points only: payment provider and checkout, Studio collaboration, AI integrations, DAW integrations, advanced analytics infrastructure.
