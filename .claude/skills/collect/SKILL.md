---
name: collect
description: Starts a test session on a topic for the tester recorded at setup, and collects its raw inputs - Jira stories (description, acceptance criteria, status, links) from the local Atlassian MCP server and test-case rows from a Google Sheet - saving them verbatim to test-cases/<STORY-KEY>/source.md and the session to test-cases/config.json. The scope is dynamic - any mix of story keys, JQL, and topic. Use when asked to collect, fetch, or gather test cases or acceptance criteria, for stories or a topic, or as the first step before prepare.
argument-hint: "[STORY-KEY...] [jql:\"...\"] [topic:<topic>] [sheet-url]"
---

# Collect test cases

First stage of the TestPilot pipeline:

1. **collect** (this skill) → session in `test-cases/config.json`, and `test-cases/<KEY>/source.md` per story
2. prepare → `test-cases/<KEY>/cases.json`
3. test → `tests/<key>.e2e.ts`, `test-cases/<KEY>/results.json`
4. report → Jira comment or Bug, logged in `test-cases/<KEY>/report.md`

This skill only **reads** from Jira and Google Sheets. It never writes to either.

## Connections

- **Jira**: only the local MCP server named in `jira.server` of
  `test-cases/config.json` (one per company, such as `atlassian-company`), and
  only the site in `jira.site`. Pass `jira.cloudId` as `cloudId` on every
  call. Use its direct tools `getJiraIssue` and `searchJiraIssuesUsingJql`
  (as `mcp__<server>__<tool>`). For anything else, call `discover` and then
  `executeRead` with the discovered operation name. This skill never calls
  `executeWrite` or `executeDestructive`.
  - If the server needs authentication, stop and tell the user to run
    `/mcp`, select that server, and sign in.
  - Never fall back to another company's server or to the
    `claude_ai_Atlassian` connector, even if a story isn't found. A key
    that isn't on this site belongs to another company, or doesn't exist.
    Say so and leave it out.
- **Google Sheets**: the claude.ai Google Sheets connector, with tools
  `mcp__claude_ai_Google_Sheets__get_spreadsheet` (tabs and dimensions) and
  `mcp__claude_ai_Google_Sheets__get_values` (cell ranges). If they are deferred,
  load both in one ToolSearch call (`select:` with both names). Never call the
  connector's write tools (`append_values`, `update_values`, `batch_clear_values`,
  `update_spreadsheet`, ...) from this skill.

## The session: tester and topic

Every collect run starts or extends a **session**: one tester testing one
topic. The tester and topic are recorded in `test-cases/config.json`, carried
into every later stage, and shown in the Jira report ("Tested by ... · Topic
..."). A session can't start without both.

- **Tester**: always `tester` in `config.json`, recorded once by setup.
  Collect doesn't take a tester as input. When a run asks for another
  tester, say that the tester is set at setup, and offer to run setup
  again to change it. The tester doesn't select rows: the topic does.
- **Topic**: what is being tested, such as a feature area ("Checkout"), a
  release, or an epic. Take it from `topic:` or the request. If only story
  keys were given, propose one from their shared epic, component, or summary,
  and confirm it with the user.

If `config.json` already holds a session with a different topic, or a
tester that no longer matches `tester`,
ask whether to **start a new session** (it replaces the session block; story
folders stay) or **add** these stories to the current one.

## Scope: what to collect

The scope is any mix of the inputs below, given as arguments or in plain
language ("everything for checkout"):

| Input | Selects |
| --- | --- |
| Story keys (`SHOP-123`) | Those stories |
| `jql:"..."` | The issues the query returns |
| `topic:<topic>` | Sheet rows whose topic column matches, or the sheet tab named after the topic (see `topicSource` below) |
| A sheet URL | Which sheet to read. Else `sheet` in `config.json`, else ask. The spreadsheet id is the segment after `/d/`, and `#gid=` names the tab. |

How the scope resolves:

- **The topic selects, the tester never does.** `topic:Checkout` means
  every Checkout row, whoever's name is in its tester column. The topic
  filters the sheet, not Jira.
- **Check the tester's name on the selected rows.** For each row, compare
  its tester column with `tester`. A name among several (`Olivier & Marc`)
  counts as a match. Collect never writes the name itself, and never maps
  the tester onto a Jira field such as assignee. If the sheet has no
  tester column, skip this check and say so.
  - **Empty**: the row is collected. List it in the scope summary and tell
    the tester to put their name in the tester column of that row (tab
    and row number).
  - **Someone else's name**: the row is never collected, whatever the
    request, including explicit story keys. Warn, naming each row (tab,
    row number, key) and who it is assigned to, and give the follow-up:
    to take it over, agree it with that tester and change the name in the
    sheet, then run collect again. The sheet decides who tests a row, so
    collect offers no way around it. (The TestPilot UI's Collect button on a
    story's page writes the tester's name in that one Tester cell after the
    tester confirms; this skill never does.)
- **Archived stories**: a story with a folder in `test-cases/.archive/`
  was archived by the tester in the TestPilot UI. Leave it out of a topic
  collect or sync and name it. Collect it only when its key is given, and
  then ask the tester to restore it in the UI first, so its earlier work
  comes back instead of a fresh folder.
- **Check the Jira assignee too.** A story (or, for a sub-task row, the
  sub-task) assigned in Jira to **another tester** is left out like a row
  with someone else's name, even when its sheet row is empty. The testers
  are the values of the sheet's tester dropdown (or the distinct names in
  its tester columns); compare the assignee's display name with them by
  first name, case-insensitively. An assignee who isn't a tester (a
  developer) doesn't count. List these in the warning with the assignee.
- **The stories come from the selected rows**: the distinct values in their
  story-key column, plus any keys or JQL results given explicitly. For an
  explicit key, also take its rows that pass the topic filter. When the
  tester imports specific keys into the current session (the TestPilot UI's
  Import), take every row of those keys whatever its topic: the tester
  named the ticket. The tester check above still applies to those rows.
- **When topic matches no sheet rows** (no topic column or tab, or no
  matches), offer a Jira search instead, such as
  `labels = "<topic>" OR component = "<topic>" OR "Epic Link" = <key>`,
  adapted to the site's fields. Run it only after the user agrees, and
  collect its stories without sheet rows.
- **Matching**: compare topic, tester names, and story keys case-insensitively
  with whitespace trimmed. When nothing matches exactly but near values
  exist (`checkout` / `Checkout flow`), show them and ask.
  Never widen the match on your own.
- **Confirm before collecting.** Show the resolved scope: tester, topic,
  each story with its summary, status, and number of matched rows, plus any
  matched rows without a story key, the rows missing the tester's name,
  and the warning for rows left out because they are assigned to someone
  else. Collect after the user agrees. With more
  than ten stories, ask first whether the scope is meant to be that wide.

Sub-tasks: a sub-task that has its own sheet row (the row's key is the
sub-task's key) is the ticket the sheet tracks: collect it as itself, with
its own description, acceptance criteria and row, and name the parent
story in `source.md` as context only (on the Epic line, as "Parent:
<key> <summary> (<status>)"). Other sub-task rows of that parent are not
part of it. When a key points at a sub-task or another non-story issue
without its own row, use its parent story instead and say so.

## Steps

1. **Load the context.** Read `test-cases/config.json` (the sheet, the
   column mapping, the instruction ranges, and the current session) and
   `test-cases/context.md`. If either is missing, the pipeline isn't set up
   for this sheet yet: follow the setup skill (`.claude/skills/setup/SKILL.md`)
   first, then continue here. If a sheet URL was given that differs from
   `config.json`, that is a new sheet: run setup for it too.
   - If `tester` is missing, run setup's tester step first and save it,
     then continue.
   - If `jira.cloudId` is `null` (the site is pending), stop. Tell the user
     to sign in to `jira.server` with `/mcp` and run `/setup` again to
     verify the site. Never collect against an unverified site.
2. **Establish the session**: tester and topic, as above.
3. **Resolve the scope** and confirm it, as above. Read every row of the
   relevant tabs once, keeping each row's 1-based sheet row number and its
   tab, then filter locally rather than reading tab by tab per story.
   - Each tab has its own column mapping (`sheet.tabs[].columns`). Use the
     mapping of the tab a row comes from.
   - Leave out rows that `skip` marks as not to test, and rows the
     context's ground rules exclude (such as tickets on hold). List them
     in the scope summary as skipped, with the reason.
   - With `rowModel: "ticket"`, each row is a story: the row's key is the
     story, and its cases come from the story's acceptance criteria in
     prepare.
4. **Collect each story.** Fetch the issue and record: key, URL, summary,
   issue type, status **and status category** (the report skill uses the
   status category), project key, description, acceptance criteria,
   components, labels, fix versions, linked issues (key, link type,
   summary, status), the parent epic, and the attachments.
   - **Attachments**: list them only (fetch the issue with the `attachment`
     field): id, file name, type, size, who added it and when. Never
     download one here. Most are extra context, so the tester fetches a
     story's attachments when needed, with the Fetch attachments button on
     its page in the TestPilot UI.
   - Acceptance criteria may be in a custom field, in a description section
     ("Acceptance criteria", "AC", "Given/When/Then"), or in a checklist.
     Look in all three. Copy them **verbatim**, number them `AC1`, `AC2`, ...
     in the order they appear, and note which field they came from. If you
     find none, say so explicitly. Do not invent them here.
5. **Write `test-cases/<KEY>/source.md`** for each story, overwriting any
   previous one (format below). When `sheet.contextTabs` exist, read each
   context tab once and add the entry matching the story's topic (for
   example its session charter) under "Context", verbatim. A context tab
   with `matchBy: "storyKey"` is matched on the story's key in its
   `keyColumn` instead (for example a team's status list), with its header
   in `headerRow`; add the matching row, or nothing when the key isn't
   there. Context tabs are never written. Copy everything verbatim: no summarizing,
   rewording, or fixing of typos. The prepare stage interprets. This stage
   records.
6. **Save the session** to `test-cases/config.json`.
7. **Report back** in a few lines: tester, topic, and per story its status,
   the number of ACs (and where they came from), and the number of rows.
   Repeat the sheet to-dos: rows still missing the tester's name, and
   the rows left out because they are assigned to someone else, with the
   follow-up to take one over. Also list anything missing or odd: no ACs, no rows, rows without a story
   key, rows that reference ACs that don't exist, or a story already Done.
   Then suggest `/prepare`, which with no argument prepares every story in
   the session.

## `test-cases/config.json`

Setup writes `jira`, `tester`, `sheet` (with per-tab `columns`), and
`instructions` (see the setup skill). This skill reads them and only writes
the `session` block, copying `tester` into it so later stages read it from
the session:

```json
{
  "jira": { "...": "from setup" },
  "tester": "Anna",
  "sheet": { "...": "from setup" },
  "instructions": { "...": "from setup" },
  "session": {
    "tester": "Anna",
    "topic": "Checkout",
    "scope": { "stories": [], "jql": null, "topic": "Checkout" },
    "stories": ["SHOP-123", "SHOP-130"],
    "startedAt": "<ISO timestamp>",
    "updatedAt": "<ISO timestamp>"
  }
}
```

- `sheet.topicSource`: `"column"` (the `topic` column), `"tab"` (one tab
  per topic, matched by tab name against `sheet.tabs`), or `null` (topic
  doesn't filter the sheet).
- `session.scope` records what was asked for. `session.stories` records
  what it resolved to. Later stages use `session.stories` when they get no
  story keys.
- This file is git-ignored with the rest of `test-cases/`. It holds the
  tester's name and the sheet id, so keep it out of the public repo.

## `source.md` format

```markdown
# <KEY>: <summary>

- URL: <url>
- Type: <issue type> · Status: <status> (category: <To Do|In Progress|Done>)
- Project: <project key> · Epic: <key or none> · Components: <...> · Labels: <...> · Fix versions: <...>
- Session: tester <tester> · topic <topic>
- Collected: <ISO timestamp>
- Sheet: <url>, tab "<tab>", rows <n, m, ...> (filters: <topic filter applied, or none>; tester name missing on rows <...>, or none)

## Description

<verbatim>

## Acceptance criteria (source: <field name | description section | checklist | none found>)

- AC1: <verbatim>
- AC2: <verbatim>

## Linked issues

| Key | Link type | Summary | Status |
| --- | --- | --- | --- |

## Attachments

| Id | File | Type | Size | Added |
| --- | --- | --- | --- | --- |
| <attachment id> | <file name> | <mime type> | <size, such as 1.2 MB> | <author>, <DD-MM-YYYY> |

<or "None." when the story has no attachments>

## Sheet rows

| Tab | Row | <header 1> | <header 2> | ... |
| --- | --- | --- | --- | --- |

## Context (from <context tab>, entry <topic>)

<the matching entry, verbatim, one line per column: "<header>: <value>">
```
