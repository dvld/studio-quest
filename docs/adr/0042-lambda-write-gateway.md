# ADR-0042: Write through a Lambda write gateway that calls the domain libraries and applies one DynamoDB transaction per operation

- Status: Accepted
- Date: 2026-12-15
- Deciders: Project owner
- Source: Roadmap phase 05, Spike 2 ([findings](../architecture/spikes/spike-2-findings.md))
- Settles: the write-path question left open by ADR-0023

## Context

ADR-0023 left open whether writes use Amplify's generated model mutations, custom mutations backed by a Lambda function, custom resolvers, or a mix. Spike 2 showed:
- A generated mutation writes one item and cannot add an idempotency marker, a counter or a lock in the same transaction.
- AppSync JavaScript resolvers can run one DynamoDB transaction per operation with all the needed conditions. Across 2,000 replayed operations with injected faults, each was applied exactly once, the limit and the single active timer held, and every condition mapped to a typed error code.
- Those resolvers cannot import the domain libraries. The backend standards require business rules in `libs/*`, and the write path to call `entitlements` (EP-ENT) and `workflow-engine` (EP-WFV).
- A Node 24 Lambda deploys and runs in us-east-2.

## Decision

1. **Every client write is a custom mutation handled by a Node 24 Lambda write gateway.** Amplify's generated create, update and delete mutations stay disabled for clients. Models are readable by their owner only.
2. The gateway validates the input, calls the domain libraries for every decision (entitlements and capabilities, workflow structure, timer transitions), and applies the result as **one DynamoDB transaction** with the conditions the spike proved: client IDs and operation markers for idempotency (EP-IDM), a version condition (EP-VER), a conditional per-user counter (EP-CNT) and a per-user active timer lock (EP-TMR).
3. A cancelled transaction is mapped to the typed error codes from the reasons DynamoDB reports per item. The receipt timestamp comes from the server clock.
4. Table names reach the function through its environment, not through the API.
   (Reads of timer event history, knowledge content and rulesets go through a reader function that applies the tier, so those models have no client read rule: [ADR-0045](0045-server-data-model.md).)
5. The gateway's latency and cold starts are measured in the data modeling roadmap phase, before it relies on the gateway for frequent writes (the Spike 4 sandbox window that was planned for this was skipped).

## Consequences

- One write path, with the business rules in the libraries and unit-testable there.
- Each write pays a Lambda invocation and, now and then, a cold start. If the measurement shows the latency is unacceptable for frequent writes such as timer events, splitting those to resolvers is reconsidered by a new ADR.
- The gateway's IAM permissions cover exactly the tables it writes.
- The spike's resolver code is a reference for the transaction shapes and error mapping only.

## Alternatives considered

- **Resolvers where a condition is enough, the gateway where a library is needed:** lower latency for frequent writes, but two write paths and rules split between resolver code and the libraries.
- **Resolvers only:** fastest, but cannot meet EP-ENT and EP-WFV, and contradicts the backend standards.
- **Generated mutations:** cannot enforce idempotency, counters or the timer lock.

## Related

ADR-0003, ADR-0013, ADR-0022, ADR-0023, ADR-0040, ENG-BE-040 to ENG-BE-043, EP-AUTH, EP-ENT, EP-WFV, EP-CNT, EP-VER, EP-IDM, EP-TMR, `docs/architecture/backend-and-aws.md`, `docs/architecture/spikes/spike-2-findings.md`.

## Review trigger

The gateway latency and cold start measurement. It was planned for a short Spike 4 sandbox window, which the owner skipped on 2026-12-25. The owner also skipped a measurement sandbox in roadmap phase 06 on 2026-12-27, so it is the first task of the backend build, against the real schema (R-78).
