End-to-end tests use e2e; read .claude/skills/e2e/SKILL.md before writing or running one.

## Testing pipeline

Jira stories are tested in four stages. Each stage is a project skill and hands off through files in `test-cases/<STORY-KEY>/`. Work happens in a session (one tester, one topic) that `/collect` saves in `test-cases/config.json`. The tester is set once by `/setup`; the session's topic comes from `/collect`. Without story keys, the later stages work on every story in the session.

0. `/setup [sheet-url] [instruction tabs...]`, once per sheet: column mapping, the tester (rerun to switch tester), plus the sheet's own instructions for recording results, turned into confirmed rules in `test-cases/context.md`. `/report` re-checks the instructions before drafting and asks for a new `/setup` when their meaning changed.
1. `/collect [STORY-KEY...] [jql:"..."] [topic:<topic>] [sheet-url]`: starts the session for the setup's tester (topic is required), resolves the dynamic scope, and saves each story's acceptance criteria and sheet rows to `source.md`
2. `/prepare [KEY...]`: structured, reviewed plan in `cases.json`. Optionally followed by `/refine [KEY...]`: walks through the plan's open questions with the tester one at a time, applies each answer to the cases, and records it under `decisions`
3. `/test [KEY...]`: `tests/<key>.e2e.ts`, run with e2e, per-case results in `results.json`
4. `/report [KEY...]`: every result recorded in the sheet per `context.md`, and app defects posted as a story comment (in scope) or a linked Bug (out of scope or story Done), credited to the tester and topic. Both are drafted together and written only after confirmation.

`/status [KEY...]` shows where things stand at any point: the stage each story has reached, what is out of date, all open questions in one list, the sheet to-dos, mismatches between the sheet's results and Jira statuses, the tickets still to move in Jira (Passed → Next version, Failed or Blocked → More Work Required, moved by the tester), and the next command. `/status all` checks every row with a result in the sheet against Jira, for all testers. It only reads: `test-cases/`, the sheet rows, and their Jira statuses.

`npm run ui` opens a local UI on http://127.0.0.1:4321 (bound to this machine only): an inbox of the collected stories, each story's test plan, results and report, and buttons that run `/prepare` (per story or as a batch), `/test` and `/report` through Claude Code headless (`ui/server.mjs`), plus one that renews QA access. A report is drafted with the Jira and Sheets write tools disabled; it is only posted after the tester approves the draft in the UI, with the sheet cells they allow to be overwritten. A prepare from the UI skips the review step and leaves its questions in `openQuestions` for `/refine`. Collect and refine still start in chat. Job logs go to `test-cases/.ui-jobs/`.

Connections:
- Jira: one local MCP server per company, `atlassian-<company>` (`https://mcp.atlassian.com/v2/mcp`), each signed in via `/mcp` to that company's site only. `jira.server`, `jira.site`, and `jira.cloudId` in `config.json` (set by `/setup`) decide which one the pipeline uses. Never use another company's server or the `claude_ai_Atlassian` connector.
- Google Sheets: the claude.ai Google Sheets connector (`mcp__claude_ai_Google_Sheets__*`). Only `/report` writes to it, to the confirmed target cells.
- `test-cases/config.json` holds the sheet, the tester, its column mapping (including tester, topic, and result columns), the instruction ranges, and the current session. `context.md` holds the recording rules. Both are git-ignored.
