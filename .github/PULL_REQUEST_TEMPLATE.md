## What changed and why

<!-- Describe the change and the reason for it. -->

## Implements

<!-- Cite the stories, business rules and enforcement points this change implements, for example US-TMR-001, BR-TMR-001, EP-TMR. Use "none" for tooling or documentation. -->

- Stories (`US-*`):
- Business rules (`BR-*`):
- Enforcement points (`EP-*`):
- Engineering rules (`ENG-*`):

## How it was tested

<!-- Commands run and results. Name the tests that cover the rules above. -->

## Checklists

Tick what applies. Delete what does not.

**General**

- [ ] The pull request title is a Conventional Commit, for example `feat(web): add shell layout`
- [ ] The branch name uses `feature/`, `fix/` or `chore/`
- [ ] No secrets, tokens, generated Amplify outputs or real data are included
- [ ] No unapproved dependency was added, and versions are pinned exactly

**Documentation**

- [ ] Product documents are updated if behavior changed (story, rule, tiers, traceability)
- [ ] Library READMEs and ADRs are updated if the public API, a rule or a technology changed
- [ ] `npm run docs:write` was run and passes

**Backend**

- [ ] Authorization is explicit for every new or changed model
- [ ] New limits and capabilities are enforced on the backend, with a test that bypasses the UI
- [ ] Mutations carry an idempotency key and mutable entities use a version condition
- [ ] No scans, and every new query is in the access-pattern list
- [ ] Errors use typed codes, and handlers contain no business logic

**Security**

- [ ] Input is validated at the boundary
- [ ] No sanitization bypass and no new third-party script
- [ ] Logs contain no personal data or note content
- [ ] Local storage changes follow the local data rules

**Accessibility**

- [ ] Keyboard operable with a visible focus indicator
- [ ] Status changes are announced, and meaning is not conveyed by color alone
- [ ] Works at 320 px width and with reduced motion
