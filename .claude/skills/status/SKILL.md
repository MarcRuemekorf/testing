---
name: status
description: Shows where the testing pipeline stands - the setup, the current session, which stage each story has reached (collected, prepared, tested, reported) from the files in test-cases/, what is out of date, the open questions from every cases.json gathered in one list, the sheet to-dos, and the next command to run. Read-only and offline. Use when asked where things stand, where we left off, what is next, or what is still open.
argument-hint: "[STORY-KEY...]"
---

# Pipeline status

Shows where the pipeline stands, so work can continue in a new chat. The
state lives in files, not in a conversation:

- `test-cases/config.json`: the setup (`jira`, `tester`, `sheet`) and the
  current `session`
- `test-cases/<KEY>/`: one folder per story, holding each stage's output

This skill only **reads** those files. It calls no MCP server and writes
nothing. To act on what it shows, the user runs the stage it suggests.

**Which stories**: the keys given as arguments. With none, every story in
`session.stories`, plus story folders that aren't in the session (from an
earlier session), listed separately.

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

   Add the details that tell where the story really is:
   - **Dates**: `Collected:` in `source.md`, `preparedAt` in `cases.json`,
     `runAt` in `results.json`, and the timestamp of the "Posted" section.
   - **Out of date**: a stage older than the stage before it, such as a
     `cases.json` prepared before the latest collect, or a `results.json`
     run before the latest prepare. Name the stage to run again.
   - **Prepared**: the number of cases, how many are `e2e` and how many
     `manual`. A story with no `e2e` case has nothing for `/test` to run:
     say so.
   - **Tested**: the `summary` counts, and on a ticket sheet the row's
     combined `row.sheetState` (or "row left unchanged" when `row` is
     `null`).
   - **Reported**: how many cases have `recordedInSheet` and `reportedAs`.
     Cases with a result but neither are still waiting for `/report`. A
     `report.md` with drafts but no "Posted" section means a report was
     drafted but not confirmed.
4. **Open questions.** Gather `openQuestions` from every `cases.json` of
   the stories shown. A question that appears in several stories, word for
   word, is shown once with the stories it applies to. List `decisions`
   (question → answer) separately, grouped the same way. Files from before
   `decisions` existed keep decisions in `openQuestions` (such as
   "Confirmed by the tester"): list those as decisions too.
5. **Sheet to-dos**, from the `Sheet:` line of each `source.md`: rows where
   the tester's name is missing, which the tester has to fill in the
   sheet before reporting.
6. **Next step**: the one command that moves the session forward, usually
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

**Next**: `<command>`, <what it will do, and which stories it skips>
```

Use the dates as `DD-MM-YYYY HH:MM` in local time. When a file can't be
parsed, name the file and the error instead of guessing its state.
