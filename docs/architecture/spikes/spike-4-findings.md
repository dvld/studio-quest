# Spike 4 Findings: Conflict Detection and Resolution

Status: roadmap phase 05, milestone M5. **Recommendation: adjust** (approved by the project owner on 2026-12-25). The client half ran in full. The server half was not run, by the owner's decision. The manual screen reader check of the compare view is open. Part of the [spike program](README.md). Plan: [spike-4-conflict-detection-and-resolution.md](spike-4-conflict-detection-and-resolution.md). Terms are defined in the [glossary](../../product/glossary.md). Decision that follows: [ADR-0043](../../adr/0043-conflict-policy-after-spike-4.md).

The spike code, the raw results and the screenshots of the compare views are on the branch `spike/phase-05-s4-conflicts` (commit `eb66a71`), which is never merged.

## Summary

- **No edit was lost or silently overwritten.** In 1,200 random two-device sequences (21,212 edits) under four policies, with lost responses, duplicate deliveries, out-of-order delivery, offline stretches and restarts, an oracle found no lost edit, no overlapping edit without a conflict record holding both versions, and no needless conflict. The oracle can fail: against a last-writer-wins server it flagged 96 of 100 sequences.
- **Notes and workflow configuration cause almost all conflicts.** Notes are about half of all conflict records and workflow configuration is most of the rest. Tasks and project records rarely conflict.
- **The four safe-merge classes are safe.** C1, C2 and C3 from the design and a new C4 (a time budget override against a reorder) commute, keep both edits and keep every invariant in 7,984 generated pairs, and in the oracle runs. With all four enabled, workflow conflicts fell by 63% and task conflicts by half on the same sequences. The owner approved enabling them in later roadmap phases (ADR-0043).
- **Resolution units must follow coupled fields.** A checklist change against a completion breaks a rule in every pair, and a project's status against its end date breaks one in 37% of pairs. The resolution unit is the coupled group, and the compare view offers one choice per group.
- **Two correction details change.** An overlap that appears only after synchronization holds every adjustment involved, derived from the whole set. Holding only the later arrival gives a different result depending on which device synchronizes first.
- **Two running timers are settled by new events only.** 300 scenarios deleted no event, counted no overlap twice without a confirmation, and gave the same result in either synchronization order.
- **The compare view passes the automated accessibility check and a keyboard-only resolution pass** for all four entity types in Chromium, Firefox and WebKit. The manual screen reader pass is still open.

## Environment and scope

Pure TypeScript model run with Vitest on Node 24.22.3, and a browser harness run with Playwright 1.65.0 (Chromium 158, Firefox 159, WebKit 27.2, `@axe-core/playwright` 4.14.0) on macOS 15.6.1, Apple M2. Random inputs come from `fast-check` 4.11.0 with fixed seeds (20261226 to 20270103).

**What the browser harness is.** Two devices share one page and one fake server, each stored in its own IndexedDB record, and a reload restores them. It is not two separate browser contexts. The sync engine itself was exercised at scale in the model, and the browser tests cover rendering, keyboard use, accessibility and persistence.

**Not run.** The server half (version checks on the Spike 2 sandbox, and the write gateway's latency and cold starts) was not run. The owner closed the milestone without it. The Spike 2 sandbox proved version checks, idempotency, limits and the timer lock on real DynamoDB. The gateway measurement moves to the data modeling roadmap phase (R-78). Also not tested: more than two devices, a real user's pace of editing, and screen readers.

## Acceptance criteria

| Criterion | Result |
|---|---|
| At least 200 randomized two-device edit sequences, no edit silently lost or overwritten, checked against an oracle that records every edit | Met: 1,200 sequences, 21,212 edits, 0 failures |
| Every overlapping edit produces a conflict record holding both versions, and every non-overlapping flat-record edit merges | Met. In the default run, 4,325 concurrent pairs occurred. The 4,287 that cannot merge were each found in a record holding both, and the 38 flat-record pairs in different groups merged with no conflict |
| Candidate classes reported with evidence, a class recommended only if the oracle finds no loss | Met: C1 to C4 recommended and approved. 7,984 pairs in the four classes (of 24,000 generated) and 300 oracle sequences with all four enabled |
| Compare, choose and manual merge produce a correct, synchronized result for notes, workflow configuration and task state | Met, and for project records, in three browsers |
| Two simultaneous running timers produce a conflict the engineer resolves, with no event deleted | Met: 300 scenarios, 107 held sessions, 0 deleted events |
| Resolutions survive restart and replay | Met: three reloads in each browser, a duplicate send and a lost response followed by a restart. Each resolution was applied once |
| The compare view passes an automated accessibility check and a manual keyboard pass | Automated check and a scripted keyboard-only pass met in three browsers. **The manual pass by a person is open** |
| At least 100 randomized two-device adjustment sequences: nothing lost, the held duration and proposals identical in either order, no overlap counted twice | Met with the derived hold rule: 300 sequences, 3,773 adjustments, each run in both orders, 0 lost, 0 differences between orders, 0 unconfirmed overlaps |

## Measurements

300 sequences per row, 90 actions at most per sequence, two devices.

| Policy | Edits | Conflict records | Per 100 edits | Rebased without a conflict | Records resolved | Stale resolutions | Longest chain |
|---|---|---|---|---|---|---|---|
| Flat groups only (the default) | 5,318 | 1,034 | 19.4 | 26 | 1,034 | 142 | 3 |
| Flat groups and C1 to C4 | 5,402 | 785 | 14.5 | 362 | 785 | 106 | 3 |
| No automatic merge at all | 5,197 | 1,010 | 19.4 | 0 | 1,010 | 136 | 3 |
| Default, with faults during the settle step too | 5,295 | 1,049 | 19.8 | 19 | 1,049 | 147 | 3 |

Everyday pace (devices synchronize often), the same 300 sequences under two policies:

| | Edits | Records | Notes | Workflow configuration | Task | Project |
|---|---|---|---|---|---|---|
| Default | 4,233 | 671 | 332 | 299 | 28 | 12 |
| C1 to C4 enabled | 4,233 | 470 | 332 | 112 | 14 | 12 |

These rates describe a deliberately busy generator that edits nine entities on two devices at random. They are not a forecast of real use (R-76).

## Answers to the technical questions

### Q1. Is a stale update always detected, including after restarts, retries and reordering?

**Verified.** Every update carries its base version, and the server applies it only if the version still matches. Across the sequences, including lost responses (25% of sends), duplicate deliveries (20%) and operations delivered out of order (20%) in the faulty synchronizations (about half of them), and restarts, each operation was applied exactly once, and every document converged to the server's. An operation that arrives ahead of the server, because its predecessor is missing, is not treated as a conflict. It is retried.

### Q2. Does the entity granularity give an acceptable conflict volume?

**Partly verified.** The granularity is workable but the volume in real use is **Unverified** (R-76). Notes cause about half of all conflicts, because any concurrent edit of a note is a conflict. Workflow configuration is next. Task state and project records together are under 10% of all conflict records (87 of 1,034 in the default run).

Within workflow configuration, the largest category is a budget override against a reorder (49% of the concurrent workflow pairs in the default run), which is why C4 is proposed. Reorders in the same workflow phase and overrides of the same task's budget always conflict, and should.

Recommendation: keep the version units as designed (a note, a workflow instance, a task, a flat record). Splitting a workflow into smaller units would cut conflicts further but is not needed now, because C2 to C4 already cover the independent changes.

### Q3. For each candidate class, do the operations commute, and does an oracle show no loss?

**Verified: all four are safe.** 24,000 pairs were generated (6,000 per entity type, from random reachable states), and 7,984 of them are in the four classes:

| Class | Pair | Pairs tested | Commute and keep both edits | Invariants broken |
|---|---|---|---|---|
| C1 | Review flag set or cleared, against a completion or checklist change on the same task | 3,016 | all | 0 |
| C2 | Time budget overrides on different tasks | 1,234 | all | 0 |
| C3 | Reorders in different workflow phases | 696 | all | 0 |
| C4 | A time budget override against a reorder | 3,038 | all | 0 |

Outside the classes, pairs fail as they should: same-target pairs never keep both edits, a checklist change against a completion broke a rule in 48 of 48 pairs, and a project's status against its end date broke one in 145 of 395 pairs. The checklist and the completion are therefore one class.

The oracle with C1 to C4 enabled found no loss in 300 sequences. An oracle that does not allow the classes flags 146 of 200 of those sequences as missing conflicts, which shows the check is sensitive to the policy.

### Q4. Do non-overlapping field changes on flat records merge without losing data?

**Verified for the project record, method proposed for the others.** A project's fields fall into three groups: name, tempo, and status together with end date. Changes to different groups merged in every case with no loss. Merging by field instead of by group breaks the rule that an archived project has an end date, in a directed scenario (one device archives while another clears the end date). Random sequences rarely reach that case: 0 violations in 400, so a directed test is needed.

The mergeable sets for client, song and profile records are **not defined here**, because their fields are not fixed until the data modeling roadmap phase. The method is: list the rules that couple fields, group the coupled fields, and merge only across groups, with a directed test for each coupling.

### Q5. Where are both versions stored, and do they survive restarts and later synchronizations?

**Verified for the client, a gap on the server.** A conflict record lives on the device whose operation was refused. It holds the base, both sides' operations and states, and a link to the earlier record when a resolution was stale. It survived three reloads per browser and later synchronizations. The server keeps the applied history only, so the refused version exists on one device until the conflict is resolved.

If that device is lost first, the refused version is lost. This is R-77. A server-side store of refused operations would remove the risk and costs a table and a write per conflict, so it is left for the data modeling roadmap phase to decide.

### Q6. Can a resolution be an ordinary versioned operation that may itself conflict?

**Verified.** A resolution is a `conflict.resolve` operation with the current server version as its base, the chosen state and the record it resolves. If another change arrived in the meantime, the server answers with a stale version and a new record is created, linked to the earlier one, which is kept. 14% of records in the default run were such stale resolutions, and the longest chain was 3. Every chain ended in a resolution once nobody edited further.

### Q7. What does the compare view need for each entity type, and can it be keyboard and screen reader operable?

**Verified for keyboard, automated checks and structure. The screen reader pass is open.** The view needs, for notes: both complete texts side by side, three choices (this device, the other device, combine) and an editable combined text. For workflow configuration, tasks and projects: one table row per differing group with the original, both values, a text column saying who changed it, and one choice per row. Rows changed on one side only are preselected, and rows changed on both sides have no default.

All four views pass axe with the WCAG 2.2 AA rules in Chromium, Firefox and WebKit, and the check reports a deliberately unlabelled control. Each view can be resolved with the keyboard alone. Safari moves between radios and buttons with Option+Tab unless Full Keyboard Access is on, which is its own default. The accessibility tree reads as a headed region with a captioned table, column headers, row headers and labelled groups.

### Q8. How do unresolved conflicts interact with later edits and the status display?

**Verified.** A later edit on a conflicted entity is added to the local side of the open record, and the entity keeps working from the local version. 224 such edits occurred in the default run, and all were either in the final state, overwritten later in their own history, or kept in a record. Unresolved conflicts never blocked other entities. The status display reads the number of open and resolving records.

### Q9. How should the two-running-timers conflict be resolved without double counting or deleting events?

**Verified in the model.** The server keeps one active session per user. A start refused with `ACTIVE_TIMER_EXISTS` holds that session's events on the device, with later events of the session. The engineer settles by new events only:
1. The held events are appended to the history, with a stop if the session was still running.
2. Any overlap with another session is settled by a replacement interval (the same adjustment mechanism as time corrections) or by an explicit confirmation of the overlap.

Time that overlaps without a confirmation is counted once. The settlement of an overlap is decided by session identity, so the result is the same whichever device synchronizes first.

### Q10. What happens when the conflicting operation is at an entitlement limit, or the owner was downgraded?

**Verified in the model, to be confirmed on the real gateway.** The entitlement check comes before the version check (backend-and-aws.md, section 3). An operation beyond the tier is refused as not allowed, never becomes a conflict, and stays on the device, readable and not deleted. The rest of its queue continues. Creations that have limits are online-only in the MVP, so limits do not reach conflicts. Timer events and adjustments are never refused for entitlement reasons.

### Q11. Are concurrent adjustments always detected, held and resolved to the same result in either order, and does a forked chain stay understandable?

**Verified.** In 300 sequences with 3,773 adjustments, each run in both synchronization orders, every adjustment was kept, the held duration and the preserved proposals were identical in either synchronization order, and no unconfirmed overlap was counted twice. No entry had more than 2 competing proposals at the end, and no entry's history exceeded 11 adjustments. A resolving adjustment ends the fork.

### Q12. How are overlaps that only appear after synchronization detected and held?

**Verified, with a change.** Take one device that sets an accidental entry to zero, another that then extends its neighbour across that slot, and the first restoring the entry. Each looks valid on its own device. Together they overlap.
- Holding only the later arrival gave E0=150 min and E1=0 min if one device synchronized first, and E0=40 min and E1=60 min if the other did. It also left 2 unconfirmed overlaps in the random runs.
- Holding every adjustment involved, derived from the whole set received, gave E0=40 min and E1=0 min in both orders, with none lost.

The cost is that an adjustment the server already reported as confirmed can later show as held. It does not change what any device derives. The owner approved this rule.

## Deliverables

### Final per-entity conflict table

| Entity | Version unit | Conflict when | Automatic merge | Resolution unit |
|---|---|---|---|---|
| Project note | One note | Any concurrent edit | None | The whole text: choose either, or combine |
| Workflow configuration | One workflow instance | Same workflow phase reordered on both sides, the same task's budget changed on both, or any pair outside C2 to C4 | C2, C3 and C4 (approved) | One choice per workflow phase order and per task budget |
| Task state | One task | State or checklist against state or checklist, or flag against flag | C1: a flag change against a state or checklist change (approved) | The state and checklist together, and the flag |
| Flat record (project, as modelled) | One record | Two changes to the same coupled group | Changes to different groups | One choice per coupled group |
| Timer event | One event | Never. Append-only and idempotent | Not applicable | Not applicable |
| Active timer | One user | Two running sessions | None | The engineer settles by new events (Q9) |
| Time adjustment | One entry | Two adjustments with the same parent, or an overlap after synchronization | None | A resolving adjustment, or a confirmation (Q11, Q12) |

### Conflict record shape

`id`, `entityId`, `kind`, `baseVersion` and `baseDoc` (the state both sides started from), `localOps` and `localDoc` (this device's operations and resulting state, including edits made while the record is open), `serverOps`, `serverDoc` and `serverVersion` (what the server applied meanwhile), `linkedTo` (the earlier record when a resolution was stale), `status` (open, resolving, resolved, superseded) and `resolveOpId`. A record is never deleted.

### Resolution operation

`conflict.resolve`: operation ID, entity, base version (the server's current version, read at resolution time), the chosen state and the records it resolves. It is validated like any operation: a result that would break an invariant is refused before it is sent.

### Wireframe for the compare and merge flow, for the design system roadmap phase

```
Conflict: Workflow configuration w1                       (heading, focused on open)
This item was changed on this device and on another device. Both versions are kept.

 Differences between the two versions
 +-------------------------+----------+-------------+--------------+--------------------+----------------------+
 | Item                    | Original | This device | Other device | Changed            | Keep                 |
 +-------------------------+----------+-------------+--------------+--------------------+----------------------+
 | Task order, workflow phase p1 | t1,t2,t3 | t3,t2,t1    | t1,t2,t3     | On this device only| (o) This  ( ) Other  |
 | Task order, workflow phase p2 | t4,t5,t6 | t4,t5,t6    | t5,t4,t6     | On the other only  | ( ) This  (o) Other  |
 | Time budget of task t1  | 30 min   | 45 min      | 20 min       | On both devices    | ( ) This  ( ) Other  |
 +-------------------------+----------+-------------+--------------+--------------------+----------------------+
 [ Resolve conflict ]                                       (status announced in a live region)
```

For notes, the two texts sit side by side with "Keep this device", "Keep the other device" and "Combine both" (an editable text). Screenshots of all four views are on the spike branch (`spikes/spike-4/results/compare-*.png`). The wording and layout are decided in the design system roadmap phase.

### The two-running-timers resolution design

Described in Q9, and it needs no new event type beyond the stop, adjust and confirm-overlap events that time corrections already define.

### Recommendation per safe-merge class

| Class | Recommendation |
|---|---|
| C1 | Enable (approved), once its production tests exist |
| C2 | Enable (approved), once its production tests exist |
| C3 | Enable (approved), once its production tests exist |
| C4 | Enable (approved), once its production tests exist |

Not candidates: adding or removing workflow phases or tasks, reordering within the same workflow phase, overriding the same task's budget twice, and state or checklist against state or checklist.

### Candidate mergeable field set per flat record type

| Record | Groups (merge only across groups) | Evidence |
|---|---|---|
| Project (as modelled) | name; tempo; status with end date | Passing tests, directed and random |
| Client, song, profile | Defined in the data modeling roadmap phase with the same method | **Unverified** |

## Manual accessibility check (open)

Automated checks do not show that a screen reader user can complete the flow. Before the compare view is built for real, a person should check these views with VoiceOver in Safari and with the keyboard in Chrome and Firefox. From the repository root:

```
git switch spike/phase-05-s4-conflicts
cd spikes/spike-4 && npx tsc -p tsconfig.build.json && cd ../..
node spikes/spike-4/browser/serve.mjs
```

Then open `http://localhost:4430/?scenario=workflow` (also `note`, `task`, `project`). Each address starts a fresh conflict. For each view:
1. With VoiceOver on, check that opening the page announces the conflict heading, and the sentence after it.
2. Move through the table by cell. Check that each row's item name, original, both values and the "Changed" text are read, and that each radio group announces which item it is for.
3. Choose a value for every row with the keyboard (Option+Tab in Safari), press the button, and check that the result is announced and focus lands on "Conflict resolved".
4. In the note view, check the text areas and the "Combine both" choice.
5. Note anything that is unclear, repeated or missing.

## Documents updated

- [offline-and-sync.md](../offline-and-sync.md): sections 3 and 12.
- [timer-reliability.md](../timer-reliability.md): sections 7, 13.5, 13.6 and 13.9.
- [ADR-0043](../../adr/0043-conflict-policy-after-spike-4.md) (new), [ADR-0022](../../adr/0022-sync-protocol-and-conflict-resolution.md), [ADR-0027](../../adr/0027-time-corrections-in-the-mvp.md) and [ADR-0042](../../adr/0042-lambda-write-gateway.md).
- [business-rules.md](../../product/business-rules.md) (BR-CNF-003), [user-stories.md](../../product/user-stories.md) (US-CNF-005) and [proposed-rule-changes.md](../proposed-rule-changes.md) (PC-05).
- [risk-register.md](../risk-register.md): R-14, R-31, R-32, R-33, R-34, and new R-76, R-77 and R-78.
