---
name: report
description: Reports the app defects found by the test skill (test-cases/<STORY-KEY>/results.json) to Jira, credited to the session's tester and topic, either as one comment on the parent story (failures within the story's acceptance criteria while it is still open) or as new Bug issues linked to the story (out-of-scope failures, regressions, or a story already Done). Drafts everything first and posts only after the user confirms.
argument-hint: "[STORY-KEY...]"
disable-model-invocation: true
---

# Report findings to Jira

Last stage of the testing pipeline (collect → prepare → test → **report**).

**Which stories**: the keys given as arguments. With none, use every story
in `session.stories` from `test-cases/config.json` that has a
`results.json`. With no keys and no session, ask. Draft all of them first,
then confirm them all together, so the user reviews everything that will
be posted in one pass.

It reads `test-cases/<KEY>/results.json` and `cases.json`, and writes to
Jira through the local `atlassian` MCP server. v2 exposes discovery and
execute tools: discover the operation (add comment, create issue, create
issue link, search with JQL, get create metadata), then call it. If the
server needs authentication, tell the user to run `/mcp` and sign in to
`atlassian`.

Posting to Jira is visible to the whole team and can't be fully undone.
**Draft first. Post only after the user explicitly confirms the drafts.**

## 1. Select findings

Only cases in `results.json` with `classification: "app-defect"`.
Never report `test-defect`, `environment`, `passed`, `skipped`, or
`not-automated` cases. If `results.json` is missing or has no app
defects, say so and stop.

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

## 5. Confirm, then post

Show the user the routing decisions (finding → comment or Bug, and why)
and the full drafts. Post only after the user explicitly says to post.
If they edit, update `report.md` and show the result again.

Post in this order: Bugs first, then their links, then the story comment.
The comment can then reference the new Bug keys, for example "Out of
scope, filed as SHOP-456".

## 6. Record

Append to `test-cases/<KEY>/report.md` a "Posted" section with the
timestamp, each comment's URL or id, and each new Bug key and URL. Also
add `reportedAs` to each reported case in `results.json`, for example
`{ "type": "comment", "issue": "SHOP-123", "commentId": "..." }` or
`{ "type": "bug", "issue": "SHOP-456" }`. A later run then knows what is
already in Jira.

If a post fails partway, report exactly what was and wasn't posted. Don't
retry blindly, because that can create duplicates.
