// Shared by the TestPilot UI and scripts/rerun.mjs: how results.json combines its cases into the
// ticket's row and summary, and the fingerprint of the plan the tests were written for.
import { createHash } from 'node:crypto';

// context.md: "the worst case result counts, in this order: Failed, Blocked, Not testable, Passed with remarks, Passed."
export const WORST = ['Failed', 'Blocked', 'Not testable', 'Passed with remarks', 'Passed'];

// The tester's own result, on a manual case or as their verdict on an e2e case, as results.json records it.
export const TESTER_RESULTS = {
  'Passed': { status: 'passed', classification: null },
  'Passed with remarks': { status: 'failed', classification: 'app-defect', breaksAcceptance: false },
  'Failed': { status: 'failed', classification: 'app-defect', breaksAcceptance: true },
  'Blocked': { status: 'blocked', classification: 'environment' },
  'Not testable': { status: 'blocked', classification: 'environment', uncertain: true },
};

// What identifies a failure: the error, the failing step's line, its locator and the page. Results
// written by Claude before `failure` existed have only errorCode and the line at the end of failedStep.
export const failureKey = (c, failedStep = c.failedStep) => c.failure
  ?? (c.errorCode ? { code: c.errorCode, line: Number(failedStep?.match(/:(\d+)\)\s*$/)?.[1]) || null } : null);
export const sameFailure = (was, now) => {
  if (!was?.code || !was.line || was.code !== now?.code || was.line !== now.line) return false;
  return ['locator', 'path'].every(k => !was[k] || !now[k] || was[k] === now[k]);
};

// The tester's verdict on an e2e case replaces what the run decided, which is kept under `e2e` so
// removing the verdict restores it. `verdict.basis` is the run outcome it was given on.
const RUN_FIELDS = ['status', 'classification', 'uncertain', 'breaksAcceptance', 'sheetState', 'expected', 'actual', 'failedStep', 'notes', 'judgedAt'];
export const applyVerdict = (c, planned, verdict) => {
  const run = c.e2e ?? Object.fromEntries(RUN_FIELDS.filter(k => k in c).map(k => [k, c[k]]));
  for (const k of RUN_FIELDS) delete c[k];
  const m = TESTER_RESULTS[verdict.result];
  Object.assign(c, { status: m.status, classification: m.classification, uncertain: m.uncertain ?? false, sheetState: verdict.result });
  if (m.breaksAcceptance !== undefined) c.breaksAcceptance = m.breaksAcceptance;
  if (verdict.result !== 'Passed') Object.assign(c, { expected: (planned?.expected ?? []).join('; '), actual: verdict.note, failedStep: run.failedStep ?? null });
  c.notes = verdict.note;
  c.e2e = run;
  c.verdict = verdict;
  return c;
};
export const clearVerdict = (c) => {
  for (const k of RUN_FIELDS) delete c[k];
  Object.assign(c, c.e2e ?? {});
  delete c.e2e; delete c.verdict;
  return c;
};
// The run outcome a verdict is given on (or checked against): its status and, for a failure, which one.
export const runBasis = (c) => {
  const run = c.e2e ?? c;
  return { status: run.status, failure: ['failed', 'flaky'].includes(run.status) ? failureKey(c, run.failedStep) : null };
};
const sameBasis = (was, now) => was.status === now.status && (!['failed', 'flaky'].includes(now.status) || sameFailure(was.failure, now.failure));

// After a new run: each verdict of the earlier results.json comes back on its case while the run's
// outcome is the one it was given on. Otherwise the run's own outcome stands. Returns both lists.
export const keepVerdicts = (before, results, plan) => {
  const kept = [], dropped = [];
  for (const prev of before?.cases ?? []) {
    if (!prev.verdict) continue;
    const c = results.cases.find(x => x.id === prev.id);
    if (!c || c.verdict) continue;
    if (sameBasis(prev.verdict.basis, runBasis(c))) { applyVerdict(c, plan.cases.find(p => p.id === c.id), prev.verdict); kept.push(c.id); }
    else dropped.push(c.id);
  }
  if (kept.length) finishResults(results, plan);
  return { kept, dropped };
};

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
// empty (context.md). What report added to the row (reportedAs, recordedInSheet, ...) is history of
// what was posted, so it stays whatever the row's result becomes.
export const finishResults = (results, plan) => {
  const before = results.row;
  const withState = results.cases.filter(c => c.sheetState && !['not-automated', 'skipped'].includes(c.status));
  const rank = (st) => { const i = WORST.indexOf(st); return i < 0 ? 1.5 : i; };
  const worst = [...withState].sort((a, b) => rank(a.sheetState) - rank(b.sheetState))[0];
  const rowCase = plan.cases.find(c => c.sheetRow);
  const pending = plan.cases.filter(c => c.automation !== 'e2e' && !results.cases.find(r => r.id === c.id)?.manual).map(c => c.id);
  results.row = worst && rowCase
    ? { ...(before?.sheetRow === rowCase.sheetRow ? before : {}),
      sheetTab: rowCase.sheetTab, sheetRow: rowCase.sheetRow, sheetState: worst.sheetState, basis: withState.filter(c => c.sheetState === worst.sheetState).map(c => c.id), pending }
    : null;
  const count = (st) => results.cases.filter(c => c.status === st).length;
  results.summary = { passed: count('passed'), failed: count('failed'), flaky: count('flaky'), skipped: count('skipped'), blocked: count('blocked'), notAutomated: count('not-automated') };
  return results;
};
