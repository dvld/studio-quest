# StudioQuest Product Vision

Status: Phase 01 (roadmap phase), draft for approval. Terms are defined in [glossary.md](glossary.md).

## Problem

Audio engineers work through long, repetitive sequences of steps: recording, editing, mixing and mastering. The work is hard to plan, easy to lose track of, and hard to learn from afterwards.

- **Planning is guesswork.** Engineers rarely know how long a mix or master will take until it is done. Quotes and deadlines are set on instinct.
- **Process lives in memory.** Experienced engineers rely on personal checklists they never wrote down. Newer engineers have no structure to follow.
- **Time is not measured.** Tools that capture time are separate from the tools that hold the process. Time data is incomplete, and sessions interrupted by crashes or closed laptops are lost.
- **Learning is detached from doing.** Educational material is a video or a book somewhere else, not attached to the task being done.
- **DAWs do not help.** A DAW records and processes audio. It does not manage the engineer's process, estimates, clients or productivity, and it ties any notes to one product.

## Product

StudioQuest is a standalone, DAW-independent audio engineering productivity application. It gives engineers a structured, guided and measurable way to run their work.

Core loop: create a profile, set up a project, pick or compose a workflow, receive a time estimate, work through guided tasks while tracking time, and review the results.

## Target market

Primary: independent audio engineers and producers, from beginners learning the craft to working professionals. Secondary: small studios that want a consistent, documented process (Studio tier, with collaboration deferred).

Personas are defined in [personas.md](personas.md): Beginner, Intermediate / home-studio, Pro and Full studio.

## Value proposition

- **A real process.** Professionally designed templates for recording, editing, mixing and mastering, which an engineer can adapt, combine and (on paid tiers) save.
- **Estimates that explain themselves.** Time estimates that show which rules and inputs produced them, based on the project, the workflow and the engineer's level.
- **Guidance at the point of work.** Each task carries objective, techniques, step-by-step guidance, listening criteria, completion criteria and common mistakes, adjusted to the engineer's level.
- **Time that survives interruptions.** Timers that work offline, survive browser restarts and never silently lose or invent time.
- **Honest insight.** Analytics that describe how work actually goes, with observations and recommendations, and no pass/fail judgement.
- **Works anywhere.** An installable, responsive application that keeps working without a connection and synchronizes safely without overwriting anyone's work.

## Differentiators

1. **DAW independence.** It works alongside any DAW, hardware setup or plugin collection, and creates no lock-in.
2. **Workflow engine.** Immutable, versioned templates; per-project workflow instances that never alter the template they came from; composition and customization by tier.
3. **Explainable estimation.** Rules are data, estimates carry their explanation, and every estimate records the ruleset version that produced it.
4. **Trustworthy time tracking and offline operation.** Append-only timer events, two clocks, a local heartbeat and a recovery prompt that always asks the engineer.
5. **No silent overwrites.** Conflicts preserve both versions, and the engineer can compare, choose or merge.

## Branding principles

StudioQuest has subtle RPG-inspired branding. The product is professional first.

- Branding lives in the UI layer only: naming, iconography, colour, and small moments of progress feedback. It does not leak into data models, APIs or business rules.
- Branding must never reduce clarity, accessibility or the speed of a working session.
- Progress and mastery framing is encouraging, never punitive.

| Examples that fit | Anti-examples (do not do) |
|---|---|
| Guided sequences of tasks presented with a gentle journey metaphor | Fantasy fonts, parchment textures or heavy ornamentation that hurts readability |
| Showing the engineer's experience level with a restrained badge | Experience points, loot, random rewards or streak pressure |
| Celebrating a completed workflow phase with a short, dismissible acknowledgement | Blocking animations or sound that interrupt a session |
| Calling an over-estimate task "over estimate" | Labelling work as "failed", "defeated" or "game over" |
| Optional, subtle theming in the design system | Mandatory theming that affects contrast or layout |

## Non-goals

These are deferred capabilities. They are not built in the MVP. Where an extension point is noted, the architecture leaves room without implementing the feature.

| Non-goal for the MVP | Extension point |
|---|---|
| Payment provider and subscription checkout | Entitlements read a subscription state through an interface. In development and staging, tiers are assigned by an admin-set backend entitlement. |
| Studio collaboration: seats, team permissions, shared templates | Optional organization ID and membership concept in the data model |
| AI integrations | Provider-agnostic interfaces for guidance and estimation |
| DAW integrations | Optional external references on projects |
| Advanced analytics infrastructure | Immutable, aggregable event shapes and roll-ups |

Out of scope for the product as currently defined:

- StudioQuest does not record, edit or process audio.
- StudioQuest is not an invoicing or accounting tool. It may produce time data that is useful for billing.

## Success measures (proposed)

These are directional and are confirmed during the later analytics and deployment roadmap phases.

- An engineer can complete the eleven-step MVP experience in [mvp.md](mvp.md) end to end.
- No timer loses or invents time across restarts, crashes and offline periods (verified by automated tests).
- No conflicting note or workflow edit is overwritten silently (verified by automated tests).
- Estimates show an explanation for every Pro and Studio estimate.
