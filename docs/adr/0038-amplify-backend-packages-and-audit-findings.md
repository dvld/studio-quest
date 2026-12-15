# ADR-0038: Install the Amplify backend packages as development dependencies and accept their audit findings until deployment
- Status: Accepted
- Date: 2026-11-14
- Deciders: Project owner
- Source: Phase 04 plan approval, decision D-12, milestone M9
## Context
Milestone M9 adds the backend definition in `amplify/`, which needs `@aws-amplify/backend` 1.25.1, `@aws-amplify/backend-cli` 1.10.0, `aws-cdk-lib` 2.276.0 and `constructs` 10.8.1 (all Apache-2.0). These packages run only on a developer machine or in Amplify Hosting when the backend is synthesized and deployed. None of them is shipped to the browser.
After installation, `npm audit` reports 46 findings (4 critical, 38 high, 4 moderate). All of them are in packages that these four pull in: the Amplify CLI and its code generators, GraphQL tooling, `handlebars`, `lodash`, `immutable`, an older `zod` and `minimatch`. `npm audit` offers no fix: either "no fix available", or a downgrade of `@aws-amplify/backend` to 0.5.1, which is a much older major line.
ENG-SEC-020 makes the CI audit job fail on high or critical findings in **production** dependencies, and asks that findings be fixed or documented with an ADR.
## Decision
- The four packages are **development dependencies** of the `@studioquest/amplify` workspace, pinned exactly. The production audit (`npm audit --omit=dev --audit-level=high`) stays at zero findings, and the CI gate is unchanged.
- The development findings are accepted for now and recorded here. They are exposed only when the Amplify tools process templates and schemas written in this repository. No untrusted input reaches them.
- `overrides` are **not** used to force patched versions into the Amplify tree. The CLI and the code generators rely on specific major versions, the backend cannot be synthesized locally to prove an override harmless, and a broken generator would only show at deployment time.
- `@aws-amplify/hosting` 1.0.1 is pulled in by the CLI and labels itself a preview release. StudioQuest does not use it. Its install script only prints that notice, as does the `core-js` script. Both are skipped by `--ignore-scripts`.
- The backend is type-checked (`tsc -p amplify/tsconfig.json`), linted and checked by `tools/amplify-check`. A local synthesis is not done, because Amplify Gen 2 reads its backend identity from CDK context that `ampx` supplies.
## Consequences
- `npm audit` without `--omit=dev` is no longer clean. Reviews must read the production audit, which CI enforces.
- Before the first `ampx` command (gate G3), the findings are reviewed again against the then-current Amplify release, and this ADR is updated or superseded.
- Reviewed for gate G3 on 2026-12-15 ([gate-g3-request.md](../architecture/spikes/gate-g3-request.md)): the production audit is still clean; the full audit has 57 findings (5 critical, 38 high, 6 moderate, 8 low); the newer `@aws-amplify/backend-cli` 1.10.1 and `aws-cdk-lib` 2.279.0 do not remove the critical findings. The recommendation is to keep the pins for the sandbox (decision G3-5).
- The `node_modules` folder grows to about 1.5 GB, mostly from the CLI and CDK.
## Alternatives considered
- **Downgrade to `@aws-amplify/backend` 0.5.1:** an old major line, with the same transitive tree in other versions, and not the approved stack.
- **Force patched versions with `overrides`:** untestable before deployment, as above.
- **Leave the packages out until Phase 05:** the plan requires the backend to exist and type-check in roadmap phase 04, which needs the typings.
## Related
ENG-SEC-020, ENG-SEC-021, ENG-TS-051, ENG-TS-052, ADR-0033, R-03, `amplify/README.md`.
## Review trigger
Gate G3, a new Amplify Gen 2 release, or a finding that reaches a production dependency.
