# Phase 07 Design System Requirements

Status: draft for approval by the project owner. Nothing here is started.
Roadmap phase: 07, design system and shared UI
Owning module: none. This roadmap phase builds the shared interface layer in `apps/web/src/app/shared/ui` and the patterns the feature roadmap phases reuse. It implements no product story and adds no product behavior.

## Purpose

Give later roadmap phases a tested set of accessible building blocks, so that feature work does not re-solve focus return, labelling, live announcements, theming and form errors screen by screen. The ten wrapper requirements from [ADR-0036](../../../docs/adr/0036-primeng-22-wrapper-requirements-and-indexeddb-adapter.md) become code with tests. R-46 (the interface for rejected offline changes) is settled here.

## Scope

Stories covered: none directly. Every feature story with an interface depends on this work for its accessibility criteria.

Business rules whose interface is prepared (no behavior implemented): BR-SYN-005 (visible sync status), BR-CNF-009 (conflict does not block work), BR-REC-001 and BR-REC-004 (the recovery prompt), BR-TSK-001 (checklists), BR-WFC-006 (rejected changes show a reason).

Engineering rules that need attention: ENG-NG-040, ENG-NG-050 to ENG-NG-055, ENG-NG-060, ENG-NG-061, ENG-A11Y-001 to ENG-A11Y-013, ENG-A11Y-016 to ENG-A11Y-020.

### Deliverables

| ID | Deliverable |
|---|---|
| D-1 | Design tokens: type scale, spacing, color roles and states, in one place, with automated contrast checks for light and dark themes (ENG-A11Y-007, ENG-NG-052) |
| D-2 | `shared/ui` wrappers for the PrimeNG components the product needs: button, text field, text area, number field, select, checkbox, radio group, switch, dialog, confirm dialog, drawer, tooltip, menu, data table with sorting and paging, tabs, progress and message. Each carries the ADR-0036 workarounds |
| D-3 | Form field container: visible label, hint, error text linked to the control, announced on change (ENG-A11Y-013) |
| D-4 | Accessibility services: a live announcer (polite and assertive regions), a focus-return service (ADR-0036 finding 2), and route-change focus handling (ENG-A11Y-005, ENG-A11Y-019) |
| D-5 | Pattern components: status tag with text and icon (never color alone, ENG-A11Y-008), empty state, loading and error states for asynchronous work (ENG-NG-060), page header and layout, reorder list with move up and move down (ENG-A11Y-011), and a rejected-change notice that shows a reason and keeps the change visible (R-46, BR-WFC-006) |
| D-6 | Branding layer: the professional default theme plus a switchable RPG-inspired theme that changes no layout, contrast or accessibility (ENG-NG-055). No RPG vocabulary in code |
| D-7 | A design system catalog page for every component and pattern, built as a separate non-deployed target like the validation build, with automated accessibility checks in three browsers |
| D-8 | `docs/development/design-system.md`: components, props, accessibility notes, known gaps and the verification record for each PrimeNG component (ENG-NG-051, ENG-A11Y-018) |
| D-9 | A manual pass with VoiceOver in Safari and keyboard-only checks in Chrome and Firefox over the catalog, recorded as evidence |

## Non-goals

- No product screens, no feature logic, no data access.
- No sync status component that depends on the sync service. Its visual pattern is the status tag. The service-backed component arrives with the sync engine (roadmap phase 09).
- No timer display, recovery prompt or conflict compare view. Their parts (dialog, status tag, announcer, radio group, table) are ready and the screens come with their features (roadmap phases 12 and 13).
- No new component library. No chart library.

## Acceptance criteria

1. Every wrapper in D-2 meets the ADR-0036 requirement that applies to it, each with a test that fails without the workaround.
2. The catalog passes the accessibility engine with no serious or critical violation in Chromium, Firefox and WebKit, in light and dark themes and in the RPG-inspired theme.
3. Keyboard operation, focus return and visible focus (ENG-A11Y-002, ENG-A11Y-004) are tested for every overlay.
4. Contrast checks for every token pair used by text and by interface components pass at 4.5:1 and 3:1 (ENG-A11Y-007).
5. Content reflows at 320 CSS pixels and at 400% zoom for the catalog pages (ENG-A11Y-012).
6. `design-system.md` records each PrimeNG component used, its verification result and its known gaps.
7. The manual pass is recorded, and findings are fixed or listed as open items.
8. The documentation checker and CI pass, and no dependency is added without approval.

## Open items

- **Icons.** PrimeNG's icon package (`primeicons`) is not installed. The options are inline SVG icons owned by the repository (no dependency), or approving `primeicons`. Recommended: inline SVG, a small set, each with an accessible name rule. Needs your decision.
- **Fonts.** The default is the system font stack. A web font needs a license check and a CSP review.
- **RPG-inspired theme content.** The palette and any decorative marks need the owner's direction. The first version can be a palette change only.
- **Manual pass.** The owner or a person with VoiceOver runs D-9. The Spike 4 compare view pass is still open from roadmap phase 05.
