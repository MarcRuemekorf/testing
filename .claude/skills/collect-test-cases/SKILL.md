---
name: collect-test-cases
description: Collects the raw inputs for testing a Jira story - the story itself (description, acceptance criteria, status, links) from the local Atlassian MCP server and the matching test-case rows from a Google Sheet - and saves them verbatim to test-cases/<STORY-KEY>/source.md. Use when asked to collect, fetch, or gather test cases or acceptance criteria for a Jira story or a JQL query, or as the first step before prepare-test-cases.
argument-hint: <STORY-KEY...|JQL> [google-sheet-url]
---

# Collect test cases

First stage of the testing pipeline:

1. **collect-test-cases** (this skill) → `test-cases/<KEY>/source.md`
2. prepare-test-cases → `test-cases/<KEY>/cases.json`
3. run-e2e-tests → `tests/<key>.e2e.ts`, `test-cases/<KEY>/results.json`
4. report-to-jira → Jira comment or Bug, logged in `test-cases/<KEY>/report.md`

This skill only **reads** from Jira and Google Sheets. It never writes to either.

## Connections

- **Jira**: the `atlassian` MCP server, registered in local scope for this project
  (`https://mcp.atlassian.com/v2/mcp`). v2 exposes discovery and execute tools
  rather than one fixed tool per action: discover the operation you need (get
  an issue, search with JQL, list accessible resources for the cloud id), then
  call it. If the server reports it needs authentication, stop and tell the
  user to run `/mcp`, select `atlassian`, and sign in. Use only this server for
  Jira. Ignore any `claude_ai_Atlassian` connector, which is a different
  connection.
- **Google Sheets**: the claude.ai Google Sheets connector, with tools
  `mcp__claude_ai_Google_Sheets__get_spreadsheet` (tabs and dimensions) and
  `mcp__claude_ai_Google_Sheets__get_values` (cell ranges). If they are deferred,
  load both in one ToolSearch call (`select:` with both names). Never call the
  connector's write tools (`append_values`, `update_values`, `batch_clear_values`,
  `update_spreadsheet`, ...) from this skill.

## Inputs

- One or more story keys (`SHOP-123`) or a JQL query. For JQL, list the
  matching issues and confirm the set with the user before collecting.
- The sheet: a URL argument, else `sheet` in `test-cases/config.json`, else
  ask. The spreadsheet id is the segment after `/d/` in the URL. If the URL has
  `#gid=`, that is the tab.

## Steps

1. **Resolve the story.** Fetch the issue. If it is a sub-task, or any issue
   that is not a story, collect its parent story instead and say so. Record:
   key, URL, summary, issue type, status **and status category** (the
   report-to-jira skill uses the status category), project key, description,
   acceptance criteria, components, fix versions, linked issues (key, link
   type, summary, status), and the parent epic.
   - Acceptance criteria may be in a custom field, in a description section
     ("Acceptance criteria", "AC", "Given/When/Then"), or in a checklist.
     Look in all three. Copy them **verbatim**, number them `AC1`, `AC2`, ...
     in the order they appear, and note which field they came from. If you
     find none, say so explicitly. Do not invent them here.
2. **Read the sheet.** Call `get_spreadsheet` for the tab list, then
   `get_values` on the tab that holds the test cases.
   - First time only, when `test-cases/config.json` has no `columns` mapping:
     show the header row and propose which column is the story key, case id,
     title, preconditions, steps, expected result, priority, and test data.
     Get the user's confirmation, then save the mapping to
     `test-cases/config.json` (shape below) so later runs reuse it.
   - Select the rows whose story-key column equals the story key, compared
     case-insensitively and with whitespace trimmed. Keep each row's
     1-based sheet row number.
   - If the sheet has no story-key column, show the user the rows and ask
     which ones belong to the story. Don't guess by title similarity.
3. **Write `test-cases/<KEY>/source.md`**, overwriting any previous one
   (format below). Copy everything verbatim: no summarizing, rewording, or
   fixing of typos. The prepare stage interprets. This stage records.
4. **Report back** in a few lines: the story, its status, the number of ACs
   found (and where), the number of sheet rows matched, and anything missing
   or odd (no AC, no rows, rows referencing ACs that don't exist, story
   already Done). Then suggest running `/prepare-test-cases <KEY>`.

## `test-cases/config.json`

```json
{
  "sheet": {
    "spreadsheetId": "<id>",
    "url": "<full url>",
    "tab": "<tab name>",
    "headerRow": 1
  },
  "columns": {
    "storyKey": "Story",
    "caseId": "ID",
    "title": "Title",
    "preconditions": "Preconditions",
    "steps": "Steps",
    "expected": "Expected result",
    "priority": "Priority",
    "testData": "Test data"
  }
}
```

Map a column to `null` when the sheet doesn't have it. Keep header names
exactly as they appear in the sheet.

## `source.md` format

```markdown
# <KEY>: <summary>

- URL: <url>
- Type: <issue type> · Status: <status> (category: <To Do|In Progress|Done>)
- Project: <project key> · Epic: <key or none> · Components: <...> · Fix versions: <...>
- Collected: <ISO timestamp>
- Sheet: <url>, tab "<tab>", rows <n, m, ...>

## Description

<verbatim>

## Acceptance criteria (source: <field name | description section | checklist | none found>)

- AC1: <verbatim>
- AC2: <verbatim>

## Linked issues

| Key | Link type | Summary | Status |
| --- | --- | --- | --- |

## Sheet rows

| Row | <header 1> | <header 2> | ... |
| --- | --- | --- | --- |
```
