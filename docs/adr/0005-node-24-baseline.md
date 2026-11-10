# ADR-0005: Use Node.js 24 LTS as the runtime baseline

- Status: Accepted
- Date: 2026-11-09
- Deciders: Project owner
- Source: Phase 00 architecture decisions approval; Phase 02 verification of Lambda runtime types

## Context

Angular 22 requires Node `^22.22.3 || ^24.15.0 || >=26`. Vitest 5 requires Node 22.12 or later. Node 24 is an LTS line. AWS Lambda functions defined through Amplify Gen 2 choose a Node runtime, and Amplify's default is the oldest supported LTS.

## Decision

- Development and CI use Node.js 24 LTS, minimum 24.15.0. This is enforced by `.nvmrc`, the `engines` field in the root `package.json`, and `engine-strict=true` in `.npmrc`.
- Lambda functions set `runtime: 24` explicitly where Lambda supports it.
- The published `@aws-amplify/backend-function` types accept 24 (checked on 2026-11-09). Deployment of a Node 24 function in us-east-2 is confirmed at the first deployment. If it is not accepted, Node 22 is the fallback, recorded in a new ADR.
- Whether the Amplify Hosting build image supports Node 24 is verified when hosting is set up.

## Consequences

- One Node major version across development, CI and Lambda.
- The runtime must be kept current as Lambda deprecates older runtimes.

## Alternatives considered

- **Node 22:** supported by all tools today, but nearer to the end of its support window.

## Related

ENG-TS-054, ENG-BE-040, ENG-BE-041.

## Review trigger

Lambda or Amplify Hosting does not support Node 24 at deployment time.
