# StudioQuest Personas

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md).

Four personas guide product decisions. A persona is a design tool and is not a stored entity. The engineer level (`beginner`, `intermediate`, `pro`) is a profile setting. Full studio is a persona and a tier, not an engineer level.

## Summary

| Persona | Experience level | Likely tier | Core need |
|---|---|---|---|
| Beginner | `beginner` | Free | Guided tasks, plain-language steps, a sense of progress |
| Intermediate / home-studio | `intermediate` | Pro | Reusable workflows, accurate estimates, time tracking |
| Pro | `pro` | Pro | Client and project management, billing-relevant time data, analytics |
| Full studio | `pro` (each engineer) | Studio | Shared templates, team visibility, standard process (collaboration deferred) |

## Beginner

**Who:** Someone learning audio engineering, usually in a bedroom or school setup, working on their own music or friends' projects.

**Experience level:** `beginner`. **Likely tier:** Free.

**Goals**
- Know what to do next, and why.
- Learn proper technique while working on real songs.
- Build confidence and see progress.

**Pain points**
- Overwhelmed by the number of steps in a mix.
- Unsure what "done" looks like for a task.
- No sense of how long things should take.

**What they value:** plain-language guidance, listening criteria, completion criteria, common mistakes.

**Key stories:** US-PRF-001, US-TPL-001, US-KNW-001, US-KNW-002, US-TSK-001, US-TIER-002.

## Intermediate / home-studio

**Who:** A self-taught engineer who works regularly on their own and a few outside projects from a home studio.

**Experience level:** `intermediate`. **Likely tier:** Pro.

**Goals**
- Turn a personal process into a repeatable workflow.
- Quote and plan with realistic estimates.
- Understand where time actually goes.

**Pain points**
- Rebuilding the same checklist for every project.
- Estimates that are always wrong.
- Losing time data when a session is interrupted.

**What they value:** composition, full customization, reusable custom templates, estimates with explanations, reliable timers.

**Key stories:** US-WFC-001, US-WFC-002, US-EST-002, US-TMR-001, US-REC-002, US-ANA-001, US-CTP-001 (not in the MVP).

## Pro

**Who:** A working freelance or staff engineer with client deadlines and several projects in flight.

**Experience level:** `pro`. **Likely tier:** Pro.

**Goals**
- Manage clients, projects and songs in one place.
- Keep accurate time data that is useful for billing.
- Spot patterns in revisions and productivity.

**Pain points**
- Work interrupted by crashes, travel and poor connectivity.
- Revisions that eat unplanned time.
- Notes and process changes made on more than one device.

**What they value:** offline operation, conflict-safe synchronization, project-level workflows for album work, neutral analytics.

**Key stories:** US-PRJ-002, US-PRJ-004, US-SYN-001, US-SYN-002, US-CNF-001, US-TSK-005, US-ANA-003.

## Full studio

**Who:** A studio with several engineers and rooms that wants one consistent process across the team.

**Experience level:** `pro` for each engineer. **Likely tier:** Studio.

**Goals**
- Standardize how work is done across engineers.
- See how time is spent across the studio.
- Maintain a library of studio templates.

**Pain points**
- Every engineer works differently.
- No shared record of process or time.

**What they value:** everything Pro offers, plus shared templates, seats and team visibility. These are **planned and deferred**. In the MVP the Studio tier behaves like Pro for a single user, and the deferred capabilities are clearly labelled "planned, deferred".

**Key stories (MVP):** US-TIER-008, US-PRJ-008. Because the Studio tier behaves like Pro for a single user in the MVP, the Pro and Intermediate / home-studio stories (for example US-WFC-001 and US-ANA-001) also apply to a full studio engineer.

## Persona to tier to story traceability

| Persona | Tier | MVP stories that cover this persona |
|---|---|---|
| Beginner | Free | US-PRF-001, US-TPL-001, US-KNW-001, US-KNW-002, US-TSK-001, US-TIER-002 |
| Intermediate / home-studio | Pro | US-WFC-001, US-WFC-002, US-EST-002, US-TMR-001, US-REC-002, US-ANA-001 |
| Pro | Pro | US-PRJ-002, US-PRJ-004, US-SYN-001, US-SYN-002, US-CNF-001, US-TSK-005, US-ANA-003 |
| Full studio | Studio | US-TIER-008, US-PRJ-008 |

Every persona is covered by at least one MVP story. Each story names one primary persona in [user-stories.md](user-stories.md), and the counts per persona are in [traceability.md](traceability.md).
