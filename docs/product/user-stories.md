# StudioQuest User Stories and Acceptance Criteria

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md). Rules are in [business-rules.md](business-rules.md). Requirement-to-story-to-rule mapping is in [traceability.md](traceability.md). The MVP story set and dependency check are in [mvp.md](mvp.md).

## Conventions

- Story IDs are `US-<AREA>-<NNN>` and are never reused or renumbered.
- **Priority** uses MoSCoW: Must, Should, Could.
- **MVP** is `Yes (...)` with the MVP step(s) from [mvp.md](mvp.md), or `No`.
- **Rules** lists the business rules the story exercises. Every story cites at least one.
- **Depends on** lists the stories that must exist first. An MVP story depends only on MVP stories, and the dependency graph is acyclic.
- **Test** is the expected test categories (`unit`, `integration`, `e2e`).
- Criteria are written as Given / When / Then and are verifiable.
- Personas: beginner engineer, intermediate / home-studio engineer, pro engineer, full studio engineer (see [personas.md](personas.md)).
- "Backend rejects" means the backend enforcement point named in the cited rule, not the UI.

## Story index by requirement

| Requirement | Stories |
|---|---|
| REQ-PRF | US-PRF-001 to US-PRF-002 |
| REQ-PRJ | US-PRJ-001 to US-PRJ-008 |
| REQ-TPL | US-TPL-001 to US-TPL-003 |
| REQ-WFC | US-WFC-001 to US-WFC-004 |
| REQ-CTP | US-CTP-001 to US-CTP-005 |
| REQ-TIER | US-TIER-001 to US-TIER-008 |
| REQ-EST | US-EST-001 to US-EST-007 |
| REQ-KNW | US-KNW-001 to US-KNW-007 |
| REQ-TSK | US-TSK-001 to US-TSK-006 |
| REQ-TMR | US-TMR-001 to US-TMR-014 |
| REQ-REC | US-REC-001 to US-REC-011 |
| REQ-SYN | US-SYN-001 to US-SYN-013 |
| REQ-CNF | US-CNF-001 to US-CNF-010 |
| REQ-ANA | US-ANA-001 to US-ANA-009 |
| REQ-DAT | US-DAT-001 to US-DAT-004 |

---

## REQ-PRF: Engineer profile

### US-PRF-001 Create an engineer profile
- **Persona:** Beginner
- **Requirement:** REQ-PRF
- **Priority:** Must
- **MVP:** Yes (step 1)
- **Rules:** BR-PRF-001, BR-PRF-003
- **Owner:** identity
- **Depends on:** none
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want to create a profile and choose my experience level, so that the application can adapt guidance and estimates to me.
- **Criteria:**
  1. Given I have signed in for the first time, When I open the application, Then I am asked to create a profile before I can create a project.
  2. Given I am creating a profile, When I choose an engineer level, Then the only choices are `beginner`, `intermediate` and `pro`.
  3. Given I submit a profile with a level, When it is saved, Then my profile shows that level.

### US-PRF-002 Change my experience level
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-PRF
- **Priority:** Should
- **MVP:** Yes (step 1)
- **Rules:** BR-PRF-002
- **Owner:** identity
- **Depends on:** US-PRF-001
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want to change my level as I grow, so that guidance and estimates stay appropriate.
- **Criteria:**
  1. Given I have a profile at level `intermediate`, When I change it to `pro`, Then knowledge content and estimates use `pro` from then on.
  2. Given I have recorded time entries and completed tasks, When I change my level, Then my recorded data does not change.

---

## REQ-PRJ: Project hierarchy

### US-PRJ-001 Create a standalone project
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-PRJ
- **Priority:** Must
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-001, BR-PRJ-002, BR-PRJ-003
- **Owner:** projects
- **Depends on:** US-PRF-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want to create a project with no client and no album, so that I can start working without extra setup.
- **Criteria:**
  1. Given I have a profile, When I create a project with only a name, Then the project is saved with no client and no songs.
  2. Given a project has no client, When I view it, Then no client field is required or shown as missing.

### US-PRJ-002 Create a client, project and song
- **Persona:** Pro
- **Requirement:** REQ-PRJ
- **Priority:** Must
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-001, BR-PRJ-002
- **Owner:** projects
- **Depends on:** US-PRJ-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to organize work by client, project and song, so that I can find and report on work per client.
- **Criteria:**
  1. Given I have a profile, When I create a client and then a project for that client, Then the project is linked to the client.
  2. Given a project exists, When I add a song to it, Then the song belongs to the project.
  3. Given a song exists, When I view the hierarchy, Then I see client, project and song in that order.

### US-PRJ-003 Create multi-song projects, EPs and albums
- **Persona:** Pro
- **Requirement:** REQ-PRJ
- **Priority:** Must
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-003, BR-PRJ-007
- **Owner:** projects
- **Depends on:** US-PRJ-002
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want a project to hold several songs and carry a collection label, so that I can manage EPs and albums.
- **Criteria:**
  1. Given a project exists, When I add four songs, Then all four songs belong to the project.
  2. Given a project exists, When I set its collection to EP or album, Then the label is saved and no other field becomes required.
  3. Given a project has no collection label, When I view it, Then it behaves as a normal project.

### US-PRJ-004 Use a project-level workflow with song workflows
- **Persona:** Pro
- **Requirement:** REQ-PRJ
- **Priority:** Should
- **MVP:** Yes (step 3)
- **Rules:** BR-PRJ-004, BR-PRJ-005
- **Owner:** projects
- **Depends on:** US-PRJ-003, US-TPL-001, US-EST-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want workflows on individual songs and on the whole project, so that album-level work such as sequencing is tracked next to song work.
- **Criteria:**
  1. Given a project with two songs, When I add a mixing workflow to each song and a mastering workflow to the project, Then the project holds all three workflows.
  2. Given the three workflows have estimates of 4 h, 5 h and 3 h, When I view the project total, Then it shows 12 h.
  3. Given the same workflows have tracked time, When I view the project total, Then tracked time is the sum of all three.

### US-PRJ-005 Run an internal production project with no songs
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-PRJ
- **Priority:** Should
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-003, BR-PRJ-004
- **Owner:** projects
- **Depends on:** US-PRJ-001, US-TPL-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want a project with no songs and a project-level workflow, so that I can track my own production work.
- **Criteria:**
  1. Given a project with no songs, When I add a workflow, Then it attaches to the project.
  2. Given the project has no songs, When I track time on a task, Then the time counts toward the project total.

### US-PRJ-006 Single-song project without extra layers
- **Persona:** Beginner
- **Requirement:** REQ-PRJ
- **Priority:** Should
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-008
- **Owner:** projects
- **Depends on:** US-PRJ-002
- **Test:** e2e
- **Story:** As a beginner engineer, I want a single-song project to feel simple, so that I am not asked about structure I do not need.
- **Criteria:**
  1. Given I create a single-song project, When I open it, Then I can reach its workflow without navigating a separate song list.
  2. Given the project has one song, When I add a second song, Then the song layer becomes visible.

### US-PRJ-007 Add project notes
- **Persona:** Pro
- **Requirement:** REQ-PRJ
- **Priority:** Must
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-009, BR-WFC-002
- **Owner:** projects
- **Depends on:** US-PRJ-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to add notes to a project, so that I keep client feedback and decisions with the work.
- **Criteria:**
  1. Given a project exists, When I add a note, Then the note is saved on the project.
  2. Given I am on the Free tier, When I add a project note, Then it is allowed.
  3. Given I edit a note, When I save it, Then the note records the version it was based on.

### US-PRJ-008 Extension points exist without deferred features
- **Persona:** Full studio
- **Requirement:** REQ-PRJ
- **Priority:** Should
- **MVP:** Yes (step 2)
- **Rules:** BR-PRJ-010, BR-ENT-011
- **Owner:** projects
- **Depends on:** US-PRJ-001
- **Test:** unit
- **Story:** As the product owner, I want the data model to leave room for team and DAW capabilities, so that adding them later does not require redesign.
- **Criteria:**
  1. Given the project data model, When I inspect it, Then an optional `organizationId` and an optional `externalRefs` field exist and are unused in the MVP.
  2. Given the MVP user interface, When I look for team sharing or DAW linking, Then no such control exists.
  3. Given a project created without these fields, When I use the application, Then behavior is unaffected.

---

## REQ-TPL: Built-in templates

### US-TPL-001 Select a built-in template
- **Persona:** Beginner
- **Requirement:** REQ-TPL
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-TPL-003, BR-TPL-005
- **Owner:** workflow-engine
- **Depends on:** US-PRJ-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want to choose a professionally designed template for recording, editing, mixing or mastering, so that I start with a proven process.
- **Criteria:**
  1. Given I have a project, When I open the template catalog, Then recording, editing, mixing and mastering templates are listed.
  2. Given I select a template, When I confirm, Then a workflow is created on the project and records the template ID and version.
  3. Given I am on the Free tier, When I open the catalog, Then every built-in template is available.

### US-TPL-002 Template versions are retained
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-TPL
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-TPL-001, BR-TPL-002, BR-TPL-006
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want my projects to keep the template version they started from, so that my in-progress work does not change under me.
- **Criteria:**
  1. Given a workflow was created from template version 1, When version 2 of the template is published, Then the workflow still references version 1.
  2. Given version 1 exists, When a new version is published, Then version 1 remains unchanged and readable.
  3. Given I start a new workflow after version 2 is published, When I select the template, Then the workflow references version 2.

### US-TPL-003 Basic adjustments leave the template unchanged
- **Persona:** Beginner
- **Requirement:** REQ-TPL
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-TPL-004, BR-WFC-002
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001
- **Test:** unit, integration
- **Story:** As a beginner engineer, I want to reorder tasks and adjust a project to fit my session, so that the workflow matches what I am doing without changing the template.
- **Criteria:**
  1. Given a workflow from a built-in template, When I reorder two tasks inside a workflow phase, Then the order changes in my workflow only.
  2. Given I reordered tasks in project A, When I start a new workflow from the same template in project B, Then project B shows the original order.
  3. Given I adjusted a workflow, When I read the source template version, Then it is unchanged.
  4. Given I am on the Free tier, When I try to move a task into a different workflow phase, Then the backend rejects the change and the workflow is unchanged.

---

## REQ-WFC: Workflow composition and customization

### US-WFC-001 Combine built-in templates into a project workflow
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-WFC
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-WFC-001, BR-WFC-003
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001, US-TIER-004
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want to combine, for example, editing and mixing templates into one workflow, so that a project covers several stages.
- **Criteria:**
  1. Given I am on the Pro tier, When I select an editing and a mixing template and confirm, Then one workflow is created containing the workflow phases of both.
  2. Given the workflow is created, When I inspect it, Then it records both template IDs and versions.
  3. Given I am on the Studio tier, When I combine templates, Then it works the same as Pro.

### US-WFC-002 Fully customize a project workflow
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-WFC
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-WFC-001, BR-WFC-004, BR-TPL-004, BR-PRJ-006
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001, US-TIER-004
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want to add, remove and reorder workflow phases and tasks, including my own tasks, so that the workflow fits how I work.
- **Criteria:**
  1. Given I am on the Pro tier, When I add a workflow phase and a custom task, Then both appear in my workflow.
  2. Given I remove a workflow phase, When I view the workflow, Then the workflow phase and its tasks are gone from my workflow only.
  3. Given I customized a workflow, When I view the source template, Then it is unchanged.
  4. Given a workflow phase or task, When I look for a way to manage it outside its workflow, Then none exists, because workflow phases and tasks only exist inside a workflow.

### US-WFC-003 Free tier cannot compose or fully customize
- **Persona:** Beginner
- **Requirement:** REQ-WFC
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-WFC-002, BR-WFC-005, BR-WFC-006
- **Owner:** entitlements
- **Depends on:** US-WFC-001, US-TIER-004
- **Test:** integration, e2e
- **Story:** As a beginner engineer on the Free tier, I want a clear explanation when a capability needs a higher tier, so that I know what is available.
- **Criteria:**
  1. Given I am on the Free tier, When I try to combine two templates, Then the UI explains the capability is available on Pro and Studio.
  2. Given a Free client sends a request that adds a workflow phase, When the backend processes it, Then the backend rejects the request and the workflow is unchanged.
  3. Given the request was rejected, When I view the workflow, Then it is exactly as before.

### US-WFC-004 Composed workflows keep all sources
- **Persona:** Pro
- **Requirement:** REQ-WFC
- **Priority:** Should
- **MVP:** Yes (step 3)
- **Rules:** BR-WFC-003, BR-TPL-003, BR-TPL-006
- **Owner:** workflow-engine
- **Depends on:** US-WFC-001
- **Test:** unit
- **Story:** As a pro engineer, I want a composed workflow to remember every template it came from, so that I can trace where each part originated.
- **Criteria:**
  1. Given a workflow composed from three templates, When I view its sources, Then all three template IDs and versions are listed.
  2. Given one source template gets a new version, When I view the workflow, Then it still lists the original version.

---

## REQ-CTP: Reusable custom templates

Custom templates are not part of the MVP experience. These stories fix the behavior so the data model and entitlement configuration are ready.

### US-CTP-001 Save a workflow as a custom template
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-CTP
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-CTP-001, BR-CTP-002
- **Owner:** workflow-engine
- **Depends on:** US-WFC-002
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want to save a customized workflow as a reusable template, so that I can reuse my process.
- **Criteria:**
  1. Given I am on the Pro tier and have a customized workflow, When I save it as a template, Then a custom template version 1 is created.
  2. Given the template exists, When I start a new project workflow from it, Then the workflow references the template ID and version.

### US-CTP-002 Editing a custom template creates a new version
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-CTP
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-CTP-002, BR-CTP-003
- **Owner:** workflow-engine
- **Depends on:** US-CTP-001
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want edits to my template to create a new version, so that earlier projects keep the version they used.
- **Criteria:**
  1. Given a custom template version 1 used by a project, When I edit and save the template, Then version 2 exists and version 1 is unchanged.
  2. Given the project used version 1, When I view its workflow, Then it still references version 1.

### US-CTP-003 Pro limit of 25 custom templates
- **Persona:** Pro
- **Requirement:** REQ-CTP
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-CTP-001, BR-CTP-004
- **Owner:** entitlements
- **Depends on:** US-CTP-001
- **Test:** integration
- **Story:** As a pro engineer, I want a clear limit on custom templates, so that I know when I reach it.
- **Criteria:**
  1. Given I am on the Pro tier with 24 custom templates, When I save a 25th, Then it succeeds.
  2. Given I have 25 custom templates, When I try to save a 26th, Then the backend rejects it and the UI explains the limit.
  3. Given I have 25 templates, When I save a new version of an existing template, Then it succeeds and the count stays 25.

### US-CTP-004 Free tier has no custom templates
- **Persona:** Beginner
- **Requirement:** REQ-CTP
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-CTP-001
- **Owner:** entitlements
- **Depends on:** US-CTP-001
- **Test:** integration
- **Story:** As a beginner engineer on the Free tier, I want to understand that reusable custom templates need a higher tier, so that I am not surprised.
- **Criteria:**
  1. Given I am on the Free tier, When I try to save a custom template, Then the backend rejects the request.
  2. Given the request was rejected, When I view my templates, Then no custom template exists.

### US-CTP-005 Downgrade keeps custom templates usable
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-CTP
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-CTP-005, BR-ENT-003
- **Owner:** entitlements
- **Depends on:** US-CTP-003
- **Test:** integration
- **Story:** As an intermediate / home-studio engineer who downgrades, I want my existing templates to remain readable, so that my projects are not broken.
- **Criteria:**
  1. Given I have 10 custom templates and my tier changes to Free, When I open my templates, Then all 10 are readable.
  2. Given those templates are used in projects, When I open the projects, Then the workflows still work.
  3. Given my tier is Free, When I try to create an 11th template, Then the backend rejects it.

---

## REQ-TIER: Subscription tiers

### US-TIER-001 All tiers get all built-in templates
- **Persona:** Beginner
- **Requirement:** REQ-TIER
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-TPL-005, BR-ENT-002
- **Owner:** entitlements
- **Depends on:** US-TPL-001, US-TIER-004
- **Test:** integration
- **Story:** As a beginner engineer on the Free tier, I want access to the same built-in templates as paid tiers, so that I can start with the best process.
- **Criteria:**
  1. Given a Free, a Pro and a Studio engineer, When each lists built-in templates, Then all three see the same set of templates.
  2. Given I am on the Free tier, When I create a workflow from a built-in template, Then the backend accepts it.
  3. Given the entitlement configuration, When I read it for each tier, Then built-in template access is granted to every tier with no limit.

### US-TIER-002 Active project and client limits on Free
- **Persona:** Beginner
- **Requirement:** REQ-TIER
- **Priority:** Must
- **MVP:** Yes (step 2)
- **Rules:** BR-ENT-003, BR-ENT-004, BR-ENT-008, BR-ENT-009
- **Owner:** entitlements
- **Depends on:** US-PRJ-001, US-TIER-004
- **Test:** integration, e2e
- **Story:** As a beginner engineer on the Free tier, I want to understand the project limit, so that I can plan my work.
- **Criteria:**
  1. Given I am on the Free tier with 2 active projects, When I create a third, Then it succeeds.
  2. Given I have 3 active projects, When I create a fourth, Then the backend rejects it and the UI explains the limit.
  3. Given the fourth was rejected, When I open my existing projects, Then all three remain readable and editable.
  4. Given I am on the Free tier with 3 clients, When I create a fourth client, Then the backend rejects it and the existing clients remain readable and editable.

### US-TIER-003 Over-limit data stays readable after a downgrade
- **Persona:** Pro
- **Requirement:** REQ-TIER
- **Priority:** Should
- **MVP:** Yes (step 2)
- **Rules:** BR-ENT-003
- **Owner:** entitlements
- **Depends on:** US-TIER-002
- **Test:** integration
- **Story:** As a pro engineer who moves to Free, I want my existing data to stay available, so that I do not lose work.
- **Criteria:**
  1. Given I have 6 active projects and my tier becomes Free, When I open my projects, Then all 6 are readable.
  2. Given the same state, When I try to create a new project, Then the backend rejects it.
  3. Given the same state, When I edit an existing project, Then the edit succeeds.

### US-TIER-004 Admin sets a tier in development and staging
- **Persona:** Pro
- **Requirement:** REQ-TIER
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-ENT-007, BR-ENT-002
- **Owner:** entitlements
- **Depends on:** US-PRF-001
- **Test:** integration
- **Story:** As a pro engineer testing the product, I want my tier to be set by an administrator in non-production environments, so that I can verify tier behavior before payments exist.
- **Criteria:**
  1. Given an administrator sets my tier to Pro in staging, When I sign in, Then the Pro entitlements apply.
  2. Given I am in any environment, When I look for a payment or checkout screen, Then none exists.
  3. Given an entitlement limit is changed in configuration data, When the backend next reads it, Then the new limit applies without a code change.

### US-TIER-005 Entitlements cannot be bypassed from the client
- **Persona:** Pro
- **Requirement:** REQ-TIER
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-ENT-001, BR-ENT-012
- **Owner:** entitlements
- **Depends on:** US-TIER-002
- **Test:** integration
- **Story:** As the product owner, I want entitlements enforced by the backend, so that a modified client cannot exceed its tier.
- **Criteria:**
  1. Given a Free user with 3 active projects, When a modified client sends a create-project request directly, Then the backend rejects it.
  2. Given a Free user, When a modified client sends a workflow write that composes templates, Then the backend rejects it.
  3. Given the requests were rejected, When I read the data, Then nothing has changed.

### US-TIER-006 Entitlements are decided at sync time for offline work
- **Persona:** Pro
- **Requirement:** REQ-TIER
- **Priority:** Should
- **MVP:** Yes (step 10)
- **Rules:** BR-ENT-005, BR-ENT-006
- **Owner:** entitlements
- **Depends on:** US-TIER-002, US-TMR-003, US-SYN-005
- **Test:** integration
- **Story:** As a pro engineer who goes offline, I want to be able to finish my active work even if my tier changes meanwhile, so that I do not lose time data.
- **Criteria:**
  1. Given I am offline with a running timer and my tier is downgraded on the server, When I stop the timer offline, Then the stop is accepted locally.
  2. Given I reconnect, When the outbox synchronizes, Then the backend accepts the timer events.
  3. Given I created a new project offline that exceeds the new limit, When it synchronizes, Then the backend decides and the result is shown to me; no timer event is discarded.

### US-TIER-007 Free tier time history window
- **Persona:** Beginner
- **Requirement:** REQ-TIER
- **Priority:** Could
- **MVP:** No
- **Rules:** BR-ENT-010
- **Owner:** entitlements
- **Depends on:** US-TMR-003
- **Test:** integration
- **Story:** As a beginner engineer on the Free tier, I want to see my last 90 days of time history, so that I have useful context.
- **Criteria:**
  1. Given I am on the Free tier with entries 20 days and 120 days old, When I open my time history, Then the 20-day entry is shown.
  2. Given the same state, When I open my time history, Then the 120-day entry is not shown, and no entry is deleted.

### US-TIER-008 Studio-only capabilities are labelled as planned
- **Persona:** Full studio
- **Requirement:** REQ-TIER
- **Priority:** Must
- **MVP:** Yes (step 3)
- **Rules:** BR-ENT-011, BR-CTP-006
- **Owner:** entitlements
- **Depends on:** US-TIER-004, US-WFC-001
- **Test:** integration, e2e
- **Story:** As a full studio engineer, I want to know which team features are planned, so that I can judge the product honestly.
- **Criteria:**
  1. Given I am on the Studio tier, When I look for seats, team permissions or shared templates, Then they are shown as "planned, deferred" and nothing works.
  2. Given I am on the Studio tier as a single user, When I compose a workflow, Then it behaves like Pro.
  3. Given I am on the Studio tier, When I look at the custom template limit, Then unlimited custom templates is shown as a future capability, and the Pro limit of 25 applies until it exists.

---

## REQ-EST: Estimation

### US-EST-001 Receive a recommended time estimate
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-EST
- **Priority:** Must
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-004, BR-EST-005
- **Owner:** estimation-engine
- **Depends on:** US-TPL-001, US-PRF-001
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want a recommended time for my workflow, so that I can plan and quote.
- **Criteria:**
  1. Given I create a workflow, When it is saved, Then I see a total time estimate.
  2. Given the same workflow, level and ruleset, When the estimate is computed twice, Then the result is identical.

### US-EST-002 Per-step estimate with explanation
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-EST
- **Priority:** Must
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-001, BR-EST-006
- **Owner:** estimation-engine
- **Depends on:** US-EST-001, US-TIER-004
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer on Pro, I want estimates per workflow phase and task with explanations, so that I understand them.
- **Criteria:**
  1. Given I am on the Pro tier, When I open a workflow, Then every workflow phase and task shows an estimate.
  2. Given I open an estimate, When I choose to see why, Then I see the rules and inputs that produced it.
  3. Given I am on the Studio tier, When I open a workflow, Then I see the same detail as Pro.

### US-EST-003 Estimates record the ruleset version
- **Persona:** Pro
- **Requirement:** REQ-EST
- **Priority:** Must
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-003, BR-EST-001
- **Owner:** estimation-engine
- **Depends on:** US-EST-001
- **Test:** unit
- **Story:** As a pro engineer, I want each estimate tied to the ruleset that produced it, so that I can compare it with actual time later.
- **Criteria:**
  1. Given an estimate is produced, When I inspect it, Then it records the ruleset version.
  2. Given the ruleset is updated, When I view an older estimate, Then it still shows its original ruleset version.

### US-EST-004 Free tier receives a basic estimate
- **Persona:** Beginner
- **Requirement:** REQ-EST
- **Priority:** Must
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-006
- **Owner:** estimation-engine
- **Depends on:** US-EST-001, US-TIER-004
- **Test:** integration
- **Story:** As a beginner engineer on Free, I want a total time estimate, so that I have a rough sense of the work.
- **Criteria:**
  1. Given I am on the Free tier, When I open a workflow, Then I see a total estimate.
  2. Given I am on the Free tier, When I request per-step estimates from the backend, Then the backend does not return them.

### US-EST-005 Override a task's time budget
- **Persona:** Beginner
- **Requirement:** REQ-EST
- **Priority:** Must
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-007, BR-WFC-002
- **Owner:** estimation-engine
- **Depends on:** US-EST-001
- **Test:** unit, integration
- **Story:** As a beginner engineer, I want to set my own time budget for a task, so that the plan reflects my situation.
- **Criteria:**
  1. Given a task with an estimated budget, When I override it with another value, Then the task shows my value.
  2. Given I overrode a budget, When I view the original estimate, Then it is still available and unchanged.
  3. Given I am on the Free tier, When I override a budget, Then it is allowed.

### US-EST-006 Estimates reflect the engineer level
- **Persona:** Beginner
- **Requirement:** REQ-EST
- **Priority:** Should
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-005, BR-PRF-002
- **Owner:** estimation-engine
- **Depends on:** US-EST-001
- **Test:** unit
- **Story:** As a beginner engineer, I want estimates that fit my experience, so that they are realistic for me.
- **Criteria:**
  1. Given identical workflows for a `beginner` and a `pro`, When estimates are computed, Then the rules applied for level are listed in each explanation.
  2. Given I change my level, When a new estimate is computed, Then it uses the new level.

### US-EST-007 Estimation rules are data
- **Persona:** Pro
- **Requirement:** REQ-EST
- **Priority:** Should
- **MVP:** Yes (step 4)
- **Rules:** BR-EST-002, BR-EST-004
- **Owner:** estimation-engine
- **Depends on:** US-EST-001
- **Test:** unit
- **Story:** As the product owner, I want estimation rules stored as data, so that I can improve them without rewriting code.
- **Criteria:**
  1. Given a ruleset in which one rule's value is changed, When an estimate is computed, Then the estimate changes without any code change.
  2. Given the estimation module, When I inspect its source, Then no estimation constant is hardcoded outside the ruleset.

---

## REQ-KNW: Engineering knowledge

### US-KNW-001 View structured guidance for a task
- **Persona:** Beginner
- **Requirement:** REQ-KNW
- **Priority:** Must
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-001
- **Owner:** knowledge
- **Depends on:** US-TPL-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want guidance on each task, so that I know what to do and what good looks like.
- **Criteria:**
  1. Given I open a task, When I open its guidance, Then I see objective, recommended techniques, step-by-step guidance, educational explanation, listening criteria, completion criteria, common mistakes and optional advanced techniques.
  2. Given a section has no content, When I open the guidance, Then the section is omitted without an error.

### US-KNW-002 Guidance depth adapts to my level
- **Persona:** Beginner
- **Requirement:** REQ-KNW
- **Priority:** Must
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-002
- **Owner:** knowledge
- **Depends on:** US-KNW-001, US-PRF-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want fuller explanations, and as a pro engineer concise ones, so that guidance fits me.
- **Criteria:**
  1. Given a task with level variants, When a `beginner` and a `pro` open the guidance, Then each sees the variant written for their level.
  2. Given I change my level, When I reopen the guidance, Then it shows the variant for the new level.

### US-KNW-003 Level fallback when a variant is missing
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-KNW
- **Priority:** Should
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-002
- **Owner:** knowledge
- **Depends on:** US-KNW-002
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want guidance to appear even when my level has no variant, so that I am never left without help.
- **Criteria:**
  1. Given a section only has `beginner` and `pro` variants, When an `intermediate` engineer opens it, Then a variant is shown according to the level fallback rule.
  2. Given a section has no variants at all, When I open it, Then it is omitted.

### US-KNW-004 Tasks keep their content version
- **Persona:** Pro
- **Requirement:** REQ-KNW
- **Priority:** Should
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-004, BR-KNW-003
- **Owner:** knowledge
- **Depends on:** US-KNW-001
- **Test:** unit
- **Story:** As a pro engineer, I want guidance on my tasks to stay stable, so that it does not change mid-project.
- **Criteria:**
  1. Given a task was created with content version 1, When version 2 is published, Then the task still shows version 1.
  2. Given version 2 is available, When I choose to update the task, Then it shows version 2.

### US-KNW-005 Core library on Free, full library on Pro and Studio
- **Persona:** Beginner
- **Requirement:** REQ-KNW
- **Priority:** Should
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-006
- **Owner:** knowledge
- **Depends on:** US-KNW-001, US-TIER-004
- **Test:** integration
- **Story:** As a beginner engineer, I want the core guidance for free, so that I can learn the fundamentals.
- **Criteria:**
  1. Given I am on the Free tier, When I open core library content, Then it is shown.
  2. Given I am on the Free tier, When I request content outside the core library from the backend, Then the backend does not return it.
  3. Given I am on the Pro tier, When I open any library content, Then it is shown.

### US-KNW-006 Guidance is available offline
- **Persona:** Pro
- **Requirement:** REQ-KNW
- **Priority:** Should
- **MVP:** Yes (step 10)
- **Rules:** BR-KNW-007
- **Owner:** knowledge
- **Depends on:** US-KNW-001, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer working without a connection, I want task guidance to stay available, so that I can keep working.
- **Criteria:**
  1. Given a workflow is active and I have opened it online, When I go offline, Then guidance for its tasks is still shown.
  2. Given guidance for a task was never loaded, When I am offline and open it, Then I see a clear message that it is not available offline.

### US-KNW-007 New content needs no workflow engine change
- **Persona:** Pro
- **Requirement:** REQ-KNW
- **Priority:** Should
- **MVP:** Yes (step 5)
- **Rules:** BR-KNW-003
- **Owner:** knowledge
- **Depends on:** US-KNW-001
- **Test:** unit, integration
- **Story:** As the product owner, I want to add educational content without touching workflow logic, so that content can grow quickly.
- **Criteria:**
  1. Given a new content version is published for a task, When the workflow engine loads templates, Then template definitions are unchanged.
  2. Given the workflow engine module, When I inspect its dependencies, Then it references content only by ID and version.

---

## REQ-TSK: Task completion

### US-TSK-001 Complete a task with a checklist
- **Persona:** Beginner
- **Requirement:** REQ-TSK
- **Priority:** Must
- **MVP:** Yes (step 6)
- **Rules:** BR-TSK-001, BR-TSK-002, BR-KNW-005
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001, US-KNW-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want a checklist from the completion criteria, so that I know when a task is done.
- **Criteria:**
  1. Given a task has completion criteria, When I open it, Then the checklist lists each criterion.
  2. Given some required items are unchecked, When I try to mark the task complete, Then it is not completed and the unchecked items are shown.
  3. Given all required items are checked, When I mark it complete, Then the state becomes `complete`.

### US-TSK-002 Reopen a completed task
- **Persona:** Pro
- **Requirement:** REQ-TSK
- **Priority:** Should
- **MVP:** Yes (step 6)
- **Rules:** BR-TSK-002, BR-TSK-004
- **Owner:** workflow-engine
- **Depends on:** US-TSK-001
- **Test:** unit
- **Story:** As a pro engineer, I want to reopen a task after client feedback, so that the extra work is recorded.
- **Criteria:**
  1. Given a task is `complete`, When I reopen it, Then its state becomes `in progress`.
  2. Given I reopened it, When I view its history, Then one revision is recorded.
  3. Given I reopen it again later, When I view its history, Then two revisions are recorded.

### US-TSK-003 Skip a task
- **Persona:** Beginner
- **Requirement:** REQ-TSK
- **Priority:** Must
- **MVP:** Yes (step 6)
- **Rules:** BR-TSK-003, BR-TSK-002
- **Owner:** workflow-engine
- **Depends on:** US-TPL-001
- **Test:** unit, integration
- **Story:** As a beginner engineer, I want to skip a task that does not apply, so that the workflow fits my project.
- **Criteria:**
  1. Given a task is `not started`, When I skip it, Then its state becomes `skipped`.
  2. Given a task is `skipped`, When I unskip it, Then its state becomes `not started`.
  3. Given I am on the Free tier, When I skip a task, Then it is allowed.

### US-TSK-004 Invalid task transitions are rejected
- **Persona:** Pro
- **Requirement:** REQ-TSK
- **Priority:** Must
- **MVP:** Yes (step 6)
- **Rules:** BR-TSK-002
- **Owner:** workflow-engine
- **Depends on:** US-TSK-001
- **Test:** unit
- **Story:** As the product owner, I want task states to follow valid transitions, so that data stays consistent.
- **Criteria:**
  1. Given a task is `not started`, When a change to `complete` is requested, Then it is rejected.
  2. Given a task is `complete`, When a change to `skipped` is requested, Then it is rejected.
  3. Given a task is `in progress`, When a change to `complete` is requested with all required items checked, Then it is accepted.

### US-TSK-005 Flag a task for later review
- **Persona:** Pro
- **Requirement:** REQ-TSK
- **Priority:** Must
- **MVP:** Yes (step 9)
- **Rules:** BR-TSK-005
- **Owner:** workflow-engine
- **Depends on:** US-TSK-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to flag a task to return to later, so that I keep moving without forgetting it.
- **Criteria:**
  1. Given a task in any state, When I flag it with a note, Then the flag and note are saved.
  2. Given a task is flagged, When I change its state, Then the flag remains.
  3. Given a task is flagged, When I clear the flag, Then it no longer shows as flagged.

### US-TSK-006 Review flagged tasks
- **Persona:** Pro
- **Requirement:** REQ-TSK
- **Priority:** Must
- **MVP:** Yes (step 9)
- **Rules:** BR-TSK-005
- **Owner:** workflow-engine
- **Depends on:** US-TSK-005
- **Test:** e2e
- **Story:** As a pro engineer, I want to see all flagged tasks in a project, so that I can review them before delivery.
- **Criteria:**
  1. Given a project has three flagged tasks, When I open the flagged list, Then all three are shown with their notes.
  2. Given I clear one flag, When I reopen the list, Then two remain.

---

## REQ-TMR: Timers and time tracking

### US-TMR-001 Start a timer on a task
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-001, BR-TMR-002, BR-TMR-011, BR-TSK-007
- **Owner:** time-tracking
- **Depends on:** US-TSK-001, US-SYN-012
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want to start a timer on a task, so that my actual time is recorded.
- **Criteria:**
  1. Given a `not started` task, When I start a timer on it, Then a `start` event is recorded and the task becomes `in progress`.
  2. Given a timer is started, When I look at the event, Then it has a client-generated ID.
  3. Given I start a timer, When I view the timer, Then it is attached to exactly one task.

### US-TMR-002 Pause and resume a timer
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-TMR-002, BR-TMR-008
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want to pause and resume, so that breaks are not counted.
- **Criteria:**
  1. Given a running timer, When I pause it, Then a `pause` event is recorded and elapsed time stops increasing.
  2. Given a paused timer, When I resume it, Then a `resume` event is recorded and elapsed time increases again.
  3. Given a timer was paused for 10 minutes, When I stop it, Then the paused time is not part of the time entry.

### US-TMR-003 Stop a timer and create a time entry
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-002, BR-TMR-008
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to stop a timer and get a time entry, so that my work is recorded for review.
- **Criteria:**
  1. Given a running timer, When I stop it, Then a `stop` event is recorded and a time entry exists for the task.
  2. Given the time entry exists, When I inspect it, Then its duration equals the elapsed time derived from the events.
  3. Given an entry exists, When I look for a way to edit or delete its original events, Then none exists, and corrections are made with adjustments (US-TMR-011).

### US-TMR-004 Only one active timer per user
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-001, BR-TMR-012
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want only one timer to run at a time, so that my time is not double counted.
- **Criteria:**
  1. Given a timer is running on task A, When I start a timer on task B, Then I am asked to stop or pause the timer on task A first.
  2. Given I confirm stopping the timer on task A, When task B starts, Then only one timer is active.
  3. Given the backend receives a second `start` for a user with an active timer, When it processes the request, Then the backend rejects it.

### US-TMR-005 Events record both clocks
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-003, BR-TMR-004
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit
- **Story:** As the product owner, I want each timer event to record a wall-clock time and a monotonic reading, so that elapsed time is reliable.
- **Criteria:**
  1. Given any timer event, When I inspect it, Then it has a UTC wall-clock timestamp, a monotonic reading, a device ID and a runtime ID.
  2. Given two events in different runtimes, When elapsed time is computed, Then the monotonic readings are not compared.

### US-TMR-006 Elapsed time is not affected by clock changes
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Should
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-004, BR-TMR-008
- **Owner:** time-tracking
- **Depends on:** US-TMR-005
- **Test:** unit
- **Story:** As a pro engineer, I want elapsed time to stay correct if the system clock changes, so that daylight saving or clock sync does not distort my time.
- **Criteria:**
  1. Given a timer is running in one runtime, When the device wall clock jumps forward by one hour, Then elapsed time still reflects the monotonic clock.
  2. Given the same state, When the wall clock jumps backward, Then elapsed time does not decrease.

### US-TMR-007 Timer state survives a restart
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-TMR-006, BR-TMR-010
- **Owner:** time-tracking
- **Depends on:** US-TMR-001, US-SYN-012
- **Test:** integration, e2e
- **Story:** As a pro engineer, I want my timer to survive closing the browser, so that I never lose a session.
- **Criteria:**
  1. Given a timer is running, When I close and reopen the browser, Then the timer state is found in IndexedDB.
  2. Given the timer state was found, When the application starts, Then I am shown the recovery prompt (US-REC-001) and the session is not reset.

### US-TMR-008 Heartbeat while a timer runs
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-TMR-007
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit, integration
- **Story:** As the product owner, I want a local heartbeat while a timer runs, so that recovery can bound how much time could be wrong.
- **Criteria:**
  1. Given a running timer, When the configured interval passes, Then a last-known-alive timestamp is written to IndexedDB.
  2. Given the device is offline, When the timer runs, Then heartbeats are still written and no network call is made.
  3. Given the interval configuration is changed, When the timer runs, Then heartbeats follow the new interval.

### US-TMR-009 Timer events are never silently changed
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-002, BR-TMR-010
- **Owner:** time-tracking
- **Depends on:** US-TMR-001
- **Test:** unit
- **Story:** As a pro engineer, I want my time record to be trustworthy, so that I can rely on it for billing.
- **Criteria:**
  1. Given recorded events, When any operation runs, Then existing events are never modified or removed.
  2. Given an active timer session, When the application restarts or reconnects, Then the session is not reset.

### US-TMR-010 Server receipt time is stored separately
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Should
- **MVP:** Yes (step 10)
- **Rules:** BR-TMR-005, BR-TMR-009
- **Owner:** time-tracking
- **Depends on:** US-TMR-005, US-SYN-005
- **Test:** integration
- **Story:** As a pro engineer, I want large clock differences to be flagged, so that I can review suspicious time.
- **Criteria:**
  1. Given an event synchronizes, When I inspect it, Then it has a device timestamp and a separate receipt timestamp.
  2. Given the device and receipt timestamps differ by more than the configured discrepancy limit, When the event synchronizes, Then the entry is flagged for review.
  3. Given an entry is flagged, When I view it, Then its device timestamps are unchanged.

### US-TMR-011 Correct recorded time
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-013, BR-TMR-014, BR-SYN-007
- **Owner:** time-tracking
- **Depends on:** US-TMR-003
- **Test:** unit, integration, e2e
- **Story:** As a pro engineer, I want to correct inaccurate recorded time, so that my records are accurate for billing while the original record stays intact.
- **Criteria:**
  1. Given a time entry whose derived duration is 90 minutes, When I correct it to 60 minutes and give a reason, Then a separate adjustment event is recorded that states a replacement duration of 60 minutes, and the entry's effective duration is 60 minutes.
  2. Given I corrected an entry, When I inspect its original events, Then they are unchanged, and no control edits or deletes them.
  3. Given an adjustment is recorded, When I inspect it, Then it identifies its target event, the prior version it builds on, the proposed duration, the reason, the actor, a timestamp and an idempotency identifier.
  4. Given I correct an entry from 60 minutes to 75 minutes, When the adjustment is recorded, Then it states 75 minutes as the replacement duration, not an addition of 15 minutes.
  5. Given I try to save a correction without a reason, When I save, Then it is not saved and I am asked for a reason.
  6. Given I am offline, When I correct an entry, Then the adjustment is stored locally and shown as pending, and it synchronizes exactly once when I reconnect.
  7. Given I am on the Free tier, or my tier was downgraded while I was offline, When my correction synchronizes, Then the backend accepts it, because adjustments are never rejected because of subscription entitlement limits.

### US-TMR-012 See the history and status of a time entry
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Should
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-014
- **Owner:** time-tracking
- **Depends on:** US-TMR-011, US-SYN-005
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to see every correction to an entry and whether it is confirmed, so that I can trust and audit my time record.
- **Criteria:**
  1. Given an entry with corrections, When I open its history, Then I see the original values, each adjustment with its prior version, proposed duration, reason, actor and timestamp, and the effective duration.
  2. Given I made two successive corrections, When I open the history, Then both are listed in order, the effective duration is that of the latest one, and the first is still visible.
  3. Given an adjustment has not been synchronized, When I view the entry, Then it is labelled pending in text, it is distinguishable from server-confirmed adjustments, and the last server-confirmed duration is also shown.
  4. Given a pending adjustment, When the server acknowledges it, Then its label changes to confirmed with the confirmation time.
  5. Given I want to return to the original value, When I correct the entry to the original duration, Then a new adjustment is recorded and all earlier adjustments remain in the history, and no control removes an adjustment.

### US-TMR-013 Validate corrections and confirm overlaps
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 7)
- **Rules:** BR-TMR-015
- **Owner:** time-tracking
- **Depends on:** US-TMR-011
- **Test:** unit, integration, e2e
- **Story:** As a pro engineer, I want to be shown any overlap a correction would create and confirm it explicitly, so that my time is never double-counted without my knowledge.
- **Criteria:**
  1. Given I enter a negative duration, When I try to save, Then the correction is rejected with a message.
  2. Given a duration that would place the entry's time in the future, When I try to save, Then the correction is rejected with a message.
  3. Given a correction would make the entry overlap another of my time entries, When I try to save, Then the interface shows the overlapping entry, the overlapping time and the effect on my totals before I can accept it.
  4. Given the overlap is shown, When I do not confirm, Then no adjustment is recorded and my totals are unchanged.
  5. Given the overlap is shown, When I explicitly confirm, Then the adjustment is recorded with my confirmation and the overlapped entry, and both entries are marked as overlapping in their history.
  6. Given the overlap is shown, When I choose the offered duration that avoids the overlap, Then the adjustment records that duration with no overlap.
  7. Given two devices each corrected a different entry offline and together the corrections make the entries overlap, When both synchronize, Then the later-synchronized correction is held at the last confirmed duration, I am shown the overlap and its effect, and it takes effect only after I confirm.
  8. Given an invalid adjustment is sent directly to the backend, When it processes the request, Then the backend rejects an invalid duration, and records an overlapping adjustment only when it carries the engineer's confirmation.

### US-TMR-014 Concurrent corrections are preserved and resolved
- **Persona:** Pro
- **Requirement:** REQ-TMR
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-TMR-016, BR-CNF-008
- **Owner:** time-tracking
- **Depends on:** US-TMR-011, US-SYN-005
- **Test:** unit, integration, e2e
- **Story:** As a pro engineer using two devices, I want conflicting corrections to be kept and put to me, so that no correction is lost and none wins silently.
- **Criteria:**
  1. Given two devices corrected the same entry from the same prior version while offline, When both synchronize, Then both adjustments are preserved and the entry is marked as in adjustment conflict.
  2. Given the entry is in conflict, When I view it, Then its effective duration is held at its last server-confirmed value, and both proposals are shown with their reasons, actors and timestamps.
  3. Given the entry is in conflict, When analytics are calculated, Then the entry counts at the held duration, and the screen says so.
  4. Given the conflict, When I choose one of the proposals, Then a resolving adjustment is recorded, the effective duration becomes that proposal's duration, and both proposals remain in the history.
  5. Given the conflict, When I enter a different duration with a reason, Then a resolving adjustment with that duration is recorded, and both proposals remain in the history.
  6. Given the two adjustments are synchronized in either order, When the entry is evaluated, Then the held duration and the two preserved proposals are identical, so latest-write-wins is never applied.
  7. Given a second adjustment was made on top of the first (its prior version is the first adjustment), When both synchronize, Then no conflict is raised.
  8. Given an unresolved adjustment conflict, When I look at the sync status, Then it shows conflict, and I can still start timers and complete tasks.

---

## REQ-REC: Interrupted-session recovery

### US-REC-001 Recovery prompt after an interruption
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-001, BR-REC-002, BR-TMR-010
- **Owner:** time-tracking
- **Depends on:** US-TMR-007, US-TMR-008
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to be asked what to do with an interrupted session, so that nothing is lost or invented.
- **Criteria:**
  1. Given a timer was running when the browser crashed, 30 minutes ago, When I reopen the application, Then the recovery prompt appears.
  2. Given the prompt appears, When I look at it, Then it shows the task, the start time, the last heartbeat and the gap.
  3. Given I dismiss the application without choosing, When I reopen it, Then the prompt appears again.

### US-REC-002 Safe default in the recovery prompt
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-003, BR-REC-004
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want the safest option preselected, so that a quick click never adds time I did not work.
- **Criteria:**
  1. Given the recovery prompt appears for any gap, When I look at the options, Then "keep time up to the last heartbeat" is preselected.
  2. Given the default is selected, When I confirm, Then the time entry ends at the last heartbeat.

### US-REC-003 Set a custom end time
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-003
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want to say when I really stopped, so that my time is accurate.
- **Criteria:**
  1. Given the recovery prompt, When I choose a custom end time between the start time and now, Then the time entry ends there.
  2. Given the recovery prompt, When I enter an end time before the start time or after now, Then it is rejected with a message.

### US-REC-004 Count time through to now with confirmation
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-003
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit, e2e
- **Story:** As a pro engineer who kept working in my DAW, I want to count the gap as work, so that my time is complete.
- **Criteria:**
  1. Given the recovery prompt with a gap of 20 minutes, When I choose "count time through to now", Then I must explicitly confirm.
  2. Given I confirm, When the entry is saved, Then it ends at the time of confirmation.
  3. Given I do not confirm, When I leave the prompt, Then no time is added.

### US-REC-005 Discard the gap and resume
- **Persona:** Beginner
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-003
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want to discard the missing time and keep working, so that I can continue the task.
- **Criteria:**
  1. Given the recovery prompt, When I choose "discard the unrecorded gap and resume from now", Then the entry ends at the last heartbeat and a new running timer starts now on the same task.
  2. Given I did that, When I view the history, Then the gap is not counted as work.

### US-REC-006 Long gaps need an explicit choice
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-005, BR-REC-006
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want extra care when a long time has passed, so that I do not accidentally book a day of work.
- **Criteria:**
  1. Given the recovery trigger is 12 hours and the gap is 14 hours, When the prompt appears, Then "count time through to now" is not preselected.
  2. Given the same prompt, When I want to count the whole gap, Then I must pick an explicit end time or deliberately confirm the full gap.
  3. Given the gap is 11 hours 59 minutes, When the prompt appears, Then the standard rules apply, and "count time through to now" still needs confirmation.

### US-REC-007 Multiple days are never accumulated silently
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-007, BR-REC-006
- **Owner:** time-tracking
- **Depends on:** US-REC-006
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want the application never to count days of work I did not confirm, so that my records are honest.
- **Criteria:**
  1. Given a timer was running Friday evening and I reopen the application on Monday, When the prompt appears, Then "keep time up to the last heartbeat" is preselected.
  2. Given the same state, When I close the prompt without choosing, Then no time beyond the last heartbeat is recorded.
  3. Given the same state, When I choose to count the whole gap, Then I must deliberately confirm the full gap.

### US-REC-008 Recovery decisions are stored as events
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-REC-008, BR-SYN-003
- **Owner:** time-tracking
- **Depends on:** US-REC-001, US-SYN-005
- **Test:** unit, integration
- **Story:** As a pro engineer, I want recovery choices recorded, so that the history shows what I decided.
- **Criteria:**
  1. Given I make a recovery decision, When I inspect the timer events, Then a recovery event records the option and the chosen end time.
  2. Given the device was offline, When it reconnects, Then the recovery event synchronizes exactly once.

### US-REC-009 Recovery trigger is configurable
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Should
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-005
- **Owner:** time-tracking
- **Depends on:** US-REC-006
- **Test:** unit
- **Story:** As the product owner, I want the trigger to be a configuration value, so that it can change through an ADR without code changes.
- **Criteria:**
  1. Given the default configuration, When the trigger is read, Then it is 12 hours.
  2. Given the trigger is configured to 24 hours, When the gap is 14 hours, Then the standard rules apply, with no code change.

### US-REC-010 Recovery works offline
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-REC-011, BR-SYN-007
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** integration, e2e
- **Story:** As a pro engineer working offline, I want to recover sessions without a connection, so that I can continue immediately.
- **Criteria:**
  1. Given I am offline and a timer was interrupted, When I reopen the application, Then the recovery prompt appears.
  2. Given I make a recovery decision offline, When I reconnect, Then the decision synchronizes.

### US-REC-011 Recovery when no heartbeat was written
- **Persona:** Pro
- **Requirement:** REQ-REC
- **Priority:** Should
- **MVP:** Yes (step 8)
- **Rules:** BR-REC-009
- **Owner:** time-tracking
- **Depends on:** US-REC-001
- **Test:** unit
- **Story:** As a pro engineer, I want recovery to work even if the application stopped immediately after I started the timer, so that no session is lost.
- **Criteria:**
  1. Given a timer was started and the application stopped before any heartbeat, When I reopen the application, Then the recovery prompt appears.
  2. Given the same state, When I look at the prompt, Then the last heartbeat shown is the timer start time.

---

## REQ-SYN: Offline and synchronization

Foundation stories (US-SYN-005, 006, 007, 009, 010, 012) have no dependencies on timers or tasks. Scenario stories (US-SYN-001 to 004, 008, 011, 013) depend on the features they exercise. This keeps the dependency graph acyclic.

### US-SYN-001 Start and stop timers offline
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-007, BR-SYN-001, BR-TMR-010
- **Owner:** sync
- **Depends on:** US-TMR-003, US-SYN-012, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer without a connection, I want to start and stop timers, so that my time is recorded anywhere.
- **Criteria:**
  1. Given I am offline, When I start and stop a timer, Then the events are stored locally and a time entry is shown.
  2. Given the entry was created offline, When I look at the sync status, Then it shows `pending`.
  3. Given I reconnect, When synchronization completes, Then the status shows `synced`.

### US-SYN-002 Browser restart during an active session
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-007, BR-TMR-010, BR-REC-001
- **Owner:** sync
- **Depends on:** US-TMR-007, US-REC-001, US-SYN-012
- **Test:** e2e
- **Story:** As a pro engineer, I want a browser restart while offline not to lose my session, so that I can keep my record.
- **Criteria:**
  1. Given I am offline with a running timer, When I restart the browser, Then the recovery prompt appears and the session is not reset.
  2. Given I choose an option, When I reconnect, Then all events synchronize with no duplicates.

### US-SYN-003 Complete tasks offline
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-007, BR-TSK-006
- **Owner:** sync
- **Depends on:** US-TSK-001, US-SYN-012, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer without a connection, I want to complete, skip, reopen and flag tasks, so that my progress is current.
- **Criteria:**
  1. Given I am offline, When I complete a task, Then its state changes locally and the sync status shows `pending`.
  2. Given I reconnect, When synchronization completes, Then the task state on the server is `complete`.

### US-SYN-004 Create and edit notes offline
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-007, BR-PRJ-009
- **Owner:** sync
- **Depends on:** US-PRJ-007, US-SYN-012, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer without a connection, I want to write and edit notes, so that I capture feedback immediately.
- **Criteria:**
  1. Given I am offline, When I create and then edit a note, Then both changes are stored locally.
  2. Given I reconnect and nobody else changed the note, When synchronization completes, Then the server has my latest text and no conflict is shown.

### US-SYN-005 Synchronize when connectivity returns
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-008, BR-SYN-002
- **Owner:** sync
- **Depends on:** none
- **Test:** unit, integration, e2e
- **Story:** As an intermediate / home-studio engineer, I want my changes to upload automatically when I am back online, so that I do not have to remember.
- **Criteria:**
  1. Given the outbox holds five pending operations for one entity, When connectivity returns, Then they synchronize automatically in the order they were made.
  2. Given synchronization succeeds, When it finishes, Then the outbox is empty.

### US-SYN-006 Retry failed synchronization
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-004, BR-SYN-005
- **Owner:** sync
- **Depends on:** none
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want failed uploads to retry and show their status, so that I know nothing is lost.
- **Criteria:**
  1. Given an operation fails because the server is unavailable, When the failure happens, Then the operation stays in the outbox and the status shows `failed`.
  2. Given the server is available again, When a retry runs, Then the operation succeeds and the status becomes `synced`.
  3. Given an operation keeps failing, When I look at the outbox, Then the operation is still there and has not been dropped.

### US-SYN-007 Prevent duplicate operations
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-003
- **Owner:** sync
- **Depends on:** none
- **Test:** unit, integration
- **Story:** As a pro engineer, I want retries never to duplicate my data, so that my time is not counted twice.
- **Criteria:**
  1. Given an operation was applied by the server but the response was lost, When the client retries with the same idempotency key, Then the server applies it only once.
  2. Given a timer `stop` event is sent twice, When I view the time entries, Then there is one entry.

### US-SYN-008 Conflicts are detected and shown
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-001, BR-CNF-005, BR-SYN-005
- **Owner:** sync
- **Depends on:** US-CNF-001
- **Test:** integration, e2e
- **Story:** As a pro engineer using two devices, I want to be told when my edits clash, so that nothing is lost.
- **Criteria:**
  1. Given two devices edited the same note offline, When both synchronize, Then the sync status shows `conflict` and no text is lost.
  2. Given a conflict exists, When I open it, Then I am taken to the compare view (US-CNF-002).

### US-SYN-009 Visible sync status
- **Persona:** Beginner
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-005
- **Owner:** sync
- **Depends on:** none
- **Test:** e2e
- **Story:** As a beginner engineer, I want to see whether my work is saved, so that I trust the application.
- **Criteria:**
  1. Given any state, When I look at the application, Then the sync status is shown as one of `synced`, `pending`, `syncing`, `failed` or `conflict`.
  2. Given the status changes, When I use a screen reader, Then the change is announced.

### US-SYN-010 Local data upgrades keep unsynced work
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-006
- **Owner:** sync
- **Depends on:** none
- **Test:** unit, integration
- **Story:** As a pro engineer, I want application updates never to delete my unsynced work, so that I can update safely.
- **Criteria:**
  1. Given the outbox has pending operations at local schema version 1, When the application upgrades to version 2, Then all pending operations are still present.
  2. Given a migration fails, When the application starts, Then the outbox is preserved and an error is shown.

### US-SYN-011 Edit workflows offline
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-007, BR-WFC-005
- **Owner:** sync
- **Depends on:** US-TPL-003, US-SYN-012, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer without a connection, I want to adjust a workflow, so that it matches my session.
- **Criteria:**
  1. Given I am offline, When I reorder tasks in a workflow, Then the change is stored locally and shown.
  2. Given I reconnect, When synchronization completes, Then the backend applies the change if my tier allows it.
  3. Given the backend rejects the change for tier reasons, When synchronization completes, Then the change is shown as rejected with the reason, and is not lost silently.

### US-SYN-012 Local-first durable writes
- **Persona:** Pro
- **Requirement:** REQ-SYN
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-001, BR-SYN-002, BR-SYN-009
- **Owner:** sync
- **Depends on:** none
- **Test:** unit, integration
- **Story:** As a pro engineer, I want every change saved locally first, so that a crash cannot lose it.
- **Criteria:**
  1. Given I make a change in an offline-capable feature, When the change is accepted, Then it is stored in IndexedDB before any network call.
  2. Given the browser closes immediately after the change, When I reopen it, Then the change is present.
  3. Given the sync module, When it is tested with in-memory ports, Then it works without the browser or the network.

### US-SYN-013 Creating projects, songs and workflows needs a connection in the MVP
- **Persona:** Beginner
- **Requirement:** REQ-SYN
- **Priority:** Should
- **MVP:** Yes (step 10)
- **Rules:** BR-SYN-010, BR-SYN-007
- **Owner:** sync
- **Depends on:** US-PRJ-001
- **Test:** e2e
- **Story:** As a beginner engineer, I want a clear message when something needs a connection, so that I am never led to believe an item was created when it was not.
- **Criteria:**
  1. Given I am offline, When I try to create a client, a project, a song, or a workflow (including composing templates), Then I see a message that it needs a connection.
  2. Given I tried to create one of those items offline, When I look at my data and the sync status, Then no item appears as created and no pending creation is shown.
  3. Given I am offline, When I open an existing synchronized project and its workflows, Then I can work in them, including completing tasks, writing notes and tracking time.
  4. Given I am offline, When I look at a control that needs a connection, Then its accessible description says that a connection is required.

---

## REQ-CNF: Conflicts

### US-CNF-001 Conflicting notes preserve both versions
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-001, BR-CNF-002, BR-CNF-005
- **Owner:** sync
- **Depends on:** US-PRJ-007, US-SYN-005
- **Test:** unit, integration, e2e
- **Story:** As a pro engineer, I want both versions of a conflicting note kept, so that I never lose client feedback.
- **Criteria:**
  1. Given two devices edited the same note from the same base version, When the second edit synchronizes, Then the server rejects it as stale and a conflict record holds both versions.
  2. Given a conflict record exists, When I check the note, Then neither version has been overwritten.

### US-CNF-002 Compare conflicting versions
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-004
- **Owner:** sync
- **Depends on:** US-CNF-001
- **Test:** e2e
- **Story:** As a pro engineer, I want to see both versions side by side, so that I can decide what to keep.
- **Criteria:**
  1. Given a conflict record, When I open it, Then both versions are shown side by side with their device and time.
  2. Given the compare view, When I use only a keyboard, Then I can reach and read both versions.

### US-CNF-003 Choose one version
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-004, BR-CNF-010
- **Owner:** sync
- **Depends on:** US-CNF-001
- **Test:** e2e
- **Story:** As a pro engineer, I want to pick one version, so that I can settle a conflict quickly.
- **Criteria:**
  1. Given a conflict record, When I choose version A, Then the note becomes version A and the conflict is resolved.
  2. Given I resolved the conflict, When I check the history, Then the other version is still recoverable from the conflict record.

### US-CNF-004 Manually merge versions
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-004, BR-CNF-010
- **Owner:** sync
- **Depends on:** US-CNF-001
- **Test:** e2e
- **Story:** As a pro engineer, I want to combine parts of both versions, so that no information is dropped.
- **Criteria:**
  1. Given a conflict record, When I edit a merged text and save it, Then the note becomes the merged text and the conflict is resolved.
  2. Given the merged text was saved, When it synchronizes, Then it is applied as a normal versioned update.

### US-CNF-005 Conflicting workflow edits preserve both versions
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-003, BR-CNF-004, BR-CNF-005
- **Owner:** sync
- **Depends on:** US-TPL-003, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer, I want two clashing workflow edits to be preserved and shown to me, so that no customization or task progress disappears.
- **Criteria:**
  1. Given two devices reordered the same workflow phase differently while offline, When both synchronize, Then a conflict record holds both orderings.
  2. Given the conflict record, When I compare, choose or merge, Then the workflow takes the result and the template is unchanged.
  3. Given two devices changed the state of different tasks while offline, When both synchronize, Then both changes are applied and no conflict is raised, because each task's state is a separate record.
  4. Given two devices changed the state of the same task while offline, When both synchronize, Then a conflict record holds both states and I must resolve it explicitly.
  5. Given two devices change parts of the same workflow configuration and the pair of changes is not in an approved class (for example, reordering the same workflow phase on both, or changing the same task's time budget on both), When both synchronize, Then a conflict record is created and nothing is merged automatically.
  6. Given two devices change the time budgets of different tasks, reorder different workflow phases, or one changes a time budget and the other reorders (classes C2, C3 and C4), and the class's tests pass, When both synchronize, Then both changes are applied and no conflict is raised.
  7. Given two devices change the review flag and the state or checklist of the same task (class C1), and the class's tests pass, When both synchronize, Then both changes are applied and no conflict is raised.

### US-CNF-006 Independent changes merge automatically
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-006, BR-CNF-005
- **Owner:** sync
- **Depends on:** US-PRJ-002, US-SYN-005
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want safe, independent edits to different fields to combine, so that I am not asked about clashes that are not clashes.
- **Criteria:**
  1. Given one device changed a project's name and another changed its collection label, and both fields are in the project's mergeable set, When both synchronize, Then both changes are applied with no conflict.
  2. Given the merge happened, When I view the project, Then it shows both changes.
  3. Given two devices changed different fields of a record and at least one of the fields is not in the record type's mergeable set (for example a field that links the record to a client or an owner), When both synchronize, Then a conflict record is created and nothing is merged automatically.
  4. Given a combination of fields has no passing automatic-merge test, When changes to those fields synchronize, Then they are treated as a conflict.

### US-CNF-007 Overlapping changes create a conflict record
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-007, BR-CNF-005
- **Owner:** sync
- **Depends on:** US-CNF-006
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want a clash on the same field to ask me, so that no change is overwritten silently.
- **Criteria:**
  1. Given two devices changed a project's name to different values, When both synchronize, Then a conflict record holds both values.
  2. Given the conflict record exists, When I view the project, Then the project shows the last accepted value until I resolve it.

### US-CNF-008 Two running timers on two devices
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-REC-010, BR-TMR-001, BR-CNF-008
- **Owner:** sync
- **Depends on:** US-TMR-004, US-SYN-005
- **Test:** integration, e2e
- **Story:** As a pro engineer with two devices, I want to decide what happens if both ran a timer offline, so that my time is correct.
- **Criteria:**
  1. Given two devices each started a timer offline for the same user, When both synchronize, Then a conflict is raised and the engineer is asked to resolve it.
  2. Given the conflict is raised, When I resolve it, Then only one timer remains active.
  3. Given the conflict is raised, When I inspect the events, Then no timer event has been deleted.

### US-CNF-009 Unresolved conflicts do not block work
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Should
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-009, BR-SYN-005
- **Owner:** sync
- **Depends on:** US-CNF-001
- **Test:** e2e
- **Story:** As a pro engineer, I want to keep working while a conflict waits, so that I can resolve it when ready.
- **Criteria:**
  1. Given an unresolved conflict, When I start a timer or complete a task, Then it works normally.
  2. Given an unresolved conflict, When I look at the sync status, Then it shows `conflict` until I resolve it.

### US-CNF-010 Stale writes are rejected, never overwritten
- **Persona:** Pro
- **Requirement:** REQ-CNF
- **Priority:** Must
- **MVP:** Yes (step 10)
- **Rules:** BR-CNF-001, BR-CNF-005
- **Owner:** sync
- **Depends on:** US-SYN-005
- **Test:** unit, integration
- **Story:** As the product owner, I want the backend to reject writes based on an outdated version, so that last-writer-wins never happens.
- **Criteria:**
  1. Given a record at version 3, When an update based on version 2 arrives, Then the backend rejects it.
  2. Given the rejection, When I read the record, Then it is still at version 3.

---

## REQ-ANA: Productivity analytics

### US-ANA-001 Time efficiency
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-ANA
- **Priority:** Must
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-001, BR-ANA-003
- **Owner:** analytics
- **Depends on:** US-TMR-003, US-EST-001
- **Test:** unit, e2e
- **Story:** As an intermediate / home-studio engineer, I want to see actual time against estimates, so that I can plan better.
- **Criteria:**
  1. Given completed tasks with estimates and time entries, When I open time efficiency, Then I see actual versus estimated time and a trend.
  2. Given time per task type, When I open time efficiency, Then I see time grouped by task type.

### US-ANA-002 Workflow consistency
- **Persona:** Pro
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-001
- **Owner:** analytics
- **Depends on:** US-TSK-003, US-TPL-003
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to see how closely I follow my workflow, so that I can see where I deviate.
- **Criteria:**
  1. Given a workflow where I skipped two tasks and changed the order of one, When I open workflow consistency, Then it shows two skipped tasks and one order change.
  2. Given workflows over time, When I open workflow consistency, Then I see completion rates.

### US-ANA-003 Repeated task revisions
- **Persona:** Pro
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-001, BR-TSK-004
- **Owner:** analytics
- **Depends on:** US-TSK-002
- **Test:** unit, e2e
- **Story:** As a pro engineer, I want to see where I redo work, so that I can reduce unplanned revisions.
- **Criteria:**
  1. Given a task reopened three times, When I open repeated task revisions, Then it shows three revisions for that task.
  2. Given a song with several reopened tasks, When I open the view, Then it shows revisions per song.

### US-ANA-004 Over-estimate is described neutrally
- **Persona:** Beginner
- **Requirement:** REQ-ANA
- **Priority:** Must
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-002
- **Owner:** analytics
- **Depends on:** US-ANA-001
- **Test:** unit, e2e
- **Story:** As a beginner engineer, I want a task that took longer than planned not to be called a failure, so that I stay motivated.
- **Criteria:**
  1. Given a task whose actual time exceeds its budget, When I view analytics, Then it is described as "over estimate".
  2. Given any analytics screen, When I search the visible text, Then it contains no wording such as "failed" or "failure" for budget results.
  3. Given the data model, When I inspect analytics results, Then there is no pass/fail field for budgets.

### US-ANA-005 Observations and recommendations
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-003, BR-ANA-002
- **Owner:** analytics
- **Depends on:** US-ANA-001
- **Test:** unit
- **Story:** As an intermediate / home-studio engineer, I want useful observations and suggestions, so that I can improve without being judged.
- **Criteria:**
  1. Given repeated over-estimate results for vocal editing, When I view analytics, Then I see an observation and a recommendation about it.
  2. Given any observation, When I read it, Then it is neutral and does not use a score.

### US-ANA-006 History depth by tier
- **Persona:** Beginner
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-005
- **Owner:** analytics
- **Depends on:** US-ANA-001, US-TIER-004
- **Test:** integration
- **Story:** As a beginner engineer on Free, I want basic recent analytics, so that I can see my progress.
- **Criteria:**
  1. Given I am on the Free tier, When I open analytics, Then I see basic totals for the last 30 days only.
  2. Given I am on the Pro tier, When I open analytics, Then I see full history and trends.
  3. Given I am on the Free tier, When I request older analytics from the backend, Then the backend does not return it.

### US-ANA-007 Analytics queries are bounded and scoped
- **Persona:** Pro
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-004
- **Owner:** analytics
- **Depends on:** US-ANA-001
- **Test:** unit, integration
- **Story:** As the product owner, I want analytics derived from authoritative source records with scoped and bounded queries, so that cost and speed stay predictable and aggregation can be added later without changing the analytics contract.
- **Criteria:**
  1. Given a user with many time entries, When analytics load, Then every query is scoped to the authenticated owner, has a defined date window and uses pagination, and no operation performs an unbounded table scan.
  2. Given a new time entry synchronizes, When the next analytics calculation runs, Then it includes the new entry.
  3. Given a synthetic dataset representing a typical year of use, When analytics are calculated on the reference device profile, Then the calculation completes within the threshold set in the data model.
  4. Given the analytics library and a measure source that returns the same measures from a different implementation (a test double standing in for a future roll-up), When the measures are requested, Then the results are identical and the analytics contract is unchanged.

### US-ANA-008 Offline data appears in analytics after sync
- **Persona:** Pro
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-006
- **Owner:** analytics
- **Depends on:** US-ANA-001, US-SYN-005
- **Test:** integration
- **Story:** As a pro engineer, I want time tracked offline to appear in analytics once synced, so that my results are complete.
- **Criteria:**
  1. Given I tracked a task offline, When the data synchronizes, Then analytics include that time.
  2. Given the data has not synchronized, When I open analytics, Then it shows that some data is pending.

### US-ANA-009 Analytics use effective durations
- **Persona:** Intermediate / home-studio
- **Requirement:** REQ-ANA
- **Priority:** Should
- **MVP:** Yes (step 11)
- **Rules:** BR-ANA-007, BR-ANA-004
- **Owner:** analytics
- **Depends on:** US-ANA-001, US-TMR-011
- **Test:** unit, integration
- **Story:** As an intermediate / home-studio engineer, I want my analytics to reflect my corrected time, so that results match my accurate records.
- **Criteria:**
  1. Given an entry corrected from 90 minutes to 60 minutes, When time efficiency is calculated, Then it uses 60 minutes.
  2. Given a corrected entry, When I inspect the source records, Then the original events are unchanged and the adjustment is a separate record.
  3. Given an adjustment from another device synchronizes later, When the next calculation runs, Then the results change to include it.
  4. Given an entry has a pending adjustment, When analytics are shown, Then the screen says the results include pending corrections.
  5. Given an entry is in adjustment conflict, When analytics are shown, Then the entry counts at its held duration and the screen says so.
  6. Given two entries overlap because I confirmed it, When totals are shown, Then the overlapping time is identified and is not hidden.

---

## REQ-DAT: Data export and deletion

These stories describe future capabilities. The MVP only has to be designed so that they are possible.

### US-DAT-001 Export all my data
- **Persona:** Pro
- **Requirement:** REQ-DAT
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-DAT-001, BR-DAT-003, BR-PRF-004
- **Owner:** identity
- **Depends on:** US-PRF-001
- **Test:** integration
- **Story:** As a pro engineer, I want to export all my data, so that I own my records.
- **Criteria:**
  1. Given I request an export, When it completes, Then it contains my profile, clients, projects, songs, workflows, notes, tasks and time entries.
  2. Given each module, When `identity` requests its data, Then the module returns it through an interface.

### US-DAT-002 Delete my data
- **Persona:** Beginner
- **Requirement:** REQ-DAT
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-DAT-002, BR-DAT-003
- **Owner:** identity
- **Depends on:** US-PRF-001
- **Test:** integration
- **Story:** As a beginner engineer, I want to delete my data, so that I can leave the product cleanly.
- **Criteria:**
  1. Given I request deletion and confirm, When it completes, Then no record of mine remains in any module.
  2. Given deletion completed, When I check the local device, Then my local data has been removed.

### US-DAT-003 Export is available on every tier
- **Persona:** Beginner
- **Requirement:** REQ-DAT
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-DAT-001, BR-ENT-006
- **Owner:** identity
- **Depends on:** US-DAT-001
- **Test:** integration
- **Story:** As a beginner engineer on Free, I want to export my data, so that I am never locked in.
- **Criteria:**
  1. Given I am on the Free tier, When I request an export, Then it is allowed.
  2. Given I am on the Free tier with records older than 90 days, When I export, Then the export includes them.

### US-DAT-004 Records can be found by owner without scans
- **Persona:** Pro
- **Requirement:** REQ-DAT
- **Priority:** Should
- **MVP:** No
- **Rules:** BR-DAT-004
- **Owner:** identity
- **Depends on:** US-PRF-001
- **Test:** unit, integration
- **Story:** As the product owner, I want every record tied to its owner, so that export and deletion are efficient and complete.
- **Criteria:**
  1. Given any stored record type, When I inspect its schema, Then it carries the owner user ID.
  2. Given a user's data is requested, When a module looks it up, Then it uses the owner ID access pattern and not a table scan.
