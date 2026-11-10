# ADR-0024: Individual ownership for the MVP with an extension point for Studio organizations

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 03 plan approval, decision D10

## Context

DynamoDB key structures are hard to change after launch. Studio collaboration (seats, team permissions, shared templates) is deferred, but the ownership model must not make it impossible. Options were individual ownership with a reserved organization field, or a workspace model where every record belongs to a workspace.

## Decision

- Every record carries an `ownerId` (the Cognito user subject). Authorization is owner-based. Partitioning is owner-prefixed.
- An optional, reserved `organizationId` and a membership concept exist only as **extension points**. They contain no behavior and are not used in the MVP (ENG-ARC-020, ENG-ARC-021).
- No collaboration is implemented. No code path may use the extension points until a spec for Studio collaboration is approved.
- When Studio collaboration is designed, organization-owned data is added through new access patterns, and existing personal data keys are unchanged. The cost of deferring is a data migration for any record that moves from personal to organization ownership.

## Consequences

- The simplest correct model for the MVP, with the strongest isolation (one owner per record).
- A future Studio feature needs new access patterns, authorization rules and a migration plan, which is the known cost of deferring.

## Alternatives considered

- **A workspace model with a personal workspace per engineer:** natural for Studio, but adds complexity to every MVP query and authorization rule for a deferred feature.

## Related

BR-DAT-004, BR-ENT-011, BR-PRJ-010, ENG-ARC-020, ENG-ARC-021, ENG-BE-007, `docs/architecture/security-and-authentication.md`.

## Review trigger

Approval of the Studio collaboration spec.
