---
name: prepare
description: Turns the raw Jira story and Google Sheet rows collected in test-cases/<STORY-KEY>/source.md into a reviewed, structured test plan at test-cases/<STORY-KEY>/cases.json - each case traced to its acceptance criteria and sheet row, with steps, expected results, test data, and whether it can be automated with e2e. Use after collect, or when asked to prepare, normalize, or review test cases for a story or the current test session.
argument-hint: "[STORY-KEY...]"
---

# Prepare test cases

Second stage of the TestPilot pipeline (collect → **prepare** → test → report).
It reads `test-cases/<KEY>/source.md` and writes `test-cases/<KEY>/cases.json`.
It works offline from those files and calls no MCP server. If `source.md` is
missing, or older than the user expects, run collect first.

**Which stories**: the keys given as arguments. With none, use every story
in `session.stories` from `test-cases/config.json`, and name the session's
tester and topic before starting. With no keys and no session, ask. Prepare
the stories one at a time, with one review per story, unless the user asks
to review them together.

The Jira acceptance criteria say **what** must hold. The sheet rows say **how**
QA wants it checked. Both feed the plan.

## Steps

1. **Read** `source.md`, `test-cases/context.md` (the sheet's own
   vocabulary: priority scale, state names, instructions on writing cases),
   and, if it exists, the current `cases.json`. Where `context.md` says how
   the sheet defines something, follow it over the defaults below.
   - The "Context" section of `source.md` (such as the session charter)
     supplies preconditions, test data, variants to walk, and checks. Use
     it to fill those fields. Where it disagrees with the acceptance
     criteria, follow `context.md` (typically: the ticket's acceptance
     criteria win).
   - `attachments.json`, when the tester fetched the story's attachments:
     each file's summary. One marked `essential` (a design, a spec, a
     recording of the bug) supplies expected results, steps and test data:
     use it and name the file in the case. One marked `context` only
     informs. An attachment never adds an acceptance criterion: where it
     disagrees with or goes beyond the criteria, ask in `openQuestions`.
   - Points the context lists as open decisions are not expected results.
     Leave them out of `expected`, and mention them in `openQuestions`.
   - **Ticket rows** (`rowModel: "ticket"` in `config.json`): the sheet row
     is the ticket, not a case. Skip step 2. In step 3, every case comes
     from the acceptance criteria (`origin: "ac-derived"`), and every case
     gets the ticket row's `sheetTab` and `sheetRow`, so report records
     the combined result there. A row's "how to test" column (if mapped)
     guides the approach. With no acceptance criteria, propose cases from
     the summary and the context, mark each `(proposed)` in its title, and
     ask the user before saving.
2. **Turn each sheet row into a case.**
   - `id`: the sheet's case id if it has one, else `<KEY>-TC<nn>` (two digits,
     in sheet order).
   - Split steps and expected results into one action or outcome per entry.
     Keep the sheet's wording. Only remove numbering and merge line-wraps.
   - `acRefs`: the ACs this case verifies, judged by meaning, not keywords. Use
     an empty list when the case checks behaviour outside the story (for
     example a regression check on an existing feature). Don't stretch a
     mapping to make every row fit.
3. **Cover the gaps.** For each AC that no sheet case verifies, add one case
   with `origin: "ac-derived"`, written from the AC alone. Never add cases
   for behaviour that no AC or sheet row asks for.
4. **Decide automation per case.** `automation: "e2e"` when it can run
   end-to-end in a browser against the app. `"manual"`, with a
   `manualReason`, when it needs something e2e can't reach (a physical
   device, a real email inbox or payment provider without a test double, or
   visual judgement with no clear pass/fail).
5. **Flag problems instead of resolving them silently**, in `openQuestions`:
   ambiguous ACs, sheet cases that contradict an AC, missing test data or
   credentials, and expected results that can't be checked objectively.
   Write each one in the question format of
   `.claude/skills/refine/question-format.md`: a one-line question, at most
   5 lines of context, and an answer type that fits (yes/no, a choice of
   options, or free text), with your recommendation when you have one.
   Choices the user settles during review (such as the priority mapping) go
   to `decisions` instead, in the format `/refine` describes.
6. **Show the plan before saving.** Print a table: id, title, ACs,
   origin, priority, automation. Then list the AC coverage (each AC →
   case ids) and the open questions. Let the user adjust, then write
   `cases.json`. If a previous `cases.json` exists, show what changed.
7. Suggest `/refine` next when open questions remain, otherwise `/test`.
   With no argument, both work on every story in the session.

## Rules

- Secrets never go in `cases.json`. When a case needs an account or a key,
  put a **name** in `testData` (`"credential": "standard-user"`). The test
  stage maps it to e2e `credentials` or `secrets` in `e2e.config.ts`, read
  from environment variables.
- Keep ids stable across re-runs: an existing case keeps its id even if its
  sheet row moves. The run and report stages key results on these ids.
- On a re-run, keep the existing `decisions` and follow them. Don't ask a
  decided question again unless the new `source.md` changes its premise;
  then move it back to `openQuestions` and say why.
- `session` is copied from the `Session:` line of `source.md`, which
  records who collected the story and under which topic. Don't take it from
  the current `config.json`, which may since belong to another session.
- `acceptanceCriteria` is copied verbatim from `source.md`. The report stage
  uses it to decide whether a failure is in the story's scope.

## `cases.json` format

```json
{
  "story": {
    "key": "SHOP-123",
    "summary": "...",
    "url": "https://<site>.atlassian.net/browse/SHOP-123",
    "projectKey": "SHOP",
    "status": "In Progress",
    "statusCategory": "In Progress",
    "acceptanceCriteria": [{ "id": "AC1", "text": "verbatim" }]
  },
  "session": { "tester": "Anna de Vries", "topic": "Checkout" },
  "sources": {
    "sourceFile": "test-cases/SHOP-123/source.md",
    "collectedAt": "<ISO timestamp from source.md>",
    "sheet": { "url": "...", "tab": "...", "rows": [12, 13] }
  },
  "preparedAt": "<ISO timestamp>",
  "cases": [
    {
      "id": "SHOP-123-TC01",
      "title": "outcome-style title, e.g. 'shows the discount in the cart total'",
      "origin": "sheet",
      "sheetTab": "Test cases",
      "sheetRow": 12,
      "acRefs": ["AC1"],
      "priority": "high",
      "automation": "e2e",
      "manualReason": null,
      "startPath": "/cart",
      "preconditions": ["signed in as a standard user", "one item in the cart"],
      "testData": { "credential": "standard-user", "coupon": "SAVE10" },
      "steps": ["apply coupon SAVE10"],
      "expected": ["the cart total is reduced by 10%"]
    }
  ],
  "coverage": { "AC1": ["SHOP-123-TC01"] },
  "openQuestions": [],
  "decisions": []
}
```

`origin` is `"sheet"` or `"ac-derived"`. `sheetTab` and `sheetRow` (1-based)
say where the case lives in the sheet, and report records results there.
Both are `null` for
ac-derived cases on a case sheet. On a ticket sheet (`rowModel: "ticket"`),
every case carries the ticket row's tab and row. `priority` is `high`, `medium`, or `low` (map the sheet's
own scale and note the mapping in `openQuestions` the first time). `startPath`
is the app path the case starts on, or `null` if unknown.
