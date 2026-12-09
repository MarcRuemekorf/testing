// Runs a story's existing e2e tests again without Claude and records the outcome in
// test-cases/<KEY>/results.json, the way /test does.
//
//   npm run rerun MAK-213
//
// Only what needs no judgement is decided here: a pass, a flaky test (environment, as
// qa-environment.md says), and a failure identical to one judged before (same error, line,
// locator and page), which keeps that earlier judgement. Any other failure is new: nothing is
// written, and the failures go to test-cases/<KEY>/.rerun.json for Claude to judge (/test).
// A failing QA sign-in (tests/qa.setup.e2e.ts) is the environment: nothing is written.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { finishResults, planDigest, rerunCheck, failureKey, sameFailure, keepVerdicts } from './results.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const key = process.argv[2]?.toUpperCase();
if (!/^[A-Z][A-Z0-9]+-\d+$/.test(key ?? '')) { console.log('Usage: npm run rerun <STORY-KEY>'); process.exit(1); }

const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };
const stop = (message) => { console.log(message); process.exit(1); };

const dir = join(ROOT, 'test-cases', key);
const plan = readJson(join(dir, 'cases.json'));
const before = readJson(join(dir, 'results.json'));
const testFile = `tests/${key.toLowerCase()}.e2e.ts`;
const testText = existsSync(join(ROOT, testFile)) ? readFileSync(join(ROOT, testFile), 'utf8') : null;
const check = rerunCheck(plan, before, testText);
if (!check.ok) stop(`${check.reason}: run /test ${key} instead.`);

// .env.e2e holds APP_URL and the accounts (qa-environment.md): load it like `set -a; . ./.env.e2e`.
const env = { ...process.env };
for (const line of (existsSync(join(ROOT, '.env.e2e')) ? readFileSync(join(ROOT, '.env.e2e'), 'utf8') : '').split('\n')) {
  const m = line.match(/^\s*(?:export\s+)?([A-Za-z_]\w*)=(.*)$/);
  if (m) env[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
}

const args = ['e2e', 'run', 'tests/qa.setup.e2e.ts', testFile, '--workers', '1'];
const command = `npx ${args.join(' ')}`;
const startedAt = new Date();
console.log(`Running ${command}`);
await new Promise((resolve) => {
  const child = spawn('npx', args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (chunk) => process.stdout.write(chunk));
  child.stderr.on('data', (chunk) => process.stderr.write(chunk));
  child.on('close', resolve);
});

const run = readJson(join(ROOT, '.e2e', 'report.json'))?.run;
if (!run || new Date(run.startedAt) < new Date(startedAt.getTime() - 5000)) stop('The run left no report: see the output above.');
const setup = run.results.filter(r => r.file === 'tests/qa.setup.e2e.ts' && !['passed', 'skipped'].includes(r.status));
if (setup.length) stop(`QA sign-in failed (${setup.map(r => r.titlePath.at(-1)).join(', ')}): renew QA access in Settings, then run again. Nothing recorded.`);
const interrupted = run.results.filter(r => r.file === testFile && r.status === 'interrupted');
if (interrupted.length || run.errors?.length) stop('The run was interrupted or had errors: see the output above. Nothing recorded.');

const byCase = new Map(run.results.filter(r => r.file === testFile).map(r => [r.titlePath.at(-1).match(/^([A-Z][A-Z0-9]+-\d+-TC\d+): /)?.[1], r]));
const lastFailed = (r) => [...r.attempts].reverse().find(a => a.status === 'failed');

// What identifies a failure: the error, the step's line, its locator and the page it ended on.
const failureOf = (attempt) => {
  const step = attempt.steps?.find(s => s.status === 'failed');
  let path = null;
  try { path = attempt.failure?.url ? new URL(attempt.failure.url).pathname : null; } catch { }
  return { code: attempt.error?.code ?? null, line: step?.source?.line ?? null, locator: attempt.error?.details?.locator ?? null, path };
};
const evidence = (attempt) => {
  const paths = (attempt?.artifacts ?? []).map(a => a.path);
  const folder = paths[0]?.split('/')[0];
  const trace = folder && existsSync(join(ROOT, '.e2e', 'results', folder, 'trace.md')) ? `.e2e/results/${folder}/trace.md` : null;
  return { tracePath: trace, screenshots: (attempt?.artifacts ?? []).filter(a => a.kind === 'screenshot').map(a => `.e2e/results/${a.path}`) };
};

const fresh = [];
const cases = plan.cases.map((c) => {
  const found = before?.cases?.find(p => p.id === c.id);
  // Compared with what the run decided before; the tester's verdict comes back afterwards (keepVerdicts).
  const prev = found?.e2e ? { ...found, ...found.e2e } : found;
  const kept = { ...(prev?.reportedAs ? { reportedAs: prev.reportedAs } : {}), ...(prev?.recordedInSheet ? { recordedInSheet: prev.recordedInSheet } : {}) };
  const base = { id: c.id, title: c.title, acRefs: c.acRefs, sheetTab: c.sheetTab, sheetRow: c.sheetRow };
  // Manual cases keep the tester's own result, as /test does.
  if (c.automation !== 'e2e') return prev?.manual ? prev : { ...base, status: 'not-automated', classification: null, uncertain: false, sheetState: null, testLocation: null, notes: c.manualReason ?? '', ...kept };
  const r = byCase.get(c.id);
  const testLocation = r ? `${testFile}:${r.source.line}` : null;
  if (!r || r.status === 'skipped') return { ...base, status: 'skipped', classification: null, uncertain: false, sheetState: null, testLocation, ...kept };
  // A note on a case that passed before (such as what it couldn't check) still holds for the same test.
  if (r.status === 'passed') return { ...base, status: 'passed', classification: null, uncertain: false, sheetState: 'Passed', testLocation, notes: prev?.status === 'passed' ? prev.notes ?? '' : '', ...kept };
  const attempt = lastFailed(r);
  const failure = failureOf(attempt);
  const common = { testLocation, errorCode: failure.code, failure, ...evidence(attempt) };
  if (r.status === 'flaky') return { ...base, status: 'flaky', classification: 'environment', uncertain: false, sheetState: 'In progress', ...common,
    failedStep: attempt?.steps?.find(s => s.status === 'failed')?.label ?? null, notes: `Failed, then passed on retry: ${attempt?.error?.message ?? ''}`.trim(), ...kept };
  if (prev?.status === 'failed' && prev.classification && sameFailure(failureKey(prev), failure)) {
    const { classification, uncertain, breaksAcceptance, sheetState, failedStep, expected, actual, notes } = prev;
    return { ...base, status: 'failed', classification, uncertain, ...(breaksAcceptance !== undefined ? { breaksAcceptance } : {}), sheetState,
      ...common, failedStep, expected, actual, notes, judgedAt: prev.judgedAt ?? before.runAt, ...kept };
  }
  fresh.push({ id: c.id, title: c.title, before: prev?.status ?? null, errorCode: failure.code, message: attempt?.error?.message ?? null, line: failure.line, page: failure.path, ...evidence(attempt) });
  return null;
});

const pendingFile = join(dir, '.rerun.json');
if (fresh.length) {
  writeFileSync(pendingFile, JSON.stringify({ runAt: run.startedAt, command, newFailures: fresh }, null, 2) + '\n');
  for (const f of fresh) console.log(`New failure ${f.id} (${f.before ?? 'not run'} before): ${f.errorCode ?? 'error'} at line ${f.line ?? '?'}`);
  console.log(`${fresh.length} new failure${fresh.length > 1 ? 's' : ''} need${fresh.length > 1 ? '' : 's'} judging: ${fresh.map(f => f.id).join(', ')}. Nothing recorded yet; use Run with Claude.`);
  process.exit(0);
}

const attempt0 = run.results.flatMap(r => r.attempts ?? []).find(a => a.environment?.browser);
const results = {
  story: { key, url: plan.story.url, statusCategory: plan.story.statusCategory },
  session: plan.session,
  runAt: run.startedAt,
  command,
  environment: { appUrl: run.targets?.[0]?.baseOrigin ?? env.APP_URL ?? null, e2eVersion: run.runner?.version ?? null, browser: attempt0 ? `${attempt0.environment.browser} (headless)` : null },
  planDigest: planDigest(plan),
  summary: null,
  row: before?.row ?? null,
  rerunBy: 'scripts/rerun.mjs',
  cases,
};
finishResults(results, plan);
const verdicts = keepVerdicts(before, results, plan);
writeFileSync(join(dir, 'results.json'), JSON.stringify(results, null, 2) + '\n');
rmSync(pendingFile, { force: true });
const s = results.summary;
const judged = cases.filter(c => (c.e2e ?? c).judgedAt).map(c => c.id);
if (verdicts.kept.length) console.log(`Your verdict still holds: ${verdicts.kept.join(', ')}`);
if (verdicts.dropped.length) console.log(`Your verdict no longer applies, the outcome changed: ${verdicts.dropped.join(', ')}`);
console.log(`Recorded: ${s.passed} passed, ${s.failed} failed${judged.length ? ` (same as before: ${judged.join(', ')})` : ''}, ${s.flaky} flaky${s.notAutomated ? `, ${s.notAutomated} manual` : ''}. Ticket so far: ${results.row?.sheetState ?? 'no result'}.`);
