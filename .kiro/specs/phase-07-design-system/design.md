# Phase 07 Design System Design

## Modules and boundaries

- All code is in `apps/web/src/app/shared/ui` and `apps/web/src/app/core` (services). No library under `libs/*` changes, and no feature folder is added (ENG-NG-021).
- Components are standalone, use signals and `OnPush`, and run zoneless (ENG-NG-001 to ENG-NG-006).
- Wrappers are the only code that imports PrimeNG components. Feature code imports wrappers from `shared/ui`. A lint rule or architecture check enforces this if the existing tools allow it, otherwise review does (ENG-NG-050).
- Tokens live in one place: the preset in `core/theme` and CSS variables in `styles.css`. The cascade layer order stays as defined (ENG-NG-054).

## Data and ports

- No domain data. Components take inputs and emit outputs only.
- Services: `LiveAnnouncer` (two live regions, rate limited so a burst of messages is announced in order), `FocusReturn` (remembers the control that received the click event, and refocuses on close, see ADR-0036 finding 2), `RouteFocus` (moves focus to the main region on navigation).
- Each wrapper has typed inputs with no `any`. Mutable copies are made at the wrapper boundary where PrimeNG asks for them (ADR-0036 finding 7).
- Theme state is a signal in `ThemeService`. A second theme, the RPG-inspired one, is a different preset and CSS variable set selected the same way as light and dark. It changes colors and a small set of decorative tokens only.

## Backend

None.

## Offline and sync

None. Components never block on connectivity. The rejected-change notice (R-46) takes a reason code and a text from the caller and keeps the rejected change visible until the engineer dismisses it, so it is never lost silently (BR-WFC-006, US-SYN-011).

## Failure modes

- A wrapper without its accessible name input fails to compile where the name is required (typed required inputs), so the ADR-0036 findings cannot be skipped by omission.
- A theme token pair below the contrast limit fails the token test, so a palette change cannot ship by accident.
- A PrimeNG update that changes a default (focus return, roles) shows up as a failing catalog test (ADR-0036 consequence).

## Rule traceability

| Rule | Where it is met |
|---|---|
| ENG-NG-040, ENG-A11Y-013 | Form field container and tests that read the error text and its link to the control |
| ENG-NG-050, ENG-NG-051, ENG-A11Y-018 | Wrappers and the verification record in `design-system.md` |
| ENG-NG-052, ENG-NG-053, ENG-NG-055 | Tokens, the Tailwind usage in patterns, the switchable branding layer |
| ENG-NG-060 | Async state pattern with loading, success and error |
| ENG-A11Y-002, ENG-A11Y-004 | Overlay wrappers with focus return and keyboard tests |
| ENG-A11Y-005 | Live announcer |
| ENG-A11Y-007 | Token contrast test |
| ENG-A11Y-008 | Status tag with text and icon |
| ENG-A11Y-011 | Reorder list with move up and move down |
| ENG-A11Y-012 | Reflow tests on the catalog |
| ENG-A11Y-019 | Route focus service |

## Accessibility

The catalog is the test surface. Every component page has an accessibility engine run in three browsers, keyboard tests for overlays, and a reflow check. The manual VoiceOver and keyboard pass (D-9) covers what automation does not.

## Risks and alternatives

- **PrimeNG gaps beyond the ten known.** Each new component is verified before first use (ENG-NG-051). A component that cannot be made accessible is replaced by a native element wrapper.
- **Wrapper cost.** Wrapping every PrimeNG component is not the goal. Only components used in more than two places, or customized, are wrapped (ENG-NG-050).
- **Icons.** Inline SVG keeps the dependency list unchanged. The alternative is `primeicons`, which needs approval.
- **Catalog as a separate target versus routes in the product build.** Chosen: a separate non-deployed target like the validation build, so the catalog never reaches production and adds nothing to the content security policy review.
