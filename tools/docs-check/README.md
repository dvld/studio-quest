# Documentation Checker

A dependency-free Node script that verifies the product, engineering and ADR documents against each other, and regenerates the tables that are derived from them. It keeps the Phase 01 traceability checks reproducible: rerun it whenever the documents change.

It is repository tooling, not application code. It needs no `package.json`, no install step and no network. It needs Node 22 or later (the project baseline is Node 24).

## Running it

```
node tools/docs-check/check-docs.mjs            # check only; exits with 1 if anything fails
node tools/docs-check/check-docs.mjs --write    # regenerate generated sections, then check
node tools/docs-check/check-docs.mjs --summary  # also print counts of what was parsed
```

Run it from any directory. It finds the repository root from its own location. Run with `--write` after editing documents, review the diff of the generated files, and commit them together with your change. In check-only mode it fails if a generated section is out of date, which is how CI will use it (wired in roadmap phase 04).

## What it checks

| Category | Verifies |
|---|---|
| `requirement` | Every requirement in the story index has at least one story. The index ranges match the actual stories. Every requirement maps to exactly one feature. |
| `story` | Required fields are present. Requirement matches the ID prefix. Priority and MVP values are valid. The owner is a module. Rules cited exist. Every criterion is Given / When / Then. Personas reference real stories, and every persona has an MVP story. Every MVP step has stories. |
| `rule` | Business rule rows have 5 columns, a valid owner module, valid test categories and known enforcement points. Every rule is cited by at least one story. |
| `feature` | Every feature has exactly one owning module and at least one requirement. Every module (except `shared-kernel`) owns a feature. The "Ownership check" prose agrees with the catalog. |
| `dependency` | Every dependency exists. An MVP story never depends on a non-MVP story. The dependency graph has no cycles. |
| `terminology` | The glossary contains the required terms. No bare "phase" appears in any document. Kebab-case identifiers that start with `phase-NN` (paths and branch names such as `phase-04-scaffold`) are not prose and are ignored. |
| `engineering` | Engineering rule rows have 4 columns, unique IDs, valid tags, a tool or verification, and sit in the right document. References to `ENG-`, `BR-`, `US-` and `EP-` IDs resolve. |
| `adr` | ADRs are numbered without gaps, listed in the index and contain the required sections. |
| `architecture` | Every document in `docs/architecture` is linked from its README. The diagram inventory matches the `*Diagram: caption*` lines and every listed document has a Mermaid block. State machines declared with `STATES` and `TRANSITIONS` markers use only declared states, have no duplicate transitions and leave no state unused. The library dependency matrix is identical in `architecture-rules.md`, `domain-modules.md` and ADR-0016. Every BR-SYN, BR-CNF, BR-TMR and BR-REC rule and every enforcement point is traced in the design documents. The risk register has valid columns, statuses and owners, and R-01 to R-05 stay Unverified. The decision register links to accepted ADRs and covers D1 to D15. ADR statuses are valid. Documents mention no `main` branch and no AWS region except us-east-2. |
| `link` | Relative Markdown links resolve. |
| `generated` | Generated sections are current. |

## Generated content

The script rewrites these. Do not edit them by hand.

| Location | Content |
|---|---|
| `docs/product/traceability.md` (whole file) | Requirement, feature ownership, story, business rule and persona tables, plus the pass or fail result of each check |
| `docs/product/mvp.md`, `step-table` and `dependency-table` markers | MVP step-to-story mapping and MVP story dependencies |
| `docs/development/constitution.md`, `rule-counts` marker | Engineering rule counts, including how review-only and automated rules overlap |
| `docs/development/constitution.md`, `enforcement-backlog` marker | The list of rules that need a lint, CI or test check |

Generated blocks sit between `<!-- BEGIN GENERATED:name -->` and `<!-- END GENERATED:name -->`. If a marker is missing, the `generated` check fails.

## Formats the documents must keep

The script reads Markdown tables and headings, so these conventions are part of the contract:

- **Stories** (`user-stories.md`): a `### US-AREA-NNN Title` heading followed by `- **Field:** value` lines for Persona, Requirement, Priority, MVP, Rules, Owner, Depends on, Test, Story and Criteria, and numbered criteria beneath `Criteria`.
- **Story index** (`user-stories.md`): rows like `| REQ-X | US-X-001 to US-X-007 |`.
- **Business rules** (`business-rules.md`): rows starting `| BR-AREA-NNN |` with five columns: ID, rule, owner, test, enforcement.
- **Features** (`features.md`): rows starting `| FEAT-NN |` with six columns, plus the module table whose first column is the module name in backticks, and the "Ownership check" section.
- **Enforcement points** (`tiers.md`): rows starting `| EP-NAME |`.
- **Engineering rules** (`docs/development/*.md`): rows starting `| ENG-AREA-NNN |` with four columns: ID, rule, tag, tool or verification.
- **ADRs** (`docs/adr`): files named `NNNN-title.md` using the template in `docs/adr/README.md`, with a `- Status:` line starting with Proposed, Accepted, Rejected, Deprecated or Superseded by ADR-NNNN.
- **Architecture documents** (`docs/architecture`): diagrams are preceded by `*Diagram: caption*`. State machines use `<!-- STATES:name: a, b, c -->` and `<!-- TRANSITIONS:name -->` followed by a `| From | Event | To |` table. Risk rows start `| R-NN |` with eight columns. Decision rows start `| DN |` with seven columns.

If a format changes on purpose, update the script in the same pull request.

## Extending it

- Add new checks as functions that call `err(category, message)` and register the category in the list near the end of the file.
- Add a new generated block by adding markers to the target document and an entry to the `generated` list.
- Keep it dependency-free. Adding a package here is a new dependency and needs approval.

## What it does not check

- Whether the content is correct, only whether it is consistent and complete.
- Rule coverage by tests (every `unit` or `integration` rule cited in a test file). That check needs the code, and is added in roadmap phase 04 (ENG-TST-003).
- Accessibility, security or WCAG conformance. See the engineering standards.
