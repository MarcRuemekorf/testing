# Questions for the tester

Every question the pipeline asks the tester, in `openQuestions` of
`cases.json` (prepare, test, refine) or in the `## Open questions` section of
`report.md` (report), uses this shape, so the TestPilot UI can show it as a
short question with an answer control that fits it:

```json
{
  "question": "Which callback URL should the sign-in checks expect?",
  "context": "The Notes give https://qa.login.makkelijk.local/oauth/callback/google.\nGoogle doesn't accept a .local host as a redirect URI.",
  "answer": {
    "type": "choice",
    "options": ["The Firebase handler the app uses", "The URL from the Notes"],
    "recommended": "The Firebase handler the app uses",
    "other": true
  },
  "cases": ["MAK-599-TC01", "MAK-599-TC02"]
}
```

- `question`: one line, at most about 100 characters, ending in `?`. Name a
  case by what it checks, never by its id alone.
- `context`: what the tester needs to answer, at most 5 short lines
  (separated by `\n`). The UI hides it behind "More context". Leave out what
  the question already says.
- `answer.type`:
  - `yesno`: the answer is yes or no. Optional `options` to rename the two
    buttons (such as `["Wait for it", "Mark it Blocked"]`).
  - `choice`: one of a few known answers in `options` (2 to 5, each a short
    phrase). Set `other: true` when another answer is possible; the UI then
    offers a text field for it.
  - `text`: only when the answer is really free text (a URL, a name, a
    number). Add `placeholder` with an example.
- `answer.recommended`: the option you'd pick, when you have a
  recommendation. The UI marks it.
- `cases`: the case ids the answer affects (empty when none).

In `report.md`, write the questions as a JSON array in a fenced `json` block
directly under `## Open questions`, and nothing else in that section.

Older files can hold questions as plain strings. Read those as a `text`
question; when you rewrite such a file, convert them to this shape.

An answer comes back as text: the chosen option, `Yes` or `No` (or the
renamed button), or the tester's own text.
