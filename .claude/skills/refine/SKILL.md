---
name: refine
description: Walks through the open questions in test-cases/<STORY-KEY>/cases.json together with the tester, one at a time - grouping questions shared by several stories, recommending an answer, applying each answer to the affected cases, and recording it under decisions. Offline, only edits cases.json. Use after prepare, when /status lists open questions, or when asked to refine, resolve, or go through the open questions of a story or the current test session.
argument-hint: "[STORY-KEY...]"
---

# Refine open questions

Optional step between prepare and test (collect → prepare → **refine** →
test → report). Prepare flags what it can't settle in `openQuestions`.
Refine settles them with the tester, applies each answer to the cases it
affects, and records the answer under `decisions`, so later stages and new
chats follow it.

It reads `test-cases/<KEY>/source.md`, `test-cases/context.md`, and
`test-cases/<KEY>/cases.json`, and only writes `cases.json`. It calls no MCP
server: it never writes to Jira or the sheet.

**Which stories**: the keys given as arguments. With none, every story in
`session.stories` from `test-cases/config.json`. Stories without a
`cases.json` are skipped: name them, and suggest `/prepare`.

## Steps

1. **Gather.** Read the `cases.json` of each story. Entries in
   `openQuestions` that only record a decision already taken (such as
   "Confirmed by the tester", or "the tester's decision") come from before
   `decisions` existed: list them, and after one confirmation for the whole
   list, move them to `decisions` without asking each one again.
2. **Group and order.** Show the same question once, with every story it
   applies to, also when the wording differs slightly but the meaning is the
   same. Order the questions:
   1. Ones that block `/test`: missing test data or accounts, unknown hosts
      or start paths, a case whose automation depends on the answer.
   2. Ones that change what a case checks: ambiguous or untestable ACs,
      conflicts between the sheet and the ACs.
   3. Notes for later stages, such as a sheet value report will ask about.
   Start with a numbered overview of all questions, so the tester knows how
   many there are, and can pick one to start with or skip.
3. **One question at a time.** First check the question's premise against
   `source.md` (the story, and the sheet row with its current values) and
   `context.md`. A question can be out of date or wrong, such as "no reason
   recorded" while the row's comment holds one. Say so, and ask the
   question that's left, or none. Then show:
   - the question in plain terms, with the context needed to answer it
     without opening other files: the story key and summary, the sheet tab
     and row, the AC quoted, the current cell values, and a concrete example
     of what an answer looks like
   - the stories and case ids it affects
   - why it matters: what goes wrong in test or report if it stays open
   - the options, with a recommendation based on `source.md`,
     `context.md`, and decisions already recorded

   An answer that needs a value (a link, a name, an account) is asked for
   in plain text, not as an option to pick: an option list drops the value.

   The tester picks an answer, or one of:
   - **Keep open**: it needs someone else (product owner, developer). Ask
     who, and add it to the question as `(asked <who>, <DD-MM-YYYY>)`.
     When useful, offer the question in a form ready to send.
   - **Not relevant**: record it as a decision with the reason as answer.

   Never answer a question for the tester. Facts about the environment, such
   as whether an account exists, come from the tester.
4. **Apply the answer** to the affected stories right away, so progress
   survives if the chat ends:
   - Change only what the answer settles: `testData`, `startPath`,
     `preconditions`, `steps`, `expected`, `automation` and
     `manualReason`, or a case added or removed. Show the change per case
     before writing it.
   - Move the question from `openQuestions` to `decisions`.
   - When cases changed, set `preparedAt` to now, so `/status` shows any
     earlier `results.json` as out of date. When only the question moved,
     leave `preparedAt` alone.
   - A new question that comes up along the way goes to the end of the
     list, and into `openQuestions`, in the format of `question-format.md`
     next to this file. Questions are objects in that format; older ones can
     be plain strings. When you touch a story's `openQuestions`, convert its
     remaining plain-string questions to the format too, keeping their
     meaning.
   - In `decisions`, `question` is the one-line question.
5. **Wrap up.** Per story: decisions recorded, cases changed, questions still
   open. Then the next command: `/test` when nothing left open blocks it,
   otherwise name what still has to be answered first. When answers changed
   cases that already have results, say `/test` must run again for them.

## Rules

- Keep case ids stable. A removed case is gone, but its id is never reused.
- An answer that conflicts with an AC doesn't change the AC. The case
  follows the answer, and the decision says why it differs from the AC.
- Secrets never go in `cases.json`. An account answer gives a credential
  **name** for `testData`, as in prepare.
- A question already in `decisions` is never asked again. If the tester
  wants to change an answer, update that decision (new `answer` and
  `decidedAt`) and apply it the same way.

## `decisions` format

In `cases.json`, next to `openQuestions`:

```json
"decisions": [
  {
    "question": "Does an account with a billing account but no IBAN exist on QA?",
    "answer": "Yes: credential customer-billing-without-iban.",
    "decidedAt": "<ISO timestamp>",
    "cases": ["MAK-312-TC02"]
  }
]
```

`question` is the question as it was asked (without a "Keep open" note).
`cases` lists the case ids the answer changed or applies to, and is empty
when it applies to the story as a whole.
