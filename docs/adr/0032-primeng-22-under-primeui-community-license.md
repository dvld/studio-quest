# ADR-0032: Use PrimeNG 22 under the PrimeUI Community License, with Tailwind CSS 4 layered above it
- Status: Accepted
- Date: 2026-11-13
- Deciders: Project owner
- Source: Phase 04 plan approval, decisions D-02 and D-03, milestone M5
## Context
PrimeNG 21 and earlier are MIT licensed. PrimeNG 22 is distributed under the PrimeUI license, which needs a license key. PrimeNG 22 verifies the key in the browser, offline, through its dependency `@primeui/license-manager`, and shows a notice when the key is missing or invalid. A free Community license exists for eligible users. The project owner, Main Quest Music LLC, holds a Community license key.
PrimeNG 21 peers on Angular 21, so it cannot be used with Angular 22. The technology rules require PrimeNG 22.
## Decision
- Use PrimeNG 22.1.5 and `@primeuix/themes` 3.1.1 under the PrimeUI Community License. The owner is responsible for eligibility and for any annual confirmation the license requires. This ADR does not restate the license terms; the license text in `node_modules/primeng/LICENSE.md` and the owner's signed license are authoritative.
- The key is passed as the `license` option of `providePrimeNG`. It is read from the `PRIMENG_LICENSE_KEY` environment variable, or from the gitignored `apps/web/.env.local`, by `tools/write-runtime-config.mjs`. The tool writes the gitignored `runtime-config.generated.ts`. It runs before start, build, test and lint, never prints the key, and writes an empty value when no key is set. CI and Amplify Hosting use an environment variable.
- A browser-verified key is part of the shipped bundle by nature. It is not committed and not published in the repository, and is treated as an identifier rather than a secret.
- Use only the Community components. PrimeUI PRO components, PrimeBlocks and the Theme Designer are not used.
- Tailwind CSS 4 utilities are layered above PrimeNG. The single order is `theme, base, primeui, components, utilities`, declared first in `apps/web/src/styles.css`, mirrored as `LAYER_ORDER` in `core/theme/theme-preset.ts`, and passed to PrimeNG as `cssLayer`. A utility class therefore overrides a PrimeNG default without `!important`. `tools/css-check` fails when the two declarations differ, when the built stylesheet opens with another order, or when app CSS contains `!important` or `@apply`.
- Dark mode uses the class `app-dark` on the document element, shared by PrimeNG (`darkModeSelector`) and Tailwind (`@custom-variant dark`). Dark is the default (D-09).
## Consequences
- The end-to-end suite needs the key, in `apps/web/.env.local` locally and in the `PRIMENG_LICENSE_KEY` repository variable in CI. An unlicensed build shows a banner whose inline styles the content security policy blocks (ADR-0037).
- Without a key, development builds show the PrimeNG license notice. Production builds must have the key set.
- A growth trigger applies: if the organization stops being eligible (revenue, developer count, employee count or funding limits in the license), the project must buy a commercial license or replace the library. The owner reviews eligibility each year and before any hiring or funding event.
- Version updates of PrimeNG need the same check for license changes.
- With one PrimeNG button, the initial bundle was about 513 kB raw (117 kB transferred), above the 500 kB raw warning budget. The M6 shell renders no PrimeNG component yet and measures 448 kB raw (102 kB transferred). The budget is revisited when the first component is used, with the measurement recorded.
## Alternatives considered
- **PrimeNG 21 (MIT):** peers on Angular 21, so it is not compatible.
- **A community fork of PrimeNG 21:** not vetted for Angular 22 support or maintenance.
- **Another component library:** changes the approved technology stack and needs a separate decision.
## Related
ENG-NG-050 to ENG-NG-055, ENG-SEC-034, ADR-0004, ADR-0029, `tools/write-runtime-config.mjs`, `tools/css-check`.
## Review trigger
An eligibility change, a license change in a new PrimeNG release, or a compatibility finding in the roadmap phase 04 validation suite (R-04, R-05).
