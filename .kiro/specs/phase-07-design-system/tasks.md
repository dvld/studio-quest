# Phase 07 Design System Tasks

Each milestone is its own branch and pull request, merged into `staging` by the owner after CI is green. The documentation checker runs after any change under `docs/` or `.kiro/`.

## Task M0: Plan approval

- **Branch:** `chore/phase-07-plan`
- **Objective:** merge this spec after the owner approves scope D-1 to D-9, the icon decision and the order below.
- **Done when:** the spec is merged and the documentation checker and CI pass.

## Task M1: Tokens, theme and catalog shell

- **Branch:** `feature/design-tokens-and-catalog`
- **Objective:** D-1 and the catalog target (D-7 shell). Type scale, spacing, color roles, the contrast test for light, dark and the RPG-inspired theme (D-6), and an empty catalog build with axe in three browsers.
- **Covers:** ENG-NG-052, ENG-NG-053, ENG-NG-055, ENG-A11Y-007, ENG-A11Y-012
- **Tests:** token contrast unit test, catalog smoke and accessibility tests citing the rule IDs
- **Demo:** the catalog opens in three browsers, switches among three themes and passes the checks
- **Done when:** the general definition of done in the constitution.

## Task M2: Accessibility services

- **Branch:** `feature/accessibility-services`
- **Objective:** D-4. `LiveAnnouncer`, `FocusReturn` and `RouteFocus`, wired into the shell.
- **Covers:** ENG-A11Y-004, ENG-A11Y-005, ENG-A11Y-019
- **Tests:** unit and Playwright tests for announcement order, focus return after each overlay and focus after route changes
- **Done when:** the general definition of done.

## Task M3: Form controls and the form field

- **Branch:** `feature/ui-form-controls`
- **Objective:** D-2 (button, text field, text area, number field, select, checkbox, radio group, switch) and D-3.
- **Covers:** ENG-NG-040, ENG-NG-050, ENG-A11Y-013, ADR-0036 findings 1, 4, 7, 9
- **Tests:** component tests with labels, errors linked to controls and announced, keyboard operation
- **Done when:** the general definition of done.

## Task M4: Overlays, menus, tooltip, table, tabs and progress

- **Branch:** `feature/ui-overlays-and-data`
- **Objective:** D-2 (dialog, confirm dialog, drawer, tooltip, menu, data table, tabs, progress, message).
- **Covers:** ENG-NG-050, ENG-NG-051, ENG-A11Y-002, ENG-A11Y-004, ADR-0036 findings 2, 3, 5, 6, 8
- **Tests:** focus return, accessible names, keyboard and Escape behavior in three browsers
- **Done when:** the general definition of done.

## Task M5: Patterns

- **Branch:** `feature/ui-patterns`
- **Objective:** D-5. Status tag, empty state, async state, page header and layout, reorder list, rejected-change notice.
- **Covers:** ENG-NG-060, ENG-A11Y-008, ENG-A11Y-011, BR-WFC-006, R-46
- **Tests:** component tests, and an accessibility engine run per pattern
- **Done when:** the general definition of done.

## Task M6: Documentation, manual pass and close-out

- **Branch:** `chore/phase-07-close-out`
- **Objective:** D-8 and D-9. Write `design-system.md`, record the manual VoiceOver and keyboard pass, update R-46, `enforcement-status.md` and the roadmap phase record here.
- **Done when:** acceptance criteria 1 to 8 in `requirements.md` are met and the documentation checker and CI pass.
