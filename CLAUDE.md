End-to-end tests use e2e; read .claude/skills/e2e/SKILL.md before writing or running one.

## Testing pipeline

Jira stories are tested in four stages. Each stage is a project skill and hands off through files in `test-cases/<STORY-KEY>/`. Work happens in a session (one tester, one topic) that `/collect` saves in `test-cases/config.json`. Without story keys, the later stages work on every story in the session.

1. `/collect [STORY-KEY...] [jql:"..."] [tester:<name>] [topic:<topic>] [sheet-url]`: starts the session (tester and topic are required), resolves the dynamic scope, and saves each story's acceptance criteria and sheet rows to `source.md`
2. `/prepare [KEY...]`: structured, reviewed plan in `cases.json`
3. `/test [KEY...]`: `tests/<key>.e2e.ts`, run with e2e, per-case results in `results.json`
4. `/report [KEY...]`: app defects posted as a story comment (in scope) or a linked Bug (out of scope or story Done), credited to the tester and topic, only after confirmation

Connections:
- Jira: the `atlassian` MCP server in local scope (`https://mcp.atlassian.com/v2/mcp`). Sign in with `/mcp`.
- Google Sheets: the claude.ai Google Sheets connector (`mcp__claude_ai_Google_Sheets__*`). Read-only in this pipeline.
- `test-cases/config.json` holds the default sheet, its column mapping (including tester and topic), and the current session.
