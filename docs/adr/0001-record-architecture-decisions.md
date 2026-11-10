# ADR-0001: Record architecture decisions

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 02 plan approval

## Context

StudioQuest follows specification-driven development with many decisions made early (technology, structure, offline strategy, environments). Without a record, the reasons are lost, and settled questions get reopened or silently changed by later work, including work done by AI agents in Kiro sessions.

## Decision

We record significant architectural decisions as ADRs in `docs/adr/`, using the template and process in `docs/adr/README.md`. Numbers are four digits and never reused. Accepted ADRs are not edited. A change is a new ADR that supersedes the old one. The engineering constitution requires an ADR for changes to rules, approved technologies and configurable defaults.

## Consequences

- Decisions and their reasons are discoverable and reviewable.
- Changing a rule or technology has a small, deliberate cost.
- Some overhead is added to changes that touch architecture.
- The first ADRs (0002 to 0014) were written retroactively from decisions approved in earlier roadmap phases.

## Alternatives considered

- **Wiki or chat history:** not versioned with the code and easy to lose.
- **Decisions only in specs:** specs describe features, and decisions cut across them.

## Related

Constitution, `docs/adr/README.md`, ENG-DOC-007.

## Review trigger

If ADRs are not being written when required, or the process is too heavy, revisit the criteria for when an ADR is required.
