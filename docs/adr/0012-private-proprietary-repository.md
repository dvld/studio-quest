# ADR-0012: Keep the repository private and proprietary

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval

## Context

StudioQuest is intended as commercial software. No open-source license has been chosen.

## Decision

The GitHub repository is private. The software is proprietary, all rights reserved. No open-source license is added. A `LICENSE` file carries an "all rights reserved" notice, and `package.json` files use `"private": true` and `"license": "UNLICENSED"`. These files are created in the scaffold roadmap phase.

## Consequences

- Dependencies must have licenses that permit use in proprietary software (ENG-TS-052).
- Contributions from outside the project need a separate agreement later.
- The repository could be opened later only through a new decision.

## Alternatives considered

- **An open-source license:** not consistent with the commercial plan at this stage.

## Related

ENG-TS-052, ENG-SEC-012.

## Review trigger

A change in the commercial plan, or an outside contributor.
