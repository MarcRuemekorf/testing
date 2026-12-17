---
name: report
description: Records every test result in the Google Sheet following the sheet's own recording rules (test-cases/context.md), and reports the app defects found by the test skill (test-cases/<STORY-KEY>/results.json) to Jira, credited to the session's tester and topic, either as one comment on the parent story (failures within the story's acceptance criteria while it is still open) or as new Bug issues linked to the story (out-of-scope failures, regressions, or a story already Done). Drafts everything first and posts only after the user confirms.
argument-hint: "[STORY-KEY...]"
disable-model-invocation: true
---

# Report findings to Jira

Last stage of the TestPilot pipeline (collect → prepare → test → **report**).

**Which stories**: the keys given as arguments. With none, use every story
in `session.stories` from `test-cases/config.json` that has a
`results.json`, except stories whose `report.md` ends with a "Skipped"
section: the tester decided they need no report (the reason is in that
section). Name them, and report one only when its key is given. With no
keys and no session, ask. Draft all of them first,
then confirm them all together, so the user reviews everything that will
be posted in one pass.

It reads `test-cases/<KEY>/results.json` and `cases.json`.

**Jira connection**: only the local MCP server named in `jira.server` of
`test-cases/config.json`, and only the site in `jira.site`. Pass
`jira.cloudId` as `cloudId` on every call.

- Direct tools (as `mcp__<server>__<tool>`): `getJiraIssue`,
  `searchJiraIssuesUsingJql`, `listJiraIssueComments`,
  `addOrEditJiraIssueComment`, `createJiraIssue`.
- Anything else (issue link types, creating an issue link, create
  metadata): call `discover`, then `executeRead` for lookups or
  `executeWrite` for the link, with the discovered operation name. Never
  call `executeDestructive`, and never edit or transition existing issues.
  Use `addOrEditJiraIssueComment` only to add a comment: never pass a
  comment id to edit one, not even a comment this skill posted earlier.
- If the server needs authentication, tell the user to run `/mcp` and sign
  in to it.
- Every story and Bug in this report must be on `jira.site`. Never post
  through another company's server or the `claude_ai_Atlassian`
  connector. If something doesn't resolve on this site, stop and ask.

It has two outputs, drafted together and confirmed once:

- **Jira**: by default, app defects only, as a story comment or new Bugs
  (sections 1 to 4). When `test-cases/context.md` has a `## Jira`
  section, that section decides what goes to Jira for each sheet state
  instead (for example a comment on every pass, and always a linked Bug on
  a failure). It replaces sections 1 and 2 for Jira. Sections 3 to 6 still
  apply.
- **The Google Sheet**: every result, recorded the way `test-cases/context.md`
  says (section 4b).

Posting to Jira and writing to the sheet are both visible to the whole team
and can't be fully undone. **Draft first. Write only after the user
explicitly confirms the drafts.**

## 0. Check the rules are current

`context.md` holds the rules the user confirmed at setup. The sheet's team
can change its instructions since then, so check them before drafting
anything:

- Re-read every range in `instructions.ranges` of `config.json`, the
  header rows of the test-case tabs, the dropdown on each state column,
  and the conditional formats of those tabs.
- Compare them **by meaning** with `context.md`: the allowed states and
  what each means, which columns to fill and how, date and note formats,
  defect references, what goes to Jira per state, formatting, and the
  writable columns. Also check that every header the column mapping uses
  still exists.
- **Same meaning** (wording, typos, layout): say so in one line and go on.
- **Different meaning**, or a mapped header that is gone: stop before
  drafting. Show what changed, quoted from the sheet, and which rules in
  `context.md` it affects, and ask the user to run `/setup` to re-confirm
  them. Never draft or write with rules the user hasn't confirmed against
  the current instructions.

## 1. Select findings

If `results.json` is missing, say so and stop.

When `context.md` requires every case to have a result before reporting,
check that first: a case of `cases.json` that is missing from
`results.json`, or is still `not-automated` or `skipped` without a
`manual` result, blocks the whole story. Draft nothing for it, neither
Jira nor the sheet, and name the cases that still need a result.

- **For Jira**: only cases with `classification: "app-defect"`. Never
  report `test-defect`, `environment`, `passed`, `skipped`, or
  `not-automated` cases to Jira. With no app defects, Jira gets nothing,
  but the sheet is still recorded. When `context.md` has a `## Jira`
  section, select by sheet state per that section instead. On a ticket
  sheet, that is the ticket's combined `row.sheetState`. Never post
  `test-defect` cases, whatever the section says.
- **For the sheet**: every case in `results.json`, each with its
  `sheetState`.
- **The tester's verdict**: an e2e case with a `verdict` is reported by
  the verdict, never by what the run decided (kept under `e2e`). The
  verdict's note is the finding (`actual`): write it as what was checked
  and what happened. The run's screenshots and trace still belong to the
  case.

- **Developer proof** (`proof` on a case, see the test skill): a manual
  result the tester took over from it says so in its note; keep that in
  the post, so a pass based on the developer's evidence isn't read as seen
  on QA. An e2e case with a `proof.conflict` goes into the post for that
  ticket in one line (the run's result stands): it usually means the fix
  isn't deployed to QA yet, which the developers need to know.

Before drafting, **re-fetch the story's current status** from Jira. The
status in `results.json` may be stale, and it decides the route.

## 2. Route each finding (scope rule)

Apply in order:

1. **Story status category is Done** (Done, Closed, Resolved, ...) →
   **new Bug**. The story is finished, so a comment would go unnoticed.
2. The case has `acRefs`, and the failing expectation is what one of those
   ACs requires → **comment on the story**. The story doesn't meet its own
   acceptance criteria yet.
3. Anything else → **new Bug**. This covers failures in behaviour outside
   the story's ACs: regressions in existing features, side effects in
   other areas, and sheet cases with empty `acRefs`.

Ask the user, instead of routing it yourself, when the finding is marked
`uncertain`, or when the case maps to an AC but the failure is in a part
of the flow that AC doesn't cover.

## 3. Avoid duplicates

- **Comment**: read the story's existing comments. Don't repeat a finding
  that an earlier e2e comment already reported as still failing for the
  same case id. Mention it as "still failing" in the new comment instead.
- **Bug**: search with JQL for open Bugs in the project that link to the
  story or mention the case id, for example
  `project = <PROJECT> AND issuetype = Bug AND statusCategory != Done AND (issue in linkedIssues(<KEY>) OR text ~ "<case id>")`.
  If one already covers the finding, propose a comment on that Bug
  instead of a new one. Also check `test-cases/<KEY>/report.md` for
  findings this skill already posted.

## 4. Draft

Write all drafts to `test-cases/<KEY>/report.md` and show them to the
user.

**Layout of `report.md`**, which the TestPilot UI reads to show the draft,
take comments on it, and post it:

- **One draft**, never alternatives side by side (no "Draft A / Draft B").
  When the route depends on the tester's answer (an `uncertain` finding,
  see step 2), draft the route you recommend, and put the choice under
  `## Open questions`, saying what the other answer changes (result,
  Bug or comment, lane). The answer comes back as feedback, and the
  redraft follows it.
- Each Jira post is a level-2 section whose heading starts with `Jira:`
  (with the colon): `## Jira: comment on <KEY>`, or
  `## Jira: new Bug, <link type> <KEY>`. The sheet table is under
  `## Sheet`. Only these sections are posted.
- Everything else (checks, routing, reminders) goes in other level-2
  sections, and nothing nests a post one level deeper. No other heading
  starts with "Jira" or "Sheet": a note on the ticket's lane is
  `## Ticket in Jira`, not `## Jira status`.
- **`report.json`**: after `report.md`, write
  `test-cases/<KEY>/report.json`, listing exactly what approving the draft
  posts. The TestPilot UI offers "Approve & post" only when it lists
  something, and the post run posts only what it lists:

  ```json
  {
    "posts": [{ "heading": "Jira: comment on SHOP-123", "kind": "comment", "issue": "SHOP-123" }],
    "cells": ["J196", "K196"],
    "nothingToPost": null
  }
  ```

  `posts`: one entry per `## Jira:` section, its heading without `## `
  (`kind` is `comment` or `bug`). `cells`: every sheet cell whose value
  changes, as an A1 address, including cells marked "(needs permission)";
  cells that stay are left out. When both lists are empty, the draft posts
  nothing: `nothingToPost` says why in one line (the rule or the missing
  result that holds it back, and what comes first), and `report.md` then
  has no `## Jira:` section and no changed cell.

The templates below are defaults. Where `context.md` sets rules for the
wording of comments, Bugs or sheet notes (for example what developers can
and can't be expected to know, such as the pipeline's case ids), those
rules win: leave out or rephrase what they exclude.

**Story comment**: one comment for all in-scope findings, not one per
finding:

```markdown
**E2E test run: <n> acceptance criteria not met**
Tested by <tester> · Topic: <topic>
Run: <runAt> · Environment: <appUrl> · <browser> · e2e <version>

**<AC id>: <AC text, shortened if long>**
- **<case id>: <case title>**
  - Step: <failedStep>
  - Expected: <expected>
  - Actual: <actual>
  - Evidence: `<tracePath>` (local to the test run)

Passed: <case ids> · Not automated: <case ids>
```

**Bug**: one per distinct defect. Two cases failing on the same root
cause share one Bug, and its description lists both.

- Project: the story's project. Issue type: `Bug`. Check that it exists
  with the project's create metadata. If it doesn't, or a required field
  has no obvious value, ask the user.
- Summary: `<area>: <actual behaviour> instead of <expected>`, under
  about 100 characters, describing the defect (not "test failed").
- Description:

  ```markdown
  Found by e2e case <case id> while testing <KEY> (<story summary>).

  **Tested by**: <tester> · **Topic**: <topic>
  **Environment**: <appUrl> · <browser> · <runAt>

  **Preconditions**
  - <from cases.json>

  **Steps to reproduce**
  1. <from cases.json steps, in user terms, not test code>

  **Expected**: <expected>
  **Actual**: <actual>

  **Evidence**: trace `<tracePath>` and screenshots, local to the test run.
  **Related acceptance criteria**: <AC ids, or "none: outside the story's scope">
  ```

- Link: create an issue link **Bug relates to <KEY>** (link type
  "Relates"; if the site names it differently, list the link types and
  pick the plain "relates" one).
- Priority: set it only if the field exists and the case's `priority`
  maps clearly onto it. Otherwise leave the default.

`<tester>` and `<topic>` come from `session` in `results.json`. The tester
is credited as plain text: don't @-mention them or set them as assignee or
reporter, because the tester's Jira account isn't known.

Comment and description bodies are Markdown. If the tool asks for
Atlassian Document Format instead, convert them and keep the structure.

Never include secrets, passwords, tokens, cookies, or personal data from
the app in a comment or Bug. Refer to accounts by credential name only.
Don't claim screenshots are attached unless an upload actually succeeded.

## 4b. Draft the sheet updates

Follow `test-cases/context.md` exactly: its states, fields, formats,
defect references, and formatting. It's the sheet's own instructions,
confirmed by the user in setup. Where it says nothing, ask rather than
invent a convention.

- **Target cells**: each case's `sheetTab` and `sheetRow`, with the result
  columns from that tab's `columns.result` in `config.json`
  (`sheet.tabs[]`), or a new row in the log tab if `context.md` says
  results are appended. A case without a sheet row (`origin: "ac-derived"`
  on a case sheet) is never added to the test-case tab on its own
  initiative: list these cases and ask whether to add rows for them.
- **The right row**: row numbers shift when the team sorts, inserts, or
  deletes rows. Read the row's story-key cell (and case-id cell on a case
  sheet) and check it still holds this case's key. If it doesn't, find
  the key in the tab: exactly one match becomes the target row, and the
  draft says it moved. No match or several matches: stop for that case
  and ask.
- **The right columns**: find each result column by its header name
  (`columns.result` in `config.json`) in the tab's current header row,
  never by a column letter remembered from setup. If a header is missing
  or appears twice, stop and ask.
- **The tester's own row only**: read the row's tester column. The row is
  the tester's when it holds `session.tester`, alone or among several
  names (`Olivier & Marc`).
  - Empty: the row may be recorded. When the result's tester column is
    the same column (a tab without a separate "Tested by"), writing the
    name claims the row: say so in the draft.
  - Someone else's name (assigned after collect): leave the row and the
    ticket's Jira posts out of this report entirely, and warn: the tester
    has to agree it with them and change the name in the sheet first.
    Never write over another tester's name, in any column.
- **Ticket sheets** (`rowModel: "ticket"`): write one result per ticket,
  from `row` in `results.json`, not one per case. When `row` is `null`
  (nothing was automated), leave the row unchanged.
- **Never write** a column in the tab's `neverWrite` list. Never write
  outside the result columns.
- **Values**: the `sheetState`, then the other fields in the formats
  `context.md` gives. Write the tester as recorded in the session, and
  defect references with the Jira keys from this report. A Bug drafted but
  not yet created has no key yet, so mark it `<new Bug>` in the draft and
  fill it in after posting.
- **Decisions**: read `decisions` in `cases.json`. Those that limit what
  was checked (checked in the UI only, web only, a case not run for lack of
  test data) go briefly into the notes cell, so a pass isn't read as more
  than it is. A decision that names a sheet state for the ticket (such as
  Blocked for missing test data) is the proposed state; show it in the
  draft with the decision as the reason.
- **Current content**: read the target cells now. Without asking, report
  only fills an empty cell, or replaces a placeholder state (`Not started`,
  `In progress`) on the tester's own row. Everything else that already
  holds a value is not overwritten by default:
  - For a notes cell, follow `context.md`'s rule (for example "add the
    note after it as an update").
  - Any other existing value (a result such as `Passed`, a date, a name)
    stays as it is unless the user gives explicit permission **for that
    cell**. Show it in the draft as `old → new (needs permission)`, and
    ask per cell. A general "go ahead" on the whole draft is not
    permission. Without permission, the cell keeps its value, and the
    draft says what was not recorded.
- **Instructions it can't follow**: from the "Not followed automatically"
  section of `context.md`. Add them to the draft as reminders for the
  tester.

Add the sheet draft to `report.md` as a table: tab, row, case id, and one
column per field (`old → new` where a cell changes).

Questions the tester has to answer before posting go in `report.md` under
`## Open questions`, as a JSON array in the format of
`.claude/skills/refine/question-format.md` (one-line question, at most 5
lines of context, an answer type that fits). Leave the section out when
there are none.

## 5. Confirm, then write

Show the user the routing decisions (finding → comment or Bug, and why),
the full Jira drafts, and the sheet draft. Write only after the user
explicitly says to. If they edit, update `report.md` and show it again.

Write in this order:

1. **Jira**: Bugs first, then their links, then the story comment. The
   comment can then reference the new Bug keys, for example "Out of scope,
   filed as SHOP-456".
2. **The sheet**, now that every defect reference has its Jira key:
   - Load `mcp__claude_ai_Google_Sheets__update_values`,
     `mcp__claude_ai_Google_Sheets__append_values`, and
     `mcp__claude_ai_Google_Sheets__update_spreadsheet` in one ToolSearch
     call if they are deferred.
   - Right before writing, **re-read the target rows**: the key cell, the
     tester column, and the target cells. If the key moved, the row is now
     someone else's, or a target cell changed since the draft (someone
     else recorded a result meanwhile), stop and show the difference
     before writing anything.
   - Values: `update_values` on exactly the target range, one call per
     contiguous block. For a log tab, use `append_values`. `update_values`
     takes strings, numbers, and booleans.
   - Formatting, only when `context.md` asks for it and no colour rule
     handles it: `update_spreadsheet` with a `repeatCell` request on exactly
     the target cells. `repeatCell` takes the tab's numeric `sheetId` from
     `sheet.tabs` in `config.json`, and 0-based, end-exclusive row and
     column indices (sheet row 12 is `startRowIndex: 11, endRowIndex: 12`).
     Use the narrowest `fields` mask, such as
     `userEnteredFormat.backgroundColorStyle`.
   - Never clear, delete, insert, sort, or reformat anything outside the
     target cells, and never touch rows of cases outside this report.
   - **Read back** the written cells with `get_values` and compare them
     with the draft. If a value was stored differently (for example a date
     kept as text where the sheet expects a date), report it instead of
     claiming success.

## 6. Record

Append to `test-cases/<KEY>/report.md` a "Posted" section with the
timestamp, each comment's URL or id, each new Bug key and URL, and the
sheet ranges written (with any read-back differences). Also add
`recordedInSheet: { "range": "'Tab'!F12:J12", "at": "<ISO timestamp>" }`
to each recorded case, and `reportedAs` to each case reported to Jira in
`results.json`, for example
`{ "type": "comment", "issue": "SHOP-123", "commentId": "..." }` or
`{ "type": "bug", "issue": "SHOP-456" }`. A later run then knows what is
already in Jira.

If a post fails partway, report exactly what was and wasn't posted. Don't
retry blindly, because that can create duplicates.
