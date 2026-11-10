# ADR-0004: Use zoneless Angular with signals

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval

## Context

The application is an Angular 22 single-page application with many time-driven and offline-driven updates (timers, sync status, connectivity). Angular 22 treats zone.js as optional. PrimeNG 22 is the component library, and its behavior under zoneless change detection must be confirmed.

## Decision

The application is zoneless and uses signals for reactive state. Signals are used where they fit and not required on every property. Components are standalone, use `OnPush`, and follow modern Angular conventions. PrimeNG components are verified under zoneless change detection before first use, and the first verification is a gate in the scaffold roadmap phase.

## Consequences

- Smaller bundles and more predictable change detection.
- All asynchronous updates must go through signals or the async pipe equivalents. Code that relied on zone-triggered detection must be fixed.
- Some third-party code may assume zone.js. This is checked per component.
- Tests must not rely on `fakeAsync` or zone behavior (ENG-TST-021).

## Alternatives considered

- **Zone-based change detection:** familiar but heavier, and it hides update bugs that zoneless exposes.

## Related

ENG-NG-002, ENG-NG-003, ENG-NG-005, ENG-NG-010 to ENG-NG-015, ENG-NG-051.

## Review trigger

A required PrimeNG component or dependency does not work without zone.js.
