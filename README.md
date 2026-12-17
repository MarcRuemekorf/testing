# TestPilot

TestPilot is a Claude Code pipeline for testing Jira stories end to end. It collects
acceptance criteria from Jira and test cases from a Google Sheet, turns them
into [e2e](https://e2e.com) tests, runs those tests against your app, records
the results in the sheet the way the sheet's own instructions say, and
reports the defects it finds back to Jira.

```mermaid
flowchart LR
    S[(Google Sheet)] --> SU["/setup (once)"]
    SU -->|context.md| C
    T([Tester + topic]) --> C
    J[(Jira story)] --> C
    S --> C
    C["/collect"] -->|source.md| P["/prepare"]
    P -->|cases.json| R["/test"]
    R -->|results.json| B["/report"]
    B -->|every result| SR[Sheet results]
    B -->|in scope| CM[Comment on story]
    B -->|out of scope| BUG[New linked Bug]
```

## The pipeline

Each stage is a [Claude Code skill](https://code.claude.com/docs/en/skills)
in `.claude/skills/`. The stages hand off through files in
`test-cases/<STORY-KEY>/`, so you can inspect any stage, edit its output, or
rerun it on its own.

Work happens in a **session**: one tester testing one topic. `/collect`
starts the session and saves it to `test-cases/config.json`. The later
stages work on the session's stories when you give them no story keys, and
the Jira report credits the session's tester and topic.

| Stage | Reads | Writes |
| --- | --- | --- |
| `/setup [sheet-url] [tabs...]` (once) | The sheet's tabs, header row, and recording instructions | The column mapping in `config.json`, the rules in `context.md`, and the instructions in `instructions-snapshot.json` |
| `/collect [scope]` | The Jira stories in scope (description, acceptance criteria, status, links) and the matching sheet rows | The session in `config.json`, and `source.md` per story, a verbatim snapshot |
| `/prepare [KEY...]` | `source.md` | `cases.json`, the reviewed test plan |
| `/test [KEY...]` | `cases.json` | `tests/<key>.e2e.ts` and `results.json` |
| `/report [KEY...]` | `results.json`, `context.md` | Results in the sheet, plus a Jira comment or Bugs, logged in `report.md` |

### Setup: record the context once

Point `/setup` at the sheet and at the tabs that explain how to record a
result. Besides the instruction text, it reads what the sheet enforces
itself: dropdown values, colour rules, and cell notes. It then proposes:

- the column mapping, including the result columns
- the result states, and which pipeline outcome maps to each (passed →
  `Pass`, app defect → `Fail`, and so on)
- where results go (the case's own row or a log tab), with their formats,
  colours, and how a Jira defect is referenced
- which instructions the pipeline can't follow automatically, so report
  reminds the tester of them
- what to post in Jira per result, if the sheet says so. That replaces
  report's default comment-or-Bug routing.

It handles both kinds of test sheet: one row per test case, and one row per
Jira ticket, where the cases come from the ticket's acceptance criteria and
results are combined into the ticket's row. Tabs can have their own column
mapping. Context tabs, such as per-session charters with test data and
variants, feed `/prepare` and `/test`. Only instruction content is watched,
not the columns the team updates daily.

Rules the instructions don't settle are marked as proposals. After you
confirm, the rules are saved to `test-cases/context.md`, and every later
stage follows them. Run it again whenever you want to change the rules.

The context stays current on its own: every `/collect` re-reads the
instructions and compares them with the snapshot taken at setup. When they
changed, it shows the difference and asks you to re-confirm the rules
before collecting.

### Collect

Starts a session. It always needs a **tester** (how they are named in Jira
reports) and a **topic** (the feature area, release, or epic being tested),
and asks for whichever is missing.

The scope is dynamic. Mix any of these:

| Scope | Selects |
| --- | --- |
| `SHOP-123 SHOP-130` | Those stories |
| `jql:"project = SHOP AND sprint in openSprints()"` | The issues the query returns |
| `tester:Anna` | Sheet rows in Anna's tester column |
| `topic:Checkout` | Sheet rows with that topic, from a column or a tab per topic |

Filters combine (`tester:Anna topic:Checkout` means Anna's checkout rows),
and the stories follow from the rows they select. Tester filters only the
sheet. It is never matched to a Jira assignee. If a topic has no sheet
rows, collect offers a Jira search on labels, components, or epic instead.
It always shows the resolved scope and waits for your OK.

For each story, it reads the acceptance criteria from a custom field, a
description section, or a checklist, and numbers them `AC1`, `AC2`, and so
on. This stage only reads from Jira and the sheet.

### Prepare

Turns each sheet row into a test case and links it to the acceptance
criteria it verifies. When an acceptance criterion has no sheet case, it
adds one. It marks each case as automatable with e2e or manual, and lists
ambiguities as open questions instead of guessing. You review the plan
before it is saved.

### Test

Writes one e2e test file per story and one test per automatable case. Each
test title starts with its case id, which is how results map back to
cases. Tests are tagged with the story key and the topic, so
`npx e2e run --tag topic-checkout` runs a whole topic. The skill then runs the tests and sorts every failure into one of
three kinds:

- **Test defect**: the test itself is wrong. The skill fixes the test and
  reruns it.
- **Environment**: the app can't be reached, the model isn't configured, or
  data is missing. The skill stops and tells you.
- **App defect**: the app does something the case says it shouldn't. Only
  these become findings.

The skill never loosens an assertion to turn a real defect green.

### Report

Records **every** result in the sheet, following `context.md`: the state,
the other result fields in their formats, colours where the sheet doesn't
apply them itself, and references to the Jira defects. Before writing, it
re-checks the target cells, so it doesn't overwrite a result someone
recorded in the meantime. Afterwards it reads the cells back to confirm.
It only touches the cells of the cases in this report.

For Jira, it routes each app defect:

- **Comment on the story** when the failure breaks one of the story's own
  acceptance criteria and the story is still open. All of these go into one
  comment.
- **New Bug, linked to the story** when the failure is outside the story's
  acceptance criteria (a regression, or a side effect elsewhere in the app),
  or when the story is already Done.

Every comment and Bug says who tested it and under which topic ("Tested
by Anna · Topic: Checkout"). Before drafting, the skill checks for existing
comments and open Bugs that already cover the finding.

The sheet updates and the Jira drafts are shown together. **Nothing is
written until you confirm.** Jira goes first, so the sheet can reference
the new Bug keys. Claude can't start this skill on its own initiative: you
have to type `/report`.

## Setup

Requirements: Node.js, [Claude Code](https://code.claude.com), access to
the Jira site, and a Google account that can edit the test-case sheet.

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Connect Jira**, with one Atlassian MCP server per company, in local
   scope (private to you and not stored in the repo):

   ```bash
   claude mcp add --scope local --transport http atlassian-<company> https://mcp.atlassian.com/v2/mcp
   ```

   Then start a new Claude Code session, run `/mcp`, select the server, and
   sign in. On Atlassian's consent screen, **choose that company's site**,
   so each server only reaches its own company's Jira. `/setup` records
   which server and site belong to each sheet, and the pipeline never uses
   any other.

3. **Connect Google Sheets.** The skills use the Google Sheets connector on
   claude.ai (Settings > Connectors). Connect it with a Google account that
   can edit your sheet, since `/report` records results there. To use
   Google's own
   [Sheets MCP server](https://developers.google.com/workspace/sheets/api/guides/configure-mcp-server)
   instead, you need your own Google Cloud OAuth client, and the tool names
   in the skills then need to change.

4. **Point e2e at your app and a model.** `e2e.config.ts` reads the app
   URL from `APP_URL`. For agent steps it uses the Vercel AI Gateway, which
   reads `AI_GATEWAY_API_KEY`:

   ```bash
   export APP_URL=https://staging.example.com
   export AI_GATEWAY_API_KEY=...
   npx e2e doctor
   ```

   To use another model provider, see the
   [e2e models docs](https://e2e.com/docs/models).

5. **Approve the `e2e` MCP server** when Claude Code asks at the start of
   your first session. The server is registered in `.mcp.json`, and it lets
   Claude walk your app live while writing tests.

## Usage

In a Claude Code session in this directory:

```text
/setup https://docs.google.com/spreadsheets/d/<id>/edit "How to test"
/collect tester:Anna topic:Checkout
/prepare
/test
/report
```

`/setup` is needed once per sheet. After that, a session starts with
`/collect`. Without story keys, each stage works on every story in the
session. Give
keys to work on specific stories: `/collect SHOP-123 tester:Anna
topic:Checkout`, then `/test SHOP-123`.

You can also ask in plain words, such as "collect everything Anna tests
for checkout". The first three skills start from a request like that.
The report skill only runs when you type its command.

## Layout

```text
.claude/skills/        pipeline skills (and a link to the e2e skill)
.agents/skills/e2e/    the e2e skill, written by `npx e2e init`
e2e.config.ts          app target and model for agent steps
tests/                 generated e2e tests
test-cases/            pipeline working files (git-ignored)
.e2e/                  run output: report, traces, cache (mostly git-ignored)
```

`test-cases/` is git-ignored on purpose. It holds Jira story content,
sheet rows, the sheet's instructions and recording rules, and test results,
which don't belong in a public repository.
