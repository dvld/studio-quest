# Accessibility Standards

Status: Phase 02 (roadmap phase), draft for approval. Part of the [engineering constitution](constitution.md). Terms are defined in [glossary](../product/glossary.md).

StudioQuest is a responsive web application used in long working sessions, often with a keyboard, with a timer running and with distractions around. Accessibility is part of correctness. Its precedence in the constitution is third, after security and correctness.

**Target:** WCAG 2.2 Level AA as a design and engineering goal.

**Important limit:** automated checks find only a portion of accessibility problems. Full WCAG conformance can be claimed only after manual testing with assistive technologies and an expert accessibility review. These standards describe how the team works toward that goal. They are not a conformance claim.

Each rule has an ID, an enforcement tag and a tool or check, defined in the constitution.

## Rules

| ID | Rule | Tag | Tool / verification |
|---|---|---|---|
| ENG-A11Y-001 | Use semantic HTML first (buttons, links, headings, lists, tables, form controls). Use ARIA only when native elements cannot express the behavior. | lint, review | angular-eslint template accessibility rules (ENG-NG-031); code review |
| ENG-A11Y-002 | Every function is operable by keyboard alone, with a logical focus order and a visible focus indicator that is not hidden by sticky headers or overlays (WCAG 2.4.7, 2.4.11). No keyboard traps. | test, review | Playwright keyboard tests; manual check |
| ENG-A11Y-003 | Single-key shortcuts, if any, can be turned off or remapped (WCAG 2.1.4). | review | Manual check |
| ENG-A11Y-004 | Dialogs and prompts move focus in, trap it while modal, close on Escape where safe, and return focus to the trigger. The interrupted-session recovery prompt follows this and never closes by timeout. | test | Component and Playwright tests (US-REC-001) |
| ENG-A11Y-005 | Status changes are announced with live regions (WCAG 4.1.3): sync status changes (US-SYN-009), timer state changes (started, paused, resumed, stopped), saved or rejected actions, and offline or online transitions. | test | Component tests of live region content |
| ENG-A11Y-006 | The running elapsed time is not announced every second. Timer state changes are announced, and the elapsed time can be read on demand. | test, review | Component test; manual screen reader check |
| ENG-A11Y-007 | Text contrast is at least 4.5:1 (3:1 for large text), and UI components and focus indicators at least 3:1 (WCAG 1.4.3, 1.4.11). The RPG-inspired theme must meet these. Theme tokens are checked for contrast automatically. | test | Token contrast check (written in the design system roadmap phase) and the accessibility engine in Playwright |
| ENG-A11Y-008 | Meaning is never conveyed by color alone. Sync status, task state, review flags, "over estimate" and conflicts each have text or an icon with an accessible name in addition to color (WCAG 1.4.1). | review, test | Code review; component tests |
| ENG-A11Y-009 | Motion respects `prefers-reduced-motion`. No essential information depends on animation, no animation flashes more than three times per second, and celebratory feedback is short, dismissible and never blocks work. | review, test | Code review; Playwright with reduced motion emulation |
| ENG-A11Y-010 | Targets are at least 24 by 24 CSS pixels (WCAG 2.5.8). Primary touch targets are larger. | review | Manual check; accessibility engine |
| ENG-A11Y-011 | Every drag interaction has a non-drag alternative (WCAG 2.5.7). Reordering tasks and workflow phases must work with move up and move down controls or keyboard commands, not only dragging. | test | Playwright (US-TPL-003, US-WFC-002) |
| ENG-A11Y-012 | Content reflows without horizontal scrolling at 320 CSS pixels width and at 400% zoom. Text can be resized to 200% without loss of content or function (WCAG 1.4.4, 1.4.10). | test | Playwright viewport tests |
| ENG-A11Y-013 | Forms have visible labels, programmatic names, clear instructions, error identification in text, and errors linked to the control (WCAG 3.3.1, 3.3.2, 3.3.3). Entered data is not requested twice (3.3.7). | test, review | Component tests; code review |
| ENG-A11Y-014 | Authentication allows password managers and paste, and does not require a cognitive test (WCAG 3.3.8). | review | Manual check of the Cognito UI configuration |
| ENG-A11Y-015 | No time limit loses a user's work or ends a session without warning (WCAG 2.2.1). Offline and reconnecting states never discard input. | test | Playwright offline tests |
| ENG-A11Y-016 | The conflict compare view presents both versions as readable text with labels for device and time. Differences are conveyed in text, not only by color. Choose and merge actions are keyboard operable (US-CNF-002). | test | Component and Playwright tests |
| ENG-A11Y-017 | Analytics wording is neutral and plain, and charts have text alternatives or accessible data tables (US-ANA-004). | review, test | Code review; component tests |
| ENG-A11Y-018 | Each PrimeNG component is checked for keyboard support, labels, roles and focus handling before first use. Known gaps and workarounds are recorded in the design system documentation. A component with an unfixable gap is not used. | review | Design system review |
| ENG-A11Y-019 | Page titles, language (`lang`), heading structure and landmarks are correct. Route changes move focus to the main content or announce the new page. | test | Playwright |
| ENG-A11Y-020 | Install and offline (PWA) states, such as "offline" and "update available", are announced and operable by keyboard. | test | Playwright offline tests |
| ENG-A11Y-021 | The time correction flow shows an overlap and its effect on totals in text and requires an explicit, keyboard-operable confirmation. Pending, confirmed and conflict states of an adjustment have text labels and are not shown by color alone. The adjustment history is readable by a screen reader in order. | test, review | Component and Playwright tests (US-TMR-012, US-TMR-013); manual check |

## Automated checks

- Angular template accessibility lint rules at error level (ENG-NG-031), run in CI.
- An accessibility engine inside the Playwright journeys (ENG-TST-023). The specific package is a new dependency, approved in roadmap phase 04.
- Contrast checks on design tokens.

## Manual testing cadence

| When | What |
|---|---|
| Every UI story | Keyboard-only pass of the story's flow, and a check at 200% zoom and 320 px width |
| Every roadmap phase that ships UI | A screen reader pass of the main flows with VoiceOver on macOS. Windows testing with NVDA is added if a Windows tester is available. |
| Before production launch | An expert accessibility review and a documented assistive technology test |

## Accessibility definition of done for a UI story

- [ ] Operable by keyboard alone, with logical focus order and visible focus.
- [ ] Semantic markup, correct names, roles and states.
- [ ] Contrast and non-color cues verified.
- [ ] Status changes announced where relevant.
- [ ] Works at 320 px width and 400% zoom.
- [ ] Reduced motion respected.
- [ ] No drag-only interactions.
- [ ] Automated lint and accessibility checks pass.
- [ ] Manual keyboard pass recorded in the PR.

## Phase 01 stories with accessibility criteria

These stories already contain accessibility-relevant acceptance criteria and must be verified against this document: US-SYN-009 (sync status announced), US-CNF-002 (keyboard compare), US-ANA-004 (neutral wording), US-REC-001 and US-REC-002 (recovery prompt), US-TPL-003 and US-WFC-002 (reordering), and US-TMR-001 to US-TMR-004 (timer controls).
