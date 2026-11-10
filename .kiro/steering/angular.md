---
inclusion: fileMatch
fileMatchPattern: 'apps/web/**'
---

# Angular Conventions (summary)

Full rules: `docs/development/angular-conventions.md` and `docs/development/accessibility-standards.md`.

- Standalone components only, zoneless (`provideZonelessChangeDetection()`, no zone.js), `OnPush` everywhere, `inject()` instead of constructor injection.
- Signal APIs for inputs, outputs and models. Signals for changing UI state and `computed()` for derived values. Not every property needs a signal. `effect()` is for side effects only, never for copying state between signals. RxJS only where a stream is natural.
- Built-in control flow (`@if`, `@for` with `track`). No complex expressions or function calls other than signal reads in templates.
- Feature folders under `apps/web/src/app`: `core/`, `shared/`, `features/<feature>/`. Lazy routes. Features never import from other features.
- Smart and presentational components. No business logic in components. Call feature services, which call `@studioquest/*` libraries.
- Components never use IndexedDB, `idb`, the Amplify client or `fetch` directly. Use `core` services and adapters.
- Typed reactive forms. Validation calls the library and is announced to assistive technology.
- PrimeNG 22: wrap in `shared/ui` when reused or customized. Verify zoneless compatibility and accessibility before first use. No `!important` or deep selector overrides. Theme with tokens.
- Tailwind CSS 4 utilities in templates, no `@apply` chains, tokens instead of arbitrary values. Branding is a theme layer and must not affect layout, contrast or accessibility.
- Every async operation shows loading, success and error states and maps typed backend error codes to messages.
- Show sync status (`synced`, `pending`, `syncing`, `failed`, `conflict`) persistently and announce changes. Offline-capable actions write locally first.
- Timer elapsed time comes from the `time-tracking` library, not a UI interval. Announce timer state changes, not every second.
- Accessibility: semantic HTML, keyboard operable, visible focus, non-drag alternatives for reordering, not color alone, reduced motion, live regions for status, 24 by 24 pixel targets, reflow at 320 pixels.
- Never bypass Angular sanitization.
