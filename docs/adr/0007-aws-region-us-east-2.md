# ADR-0007: Deploy to AWS region us-east-2

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval

## Context

Amplify, AppSync, DynamoDB, Cognito and Lambda are regional. The region affects latency, cost, data residency and which service features are available. Data residency requirements are not yet defined.

## Decision

The initial deployment target is AWS region us-east-2. The region is set explicitly in configuration and never inferred.

## Consequences

- One region to operate and budget for.
- Users far from us-east-2 see higher latency for network calls, which the offline-first design reduces.
- If data residency requirements appear, a new region would require a new ADR and a data migration plan.

## Alternatives considered

- **Other US regions:** no reason to prefer them over us-east-2 at this stage.
- **Multi-region:** unnecessary complexity and cost.

## Related

ENG-BE-030, ADR-0006.

## Review trigger

A data residency or latency requirement appears.
