# Angular Conventions

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md).

These conventions apply to `apps/web`. The application is a responsive Angular 22 single-page application with PWA capabilities, zoneless change detection, Tailwind CSS 4 and PrimeNG 22. Business logic lives in `libs/*`, never in components.

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution. Rule names refer to angular-eslint and typescript-eslint rules by their documented names. Exact rule availability is confirmed when the lint configuration is created in roadmap phase 04.

## Application model

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-001 | All components, directives and pipes are standalone. No NgModules. | lint | angular-eslint `prefer-standalone` |
| ENG-NG-002 | The application is zoneless: it uses `provideZonelessChangeDetection()` and does not import zone.js. Code never depends on zone-triggered change detection. | ci | Build check that fails if zone.js is imported, plus a zoneless smoke test |
| ENG-NG-003 | Every component uses `ChangeDetectionStrategy.OnPush`. OnPush is the default in Angular 22, so a component either leaves it implicit or states it, and never opts out with `Eager`. | lint | angular-eslint `prefer-on-push-component-change-detection` (reports opting out) |
| ENG-NG-004 | Dependencies are injected with `inject()`, not constructor parameters. | lint | angular-eslint `prefer-inject` |
| ENG-NG-005 | Component inputs, outputs and two-way bindings use the signal APIs (`input()`, `output()`, `model()`). | lint | angular-eslint `prefer-signals` |
| ENG-NG-006 | Templates use built-in control flow (`@if`, `@for`, `@switch`). `@for` always has a `track` expression. | lint | angular-eslint template `prefer-control-flow` |

## State and signals

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-010 | Use signals for state that changes over time and drives the UI. Derived values use `computed()`. | review | Code review |
| ENG-NG-011 | Not every property is a signal. Constants, static configuration and values that never change after creation are plain fields. Do not wrap values in signals without a reason. | review | Code review |
| ENG-NG-012 | `effect()` is for side effects that leave the signal graph (logging, DOM, storage). It never copies state from one signal to another. Use `computed()` or `linkedSignal()` for that. | review | Code review |
| ENG-NG-013 | RxJS is used where a stream is the natural model (event sequences, connectivity changes, debounce). Convert at the edge with `toSignal` or `toObservable`. Subscriptions are never leaked. | review | Code review |
| ENG-NG-014 | State has a clear home. Component-local state stays in the component. Feature state lives in a feature service. App-wide state (current user, sync status, entitlements) lives in `core` services. | review | Code review |
| ENG-NG-015 | Services expose read-only signals and intent methods. They do not expose writable signals. | review | Code review |

## Structure

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-020 | Code is organized by feature under `apps/web/src/app`: `core/` (app-wide services, adapters, guards), `shared/` (reusable UI and utilities with no feature knowledge) and `features/<feature>/`. | review | Code review |
| ENG-NG-021 | Feature routes are lazy-loaded. | review | Code review, bundle inspection |
| ENG-NG-022 | A feature never imports from another feature. Shared code moves to `shared/` or to a library. | lint | ESLint `no-restricted-imports` path patterns |
| ENG-NG-023 | Components split into smart (container) and presentational. Presentational components take inputs, emit outputs and hold no business or data-access logic. | review | Code review |
| ENG-NG-024 | Components contain no business logic. They call feature services, and those services call domain libraries from `libs/*`. Rules such as task transitions, estimation, recovery options and entitlement checks are never reimplemented in a component. | review, lint | Code review, plus ESLint `no-restricted-imports` that blocks adapter and persistence internals in components |
| ENG-NG-025 | Components do not use IndexedDB, `idb`, the Amplify client or `fetch` directly. They go through `core` services and adapters (ENG-ARC-005). | lint | ESLint `no-restricted-imports` scoped to `features/**` and `shared/**` |
| ENG-NG-026 | File naming follows the Angular CLI defaults of the scaffolded version. The exact suffix convention is recorded in an ADR during roadmap phase 04, and then applied consistently. | review | Code review |

## Templates

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-030 | Templates contain no complex expressions and no function calls other than signal reads. Derived values are `computed()` in the component. | lint | Local rule `studioquest/template-signal-reads-only` (allows zero-argument calls on component members, rejects calls with arguments and calls on other objects, allows output handlers); angular-eslint `conditional-complexity` |
| ENG-NG-031 | Accessibility lint rules for templates are enabled as errors (alt text, labels, valid ARIA, keyboard events with click, no autofocus, and so on). | lint | angular-eslint template accessibility rules |
| ENG-NG-032 | Interactive elements are real buttons, links and inputs. Click handlers on non-interactive elements are forbidden. | lint | angular-eslint template `click-events-have-key-events`, `interactive-supports-focus` |

## Forms

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-040 | Forms use typed reactive forms. Validation messages are tied to controls and announced to assistive technology. | review | Code review, accessibility checks |
| ENG-NG-041 | Form validation mirrors domain validation by calling the library. It does not duplicate rules. | review | Code review |

## PrimeNG and Tailwind

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-050 | PrimeNG 22 is the component library. Components used in more than two places, or customized, are wrapped in `shared/ui` so that behavior, theming and accessibility fixes live in one place. | review | Code review |
| ENG-NG-051 | Every PrimeNG component is verified for zoneless compatibility and for accessibility before first use. The result is recorded in the design system documentation. The first verification (overlays, dialogs, tables, form controls) is a Phase 04 scaffold gate. | test, review | Zoneless component test and Playwright check; review |
| ENG-NG-052 | Theming goes through PrimeNG design tokens and CSS variables defined in one place. No `!important`, no overriding PrimeNG internals with deep selectors. | review | Code review |
| ENG-NG-053 | Tailwind CSS 4 utilities are used in templates for layout and spacing. Repeated patterns become components, not `@apply` chains. Colors, spacing and type scale come from theme tokens, not arbitrary values. | review | Code review |
| ENG-NG-054 | The CSS layer order between Tailwind and PrimeNG is defined once in the global stylesheet. It is validated in the Phase 04 spike. | test | Visual and style smoke test |
| ENG-NG-055 | The RPG-inspired branding is a theme and content layer. It must not change layout, contrast, or accessibility. Branding is switchable at the theme level. | review | Code review, accessibility checks |

## Errors, loading and offline

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-NG-060 | Every asynchronous operation exposes loading, success and error states. Errors are never swallowed. Typed backend error codes (ENG-BE-010) map to user-facing messages. | review | Code review, component tests |
| ENG-NG-061 | The sync status (`synced`, `pending`, `syncing`, `failed`, `conflict`) is exposed by a `core` service as a signal and shown in a persistent, accessible place (BR-SYN-005, US-SYN-009). | test | Component test and Playwright |
| ENG-NG-062 | Offline-capable actions write locally first through the sync service (BR-SYN-001). The UI reflects the local result immediately and shows the sync status. | test | Playwright offline journey |
| ENG-NG-063 | The service worker configuration lives in the app and never caches authenticated API responses. Offline data comes from IndexedDB, not the HTTP cache. | review | Code review |
| ENG-NG-064 | Timer elapsed time shown in the UI is derived from timer events through the `time-tracking` library, never counted by a UI interval. The UI may tick to re-render only. | test | Unit test and Playwright |

## Notes

- Angular, PrimeNG and the lint rule names above are current as of the Phase 00 version check (Angular 22.2.x, PrimeNG 22.1.x, angular-eslint 22.6.x). Rule names are re-confirmed against the installed versions in roadmap phase 04.
- Angular CLI file naming defaults can differ between versions, so ENG-NG-026 defers to the scaffolded version rather than assuming one.
