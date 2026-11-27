End-to-end tests use e2e; read .claude/skills/e2e/SKILL.md before writing or running one.

## Testing pipeline

Jira stories are tested in four stages. Each stage is a project skill and hands off through files in `test-cases/<STORY-KEY>/`:

1. `/collect-test-cases <KEY> [sheet-url]`: story and acceptance criteria from Jira, plus test-case rows from Google Sheets, saved to `source.md`
2. `/prepare-test-cases <KEY>`: structured, reviewed plan in `cases.json`
3. `/run-e2e-tests <KEY>`: `tests/<key>.e2e.ts`, run with e2e, per-case results in `results.json`
4. `/report-to-jira <KEY>`: app defects posted as a story comment (in scope) or a linked Bug (out of scope or story Done), only after confirmation

Connections:
- Jira: the `atlassian` MCP server in local scope (`https://mcp.atlassian.com/v2/mcp`). Sign in with `/mcp`.
- Google Sheets: the claude.ai Google Sheets connector (`mcp__claude_ai_Google_Sheets__*`). Read-only in this pipeline.
- `test-cases/config.json` holds the default sheet and its column mapping.
