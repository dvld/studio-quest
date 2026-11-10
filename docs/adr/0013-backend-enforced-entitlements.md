# ADR-0013: Enforce entitlements on the backend

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 and Phase 01 decisions

## Context

StudioQuest has Free, Pro and Studio tiers with limits and gated capabilities. The client runs in the user's browser and can be modified. Offline use means a device may act on stale entitlements. The payment provider and checkout are deferred.

## Decision

- Entitlements are enforced on the backend (enforcement points EP-AUTH, EP-ENT, EP-WFV, EP-CNT, EP-VER, EP-IDM, EP-TMR, EP-EST, EP-KNW and EP-ANA). The UI mirrors them but is never the enforcement.
- Limits and capabilities are configuration data.
- Over-limit behavior: existing data stays readable, and only creation of new items is blocked.
- Offline grace: the backend decides at sync time. Timer events are never rejected for entitlement reasons.
- Offline use of active sessions and data export are never gated.
- In the MVP, tiers are assigned by an admin-set backend entitlement in development and staging only. A payment provider will plug in later through a subscription state interface, without changes to the checks.

## Consequences

- A modified client cannot exceed its tier.
- Features that run locally for offline use (such as estimation) need a delivery mechanism that withholds gated detail. This is decided in the data modeling roadmap phase.
- Entitlement logic needs thorough tests (a tier by capability by operation matrix).

## Alternatives considered

- **Client-side enforcement:** trivially bypassed.
- **Hardcoded limits:** make tier changes require code changes.

## Related

BR-ENT-001 to BR-ENT-012, `docs/product/tiers.md`, ENG-BE-002, ENG-SEC-001.

## Review trigger

The payment provider decision, or Studio collaboration design.
