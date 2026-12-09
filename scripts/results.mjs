// Shared by the testing UI and scripts/rerun.mjs: how results.json combines its cases into the
// ticket's row and summary, and the fingerprint of the plan the tests were written for.
import { createHash } from 'node:crypto';

// context.md: "the worst case result counts, in this order: Failed, Blocked, Not testable, Passed with remarks, Passed."
export const WORST = ['Failed', 'Blocked', 'Not testable', 'Passed with remarks', 'Passed'];

// The parts of the e2e cases a test is written from. When they change, the tests may be out of date.
export const planDigest = (plan) => createHash('sha256').update(JSON.stringify((plan?.cases ?? [])
  .filter(c => c.automation === 'e2e')
  .map(c => [c.id, c.title, c.startPath, c.testData, c.preconditions, c.steps, c.expected]))).digest('hex').slice(0, 16);

// Whether the story's tests can run again without Claude: every e2e case has a test (titles start
// with the case id) and the plan is the one the tests were written for. Results from before the
// digest existed have none; then coverage alone decides.
export const rerunCheck = (plan, results, testText) => {
  if (!plan) return { ok: false, reason: 'No test plan yet' };
  if (!testText) return { ok: false, reason: 'No tests written yet' };
  const missing = plan.cases.filter(c => c.automation === 'e2e' && !new RegExp(`['"\`]${c.id}: `).test(testText)).map(c => c.id);
  if (missing.length) return { ok: false, reason: `No test yet for ${missing.join(', ')}` };
  if (results?.planDigest && results.planDigest !== planDigest(plan)) return { ok: false, reason: 'The test plan changed since the tests were written' };
  return { ok: true, reason: null };
};

// The ticket's row (the worst result of the cases that have one) and the summary, as /test writes
// them. "pending" lists the manual cases still without a result; nothing is recorded while it isn't
// empty (context.md). What report added to the row (reportedAs, recordedInSheet, ...) stays as long
// as the row's result is the same.
export const finishResults = (results, plan) => {
  const before = results.row;
  const withState = results.cases.filter(c => c.sheetState && !['not-automated', 'skipped'].includes(c.status));
  const rank = (st) => { const i = WORST.indexOf(st); return i < 0 ? 1.5 : i; };
  const worst = [...withState].sort((a, b) => rank(a.sheetState) - rank(b.sheetState))[0];
  const rowCase = plan.cases.find(c => c.sheetRow);
  const pending = plan.cases.filter(c => c.automation !== 'e2e' && !results.cases.find(r => r.id === c.id)?.manual).map(c => c.id);
  results.row = worst && rowCase
    ? { ...(before?.sheetState === worst.sheetState && before?.sheetRow === rowCase.sheetRow ? before : {}),
      sheetTab: rowCase.sheetTab, sheetRow: rowCase.sheetRow, sheetState: worst.sheetState, basis: withState.filter(c => c.sheetState === worst.sheetState).map(c => c.id), pending }
    : null;
  const count = (st) => results.cases.filter(c => c.status === st).length;
  results.summary = { passed: count('passed'), failed: count('failed'), flaky: count('flaky'), skipped: count('skipped'), blocked: count('blocked'), notAutomated: count('not-automated') };
  return results;
};
