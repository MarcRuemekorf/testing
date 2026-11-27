---
name: setup
description: Records the testing context once - which Google Sheet and tabs hold the test cases, the column mapping, the tester, and the sheet's own instructions for recording results (result states, which cells to fill, formats, colours, defect references) - and turns them into confirmed rules in test-cases/context.md that collect, prepare, test, and report follow. Use when setting up the pipeline for a sheet, when pointing it at instruction or test-case tabs, or when the sheet's recording instructions have changed.
argument-hint: "[sheet-url] [instruction tab or range...]"
---

# Set up the testing context

Run this once per sheet. It records everything the pipeline needs to know
about the sheet and who tests, so the other stages only need a story and
a topic:

- `test-cases/config.json`: where things are (the Jira site and its MCP
  server, the sheet, its tabs, the column mapping, the instruction ranges)
  and the tester
- `test-cases/context.md`: the confirmed rules for recording results
- `test-cases/instructions-snapshot.json`: the instructions verbatim, as
  captured, which collect compares against on every run to detect changes

All three are git-ignored with the rest of `test-cases/`.

This skill only **reads** the sheet. Results are written later, by report,
after the user confirms.

## Sheets tools

The claude.ai Google Sheets connector. If its tools are deferred, load
`mcp__claude_ai_Google_Sheets__get_spreadsheet` and
`mcp__claude_ai_Google_Sheets__get_values` in one ToolSearch call.

- `get_spreadsheet` with `fields: ["sheets.properties.sheetId", "sheets.properties.title"]`
  lists the tabs with their numeric ids (report needs the ids for formatting).
- `get_values` reads cell text in a range (`'Tab name'!A1:Z200`).
- `get_spreadsheet` with `ranges` and `includeGridData: true` also returns
  what the cell text doesn't show. Ask only for the fields you need:
  - `sheets.data.rowData.values.note`: cell notes, where sheets often keep
    instructions for a column
  - `sheets.data.rowData.values.dataValidation`: dropdowns, which give the
    exact allowed values of a state column
  - `sheets.data.rowData.values.effectiveFormat.backgroundColor`: cell colours
  - `sheets.conditionalFormats`: rules that colour cells automatically

## Steps

1. **Load what exists**: `test-cases/config.json`, `context.md`, and
   `instructions-snapshot.json`. If they exist, this is an **update**: show
   what changes compared to the current rules, rather than starting over.
2. **The sheet**: a URL argument, else `sheet` in `config.json`, else ask.
   List its tabs with their ids.
3. **The Jira site this sheet belongs to.** Each company's Jira has its own
   local MCP server, named `atlassian-<company>` (`claude mcp list` shows
   them). Ask which company the sheet is for, and use that server's
   `getAccessibleAtlassianResources` to list the sites it can reach.
   - Exactly one site, and it's the expected one: record it.
   - Several sites: ask which one, and record that one.
   - The server needs authentication: tell the user to run `/mcp` and sign
     in to it, choosing that company's site on Atlassian's consent screen.
     The other steps can go on. Save `jira` with `cloudId: null` and a
     `status` saying it's pending. Collect refuses to start until a later
     setup run has verified the site and recorded its `cloudId`.
   - No server for this company: stop and give the user the command to add
     one: `claude mcp add --scope local --transport http atlassian-<company> https://mcp.atlassian.com/v2/mcp`.
     Then they sign in with `/mcp` in a new session.

   Never use the `claude_ai_Atlassian` connector or another company's
   server for this sheet. The point of recording the site is that findings
   can only ever go to this company's Jira.
4. **The instructions**: the tabs or ranges the user points at as
   arguments, else ask which tabs hold the recording instructions. Show the
   tab list so they can pick. Instructions can also live in the test-case
   tab itself: in header notes, in a legend block, or in dropdowns. Read
   those as well.
   - Read every instruction range with `get_values`, and the header row of
     the test-case tabs with notes, dropdowns, and colour rules.
   - Keep the text **verbatim**. Don't summarize it here.
   - **Watch only what instructs.** Leave out cells the team changes day
     to day (assignments, planned dates, status, counts, ticket lists),
     even inside an instruction tab. Otherwise collect reports "changed"
     every morning. Narrow the ranges to the instruction columns.
   - **Context tabs**: tabs that describe how to test per topic or session
     (charters, test-data lists). Record them in `sheet.contextTabs` with
     the column that links them to a row's topic. Watch their instruction
     columns too. Prepare and test use the matching entry.
5. **The column mapping**, per test-case tab, since tabs can have
   different headers. From each tab's header row, propose which column is
   the story key, case id, title, preconditions, steps, expected result,
   priority, test data, tester, and topic, and whether topic comes from a
   column or from tab names. Add the **result columns** the instructions
   name (state, date, tester, notes, defect reference, environment, and so
   on). Also record:
   - `rowModel`: `"case"` when a row is one test case, `"ticket"` when a
     row is one Jira ticket whose cases come from its acceptance criteria.
   - `skip`: a column and value that mark rows not to test (for example
     an Action column whose value isn't "Test").
   - `neverWrite`: columns the pipeline must never write, such as a column
     that mirrors Jira status.
6. **The tester**: who runs the pipeline from this checkout. The config is
   git-ignored, so each tester has their own setup, and collect takes the
   tester from here instead of asking every session. Ask for the name, and
   offer the distinct values of the tabs' tester columns, so it matches
   the sheet exactly: collect checks it on the topic's rows, and report
   writes it in the tester result column and credits it in Jira. Never infer it from
   the git config, the OS user, or the Jira account. To switch tester,
   run setup again.
7. **Derive the rules** into `context.md` (format below). For each rule,
   note the instruction it comes from, quoted in short. Where the
   instructions are silent or ambiguous, propose a rule and **mark it
   `(proposed)`**. Don't present a guess as the sheet's rule. In
   particular:
   - **States**: the exact allowed values, taken from the dropdown when
     there is one, since a value outside a dropdown is rejected or flagged.
     Map every pipeline outcome to exactly one state: `passed`,
     `app-defect`, `flaky`, `not-automated`, `skipped`, and `environment`
     (only used when the user chooses to record environment failures
     instead of stopping).
   - **Where results go**: the cells of the case's own row (overwritten
     with the latest run), or a new row per run in a log tab (keeping
     history). Follow what the instructions say.
   - **Formats**: date format, how the tester is named, note structure,
     and how a Jira defect is referenced (key, URL, or hyperlink formula).
   - **Formatting**: colours or styles per state. If a colour rule already
     colours the state column automatically, the rule is "write the value
     only". Never add manual colours on top of it.
   - **Not automatable**: instructions the pipeline can't follow (for
     example "attach a screen recording" or "get sign-off from the PO").
     List them, so report can remind the tester instead of pretending.
   - **Jira per state**: if the instructions say what to post in Jira for
     a result (a comment on a pass, always a linked Bug on a failure, a Low
     Bug for remarks, ...), write them as a `## Jira` section. Report then
     follows that section instead of its default comment-or-Bug routing.
   - **One row, several cases** (`rowModel: "ticket"`): how case results
     combine into the row's one state, such as "the worst result counts".
8. **Confirm**: show the Jira server and site, the column mapping, the tester, and the rules, with the
   `(proposed)` ones highlighted, and let the user correct them. Write the
   files only after the user agrees.
9. **Save**:
   - `config.json`: `jira`, `tester`, `sheet` (with per-tab `columns`),
     and `instructions` (shape below). Keep an existing `session` block as it
     is.
   - `instructions-snapshot.json`: built mechanically, never retyped by
     hand, so collect can rebuild the same file and compare it exactly.
     Save each `get_values` response exactly as returned to its own JSON
     file in the session scratchpad. Then build the snapshot with Python:
     `{"ranges": {<range>: <values>}, "meta": {"headers": ..., "dropdowns": ...,
     "conditionalFormats": [{"range", "condition", "value"}]}}`, written
     with `json.dump(..., ensure_ascii=False, indent=1, sort_keys=True)`
     and a trailing newline.
   - `context.md`: the confirmed rules, with `(proposed)` markers removed
     from the rules the user accepted.
10. Suggest `/collect` next.

## `config.json` additions

```json
{
  "jira": {
    "server": "atlassian-<company>",
    "site": "https://<company>.atlassian.net",
    "cloudId": "<from getAccessibleAtlassianResources>"
  },
  "tester": "Anna",
  "sheet": {
    "spreadsheetId": "<id>",
    "url": "<full url>",
    "headerRow": 1,
    "topicSource": "column",
    "rowModel": "case",
    "tabs": [
      {
        "title": "Test cases",
        "sheetId": 0,
        "columns": {
          "storyKey": "Story",
          "caseId": "ID",
          "title": "Title",
          "preconditions": "Preconditions",
          "steps": "Steps",
          "expected": "Expected result",
          "priority": "Priority",
          "testData": "Test data",
          "tester": "Tester",
          "topic": "Topic",
          "skip": { "column": "Action", "testWhen": "Test" },
          "result": { "state": "Status", "date": "Tested on", "tester": "Tested by", "notes": "Notes", "defect": "Bug" },
          "neverWrite": ["Jira status"]
        }
      }
    ],
    "contextTabs": [{ "title": "Charters", "sheetId": 1, "keyColumn": "Topic" }]
  },
  "instructions": {
    "ranges": ["'How to test'!A1:F60", "'Charters'!A1:H30"],
    "snapshot": "test-cases/instructions-snapshot.json",
    "capturedAt": "<ISO timestamp>"
  }
}
```

Map a column to `null` when the sheet doesn't have it. Keep header names
exactly as they appear in the sheet.

## `context.md` format

```markdown
# Testing context

- Sheet: <url> · Captured: <ISO timestamp> · Source ranges: <list>

## Result states

| Sheet state | Meaning (from the instructions) | Pipeline outcomes |
| --- | --- | --- |
| Pass | ... | passed |
| Fail | ... | app-defect |
| Blocked | ... | environment |
| Not run | ... | not-automated, skipped |

Allowed values: <exact list, from the dropdown on '<tab>'!<col>>

## Recording a result

- Where: <the case's own row, columns ... | a new row in '<log tab>'>
- Fields: <column>: <what goes in it, and in which format>
- Defect reference: <format>
- Formatting: <per state, or "value only, the colour rule on <range> colours it">
- Existing text in a cell: <append as an update | replace only with explicit permission>

## Jira (only when the instructions define it; replaces report's default routing)

- <state>: <comment on the ticket | linked Bug, priority ... | nothing>, with <required content>

## Not followed automatically

- <instruction>: <what the tester has to do by hand>
```
