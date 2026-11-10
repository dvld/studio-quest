# ADR-0014: Detect conflicts with optimistic concurrency and preserve both versions

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 and Phase 01 decisions

## Context

Engineers edit notes and workflows on several devices, often offline. A universal last-writer-wins rule silently destroys work, which is unacceptable for client feedback and process changes.

## Decision

- Mutable entities carry a version. An update states the version it was based on, and the backend rejects a stale update with a typed error (`STALE_VERSION`).
- Conflicting project notes and conflicting workflow edits preserve both versions in a conflict record. The engineer can compare, choose one, or manually merge. A resolution is a normal versioned update.
- Other mutable fields: changes to different fields merge automatically. Changes to the same field create a conflict record.
- Time events are append-only and merge without conflict, except for two running timers, which the engineer resolves.
- There is no universal last-writer-wins behavior and no silent overwrite.
- Unresolved conflicts do not block other work and remain visible in the sync status.

## Consequences

- No silent data loss.
- The application needs conflict records, a compare view and a merge editor, and each module supplies compare and merge semantics.
- Conflicts add user-facing work. Automatic merging of non-overlapping fields keeps this small.

## Alternatives considered

- **Last-writer-wins:** rejected.
- **CRDTs:** a large new model and dependency, not approved.
- **Locking:** does not work offline.

## Related

BR-CNF-001 to BR-CNF-010, BR-REC-010, US-CNF-001 to US-CNF-010, ADR-0003.

## Review trigger

Conflict volume is high enough to justify a different approach, or Studio collaboration is designed.
