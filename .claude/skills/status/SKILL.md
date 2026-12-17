---
name: status
description: Shows where the TestPilot pipeline stands - the setup, the current session, which stage each story has reached (collected, prepared, tested, reported) from the files in test-cases/, what is out of date, the open questions from every cases.json gathered in one list, the sheet to-dos, mismatches between the sheet's results and the stories' Jira statuses, and the next command to run. Read-only: it writes nothing. Use when asked where things stand, where we left off, what is next, or what is still open.
argument-hint: "[STORY-KEY...] | all"
---

# Pipeline status

Shows where the pipeline stands, so work can continue in a new chat. The
state lives in files, not in a conversation:

- `test-cases/config.json`: the setup (`jira`, `tester`, `sheet`) and the
  current `session`
- `test-cases/<KEY>/`: one folder per story, holding each stage's output

This skill only **reads**: those files, plus (step 6) the stories' sheet
rows and Jira statuses. It writes nothing, and never changes a Jira
status: the tester moves tickets by hand (step 6 lists which and where to).
To act on what it shows, the user runs the stage it suggests.

**Which stories**: the keys given as arguments. With none, every story in
`session.stories`, plus story folders that aren't in the session (from an
earlier session), listed separately. With `all`, every row with a test
result in the sheet, for the sheet-vs-Jira check only (step 6).
Folders in `test-cases/.archive/` are archived by the tester: leave them
out.

**Not yours**: a story whose sheet row now holds another tester's name
(claimed after it was collected) is theirs. Read the Tester cell of every
listed story's row, list these under "Not yours" with the tester, and
suggest archiving them in the TestPilot UI, or, once agreed with that
tester, taking the row over with Collect on the story's page there.
Never suggest testing,
reporting or moving them.

**No retest needed**: a story in `test-cases/.noretest.json` came back to
QA Testing, and the tester decided in the TestPilot UI that it needs no
retest (with the reason, such as a defect moved to its own Bug). It holds
until a run or manual result newer than its `at`. List it once as "no
retest needed" with the reason, not as ready for a retest, and leave out
its other sheet-vs-Jira flags: the tester accepted the lane Jira gave it.

## Steps

1. **Setup.** Read `test-cases/config.json` and check that `context.md`
   exists. Report what blocks the pipeline:
   - No `config.json` or `context.md`: not set up, run `/setup`.
   - `jira.cloudId` is `null`: the Jira site is pending. Sign in with
     `/mcp`, then run `/setup`.
   - No `tester`: run `/setup`.
   Otherwise, one line: the sheet title, the Jira site, the tester.
2. **Session.** The topic, the tester, when it started, and its stories.
   With no session: say so, and suggest `/collect topic:<topic>`.
3. **Stage per story**, from the files in its folder:

   | Files present | Stage | Next |
   | --- | --- | --- |
   | none | not collected | `/collect` |
   | `source.md` | collected | `/prepare` |
   | `+ cases.json` | prepared | `/test` |
   | `+ results.json` | tested | `/report` |
   | `+ report.md` with a "Posted" section | reported | done |
   | `report.md` ending with a "Skipped" section | report skipped | done (the tester chose to skip the report; give the reason from that section) |

   Add the details that tell where the story really is:
   - **Dates**: `Collected:` in `source.md`, `preparedAt` in `cases.json`,
     `runAt` in `results.json`, and the timestamp of the "Posted" section.
   - **Out of date**: a stage older than the stage before it, such as a
     `cases.json` prepared before the latest collect, or a `results.json`
     run before the latest prepare. Name the stage to run again. A
     `results.json` without a result for an `e2e` case of the plan always
     needs `/test` again, whatever the dates say.
   - **Prepared**: the number of cases, how many are `e2e` and how many
     `manual`. A story with no `e2e` case has nothing for `/test` to run:
     say so.
   - **Tested**: the `summary` counts, and on a ticket sheet the row's
     combined `row.sheetState` (or "row left unchanged" when `row` is
     `null`). Name cases where the tester's `verdict` replaces the run's
     result (under `e2e`), with both results.
   - **Reported**: how many cases have `recordedInSheet` and `reportedAs`.
     Cases with a result but neither are still waiting for `/report`. A
     `report.md` with drafts but no "Posted" section means a report was
     drafted but not confirmed, unless it posts nothing: its
     `report.json` lists no `posts` and no `cells` (give its
     `nothingToPost`), or, without a `report.json`, it has no
     `## Jira:` section and no sheet cell with `old → new`. Such a draft
     is not waiting for approval: give the step it waits for instead.
4. **Open questions.** Gather `openQuestions` from every `cases.json` of
   the stories shown. A question is an object (see
   `.claude/skills/refine/question-format.md`): show its `question` line;
   an older one is a plain string. A question that appears in several stories, word for
   word, is shown once with the stories it applies to. List `decisions`
   (question → answer) separately, grouped the same way. Files from before
   `decisions` existed keep decisions in `openQuestions` (such as
   "Confirmed by the tester"): list those as decisions too.
5. **Sheet to-dos**, from the `Sheet:` line of each `source.md`: rows where
   the tester's name is missing, which the tester has to fill in the
   sheet before reporting.
6. **Sheet vs Jira.** With `all` as the argument, check every row of the
   tabs in `sheet.tabs` that has a test result, whoever's it is, and skip
   steps 2 to 5 (`/status all` answers "do the sheet and Jira still
   agree?"). Otherwise, for each story shown that has a sheet row, read the
   row's current values from the sheet (find the row by its key in
   `sheet.tabs`, as report does: the row number in `results.json` can be
   stale) and the story's current Jira status (one
   `searchJiraIssuesUsingJql` call on `jira.server` with `jira.cloudId`,
   `key in (...)`, fields `status` and `updated`). Only read: no sheet
   writes, no Jira writes or transitions. If the Sheets connector or the
   Jira server is unavailable, say so and skip this step.

   **To move in Jira.** The tester moves a ticket by hand once its result
   is in the sheet (`context.md`, "Moving the ticket"). Check every row
   of `session.tester` in the sheet that has a result, not only the
   session's stories (one `searchJiraIssuesUsingJql` call with `key in
   (...)`, fields `status` and `changelog`), and list each row still in
   the testing lane (QA Testing) with the lane it goes to:

   | Sheet result | Move to |
   | --- | --- |
   | Passed, Passed with remarks | Next version |
   | Failed | More Work Required |
   | Blocked | More Work Required |

   Use the changelog to tell a ticket that was never moved from one that
   came back: when it entered QA Testing **after** the sheet's Test date,
   it was moved and has returned, so it is "ready for a retest", not "to
   move". Entered on or before the Test date: to move, unless the story's
   folder has manual cases without a result while `context.md` requires
   every case to have one: then list it as "manual cases open" (with the
   count), not as to move. Not testable has
   no target lane in the rules: list it separately as "no move defined".
   Give the Test date with each row, or say it is missing.

   Then flag the other disagreements:

   "Passed" means every passing state of the sheet (such as Passed and
   Passed with remarks).

   | Sheet result | Jira status | Flag |
   | --- | --- | --- |
   | Passed | More Work Required, or another lane before testing | contradiction: the sheet says it holds, Jira says it needs work |
   | Failed, Blocked or Not testable | back in QA Testing after the sheet's Test date | ready for a retest |
   | anything but Passed | Next version or Done | moved on without a pass in the sheet |
   | any | differs from the sheet's own Jira-status column, when the tab has one | the sheet's Jira column lags behind |

   With `all`, rows of other testers get the same checks; name whose row
   it is when the Tester isn't `session.tester`: the tester can only flag
   those, not move them.
7. **Next step**: the one command that moves the session forward, usually
   the earliest stage that some story still needs. Mention stories that
   will be skipped by it and why (for example, no `cases.json`). When open
   questions block `/test` (missing test data, unknown start paths or
   hosts), suggest `/refine` first.

## Output

Keep it short enough to read at a glance:

```markdown
**Setup**: <sheet title> · Jira <site> · tester <name>
**Session**: topic <topic>, started <date>, <n> stories

| Story | Stage | Details |
| --- | --- | --- |
| <KEY> <short summary> | prepared | 6 cases (5 e2e, 1 manual), prepared <date> |

**Open questions**
- <question> (<KEY>, <KEY>)

**Decisions recorded**
- <decision> (<KEY>, ...)

**Sheet to-dos**
- Add your name in '<tab>' row <n> (<KEY>)

**To move in Jira** (by hand)
- <KEY> ('<tab>' row <n>): sheet <result> (<test date>) · Jira QA Testing → move to <lane>

**Sheet vs Jira**
- <KEY> ('<tab>' row <n>, <tester>): sheet <result> · Jira <status> → <flag>

**Next**: `<command>`, <what it will do, and which stories it skips>
```

Use the dates as `DD-MM-YYYY HH:MM` in local time. When a file can't be
parsed, name the file and the error instead of guessing its state.
