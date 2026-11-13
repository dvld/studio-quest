# @studioquest/web

The StudioQuest Angular application. Angular 22, standalone components, signals, zoneless change detection, strict TypeScript. Conventions: ADR-0029 and `docs/development/angular-conventions.md`.

This is the scaffold from roadmap phase 04, milestone M2. It contains a placeholder page only. Tailwind CSS and PrimeNG arrive in M5, and the application shell in M6.

## Commands

Run from the repository root on Node 24.22.3.

```
npm start             serve at http://localhost:4200 (development configuration)
npm run build         production build into apps/web/dist/web
npm test              unit tests (Vitest and jsdom), single run
```

Or from `apps/web` with the Angular CLI: `npx ng serve`, `npx ng build`, `npx ng test`.

## Layout

```
angular.json  tsconfig*.json     Angular workspace for this application
public/                          static assets
src/main.ts                      bootstrap
src/app/app.ts, app.html         root component
src/app/app.config.ts            providers (zoneless, error listeners, router)
src/app/app.routes.ts            routes (lazy feature routes arrive later)
```

Planned structure (ENG-NG-020): `core/` (shell, theme, errors, adapters), `shared/ui/`, and `features/<feature>/`.

## Notes

- `zone.js` is not installed. Do not add it.
- `tsconfig.json` extends `../../tsconfig.base.json`. Do not weaken the base flags in this project.
- Business logic belongs in `libs/*`, not in components.
