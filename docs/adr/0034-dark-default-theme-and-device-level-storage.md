# ADR-0034: Dark theme by default, with the preference kept in one device-level localStorage key
- Status: Accepted
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 plan approval, decision D-09, milestone M6
## Context
StudioQuest is used in studios, often in dim rooms and next to audio software with dark interfaces. The design (decision D-09) asks for dark mode by default, with light supported, and the preference stored on the device. The theme is applied before most of the application exists, so it cannot wait for a user session or for synchronized data.
## Decision
- **Default:** dark. The default does not follow the operating system setting. A visitor with no stored preference sees dark.
- **Storage:** one `localStorage` key, `studioquest.theme`, holding `dark` or `light`. Any other value is ignored and the default applies.
- **Scope:** the preference is a device setting, not user data. It is not namespaced by user, not synchronized, and not part of data export or deletion. It contains no personal data (ENG-SEC-050).
- **Mechanism:** the class `app-dark` on the document element drives both PrimeNG (`darkModeSelector`) and Tailwind (`@custom-variant dark`). `index.html` carries the class, so the default theme is correct before JavaScript runs. `ThemeService` reads the stored value, applies it, and writes on change.
- **Boundary:** `ThemeService` depends on a `ThemePreferenceStore` port. The browser adapter in `core/adapters` is bound in `app.config.ts`. Storage that is missing, blocked or full is treated as "no preference" and never raises an error.
- No inline script is added to `index.html` to apply a stored light preference earlier, because the content security policy work (R-05) expects no inline scripts.
## Consequences
- A visitor who chose light sees a brief dark frame before the application starts and applies the stored preference. Removing it needs either an inline script or server-side knowledge of the preference, so it is accepted for now. It is revisited with the CSP outcome in M8.
- Contrast must hold in both themes. Axe runs in both themes in M7.
- A later per-user preference, if one is added, is a separate setting with its own decision.
## Alternatives considered
- **Follow `prefers-color-scheme`:** respects the system, but contradicts decision D-09 and the studio context.
- **Store the preference in the synchronized profile:** needs a signed-in user and a network round trip before first paint.
- **Cookie:** sent with every request for no benefit.
## Related
D-09, ENG-NG-055, ENG-A11Y-008, ENG-SEC-050, ADR-0032, R-05.
## Review trigger
The CSP outcome, a user profile setting for theme, or evidence that the dark flash is a problem.
