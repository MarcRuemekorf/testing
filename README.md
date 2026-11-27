# testing

A Claude Code pipeline for testing Jira stories end to end. It collects
acceptance criteria from Jira and test cases from a Google Sheet, turns them
into [e2e](https://e2e.com) tests, runs those tests against your app, and
reports the defects it finds back to Jira.

```mermaid
flowchart LR
    J[(Jira story)] --> C
    S[(Google Sheet)] --> C
    C["/collect-test-cases"] -->|source.md| P["/prepare-test-cases"]
    P -->|cases.json| R["/run-e2e-tests"]
    R -->|results.json| B["/report-to-jira"]
    B -->|in scope| CM[Comment on story]
    B -->|out of scope| BUG[New linked Bug]
```

## The pipeline

Each stage is a [Claude Code skill](https://code.claude.com/docs/en/skills)
in `.claude/skills/`. The stages hand off through files in
`test-cases/<STORY-KEY>/`, so you can inspect any stage, edit its output, or
rerun it on its own.

| Stage | Reads | Writes |
| --- | --- | --- |
| `/collect-test-cases <KEY> [sheet-url]` | The Jira story (description, acceptance criteria, status, links) and the sheet rows for that story | `source.md`, a verbatim snapshot |
| `/prepare-test-cases <KEY>` | `source.md` | `cases.json`, the reviewed test plan |
| `/run-e2e-tests <KEY>` | `cases.json` | `tests/<key>.e2e.ts` and `results.json` |
| `/report-to-jira <KEY>` | `results.json` | A Jira comment or Bugs, logged in `report.md` |

### Collect

Fetches the story. If you give it a sub-task, it collects the parent story
instead. It reads the acceptance criteria from a custom field, a description
section, or a checklist, and numbers them `AC1`, `AC2`, and so on. It also
reads the sheet rows whose story-key column matches the story. The first
time, it asks you to confirm which sheet column means what, and saves that
mapping to `test-cases/config.json`. This stage only reads from Jira and
the sheet.

### Prepare

Turns each sheet row into a test case and links it to the acceptance
criteria it verifies. When an acceptance criterion has no sheet case, it
adds one. It marks each case as automatable with e2e or manual, and lists
ambiguities as open questions instead of guessing. You review the plan
before it is saved.

### Run

Writes one e2e test file per story and one test per automatable case. Each
test title starts with its case id, which is how results map back to
cases. The skill then runs the tests and sorts every failure into one of
three kinds:

- **Test defect**: the test itself is wrong. The skill fixes the test and
  reruns it.
- **Environment**: the app can't be reached, the model isn't configured, or
  data is missing. The skill stops and tells you.
- **App defect**: the app does something the case says it shouldn't. Only
  these become findings.

The skill never loosens an assertion to turn a real defect green.

### Report

Routes each app defect:

- **Comment on the story** when the failure breaks one of the story's own
  acceptance criteria and the story is still open. All of these go into one
  comment.
- **New Bug, linked to the story** when the failure is outside the story's
  acceptance criteria (a regression, or a side effect elsewhere in the app),
  or when the story is already Done.

Before drafting, the skill checks for existing comments and open Bugs that
already cover the finding. **It posts nothing until you confirm the
drafts.** Claude can't start this skill on its own initiative: you have to
type `/report-to-jira`.

## Setup

Requirements: Node.js, [Claude Code](https://code.claude.com), access to
the Jira site, and a Google account that can read the test-case sheet.

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Connect Jira.** Add the Atlassian MCP server in local scope, which is
   private to you and not stored in the repo, then sign in from Claude Code:

   ```bash
   claude mcp add --scope local --transport http atlassian https://mcp.atlassian.com/v2/mcp
   ```

   Then run `/mcp` in a Claude Code session, select `atlassian`, and sign
   in.

3. **Connect Google Sheets.** The skills use the Google Sheets connector on
   claude.ai (Settings > Connectors). Connect it with a Google account that
   can read your sheet. To use Google's own
   [Sheets MCP server](https://developers.google.com/workspace/sheets/api/guides/configure-mcp-server)
   instead, you need your own Google Cloud OAuth client, and the tool names
   in the collect skill then need to change.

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
/collect-test-cases SHOP-123 https://docs.google.com/spreadsheets/d/<id>/edit
/prepare-test-cases SHOP-123
/run-e2e-tests SHOP-123
/report-to-jira SHOP-123
```

You can also ask in plain words, such as "collect and prepare the test
cases for SHOP-123". The first three skills start from a request like that.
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
sheet rows, and test results, which don't belong in a public repository.
