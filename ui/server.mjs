// Local UI for the testing pipeline: an inbox of collected stories, each story's test plan
// and results, and buttons that run the pipeline's skills through Claude Code (headless).
// Binds to 127.0.0.1 only: test-cases/ holds account data and is never served elsewhere.
import { createServer } from 'node:http';
import { readFileSync, existsSync, readdirSync, statSync, mkdirSync, writeFileSync, appendFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CASES = join(ROOT, 'test-cases');
const PUBLIC = join(ROOT, 'ui', 'public');
const JOBS_DIR = join(CASES, '.ui-jobs');
const PORT = Number(process.env.UI_PORT ?? 4321);
const KEY = /^[A-Z][A-Z0-9]+-\d+$/;

const readJson = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };
const readText = (path) => { try { return readFileSync(path, 'utf8'); } catch { return null; } };
const mtime = (path) => { try { return statSync(path).mtime.toISOString(); } catch { return null; } };

// --- Reading the pipeline's files ------------------------------------------------------

// The header lines of source.md: summary, status, sheet row and the acceptance criteria.
const parseSource = (text) => {
  if (!text) return null;
  const line = (label) => text.match(new RegExp(`^- ${label}: (.*)$`, 'm'))?.[1] ?? null;
  const sheet = line('Sheet');
  return {
    summary: text.match(/^# [^:]+: (.*)$/m)?.[1] ?? '',
    status: line('Type')?.match(/Status: ([^(]+)/)?.[1].trim() ?? null,
    type: line('Type')?.match(/^(\w+)/)?.[1] ?? null,
    session: line('Session'),
    collectedAt: line('Collected'),
    sheetRows: sheet?.match(/rows? ([\d, ]+)/)?.[1].split(',').map(s => Number(s.trim())).filter(Boolean) ?? [],
    ...sheetRow(text),
    acceptanceCriteria: [...text.matchAll(/^- (AC\d+): (.*)$/gm)].map(m => ({ id: m[1], text: m[2] })),
  };
};

// The first sheet row in source.md, as header -> value: the tier and the Jira lane at collect.
const sheetRow = (text) => {
  const lines = text.split('\n');
  const at = lines.findIndex(l => /^\| Tab \| Row \|/.test(l));
  if (at < 0 || !lines[at + 2]?.startsWith('|')) return { tier: null, lane: null };
  const cells = (l) => l.split('|').slice(1, -1).map(c => c.trim());
  const head = cells(lines[at]); const row = cells(lines[at + 2]);
  const get = (name) => row[head.indexOf(name)] || null;
  return { tier: get('Test tier'), lane: get('Jira lane') };
};

const stageOf = (f) => {
  if (f.report?.posted) return 'reported';
  if (f.report?.draft) return 'drafted';
  if (f.results) return 'tested';
  if (f.cases) return 'prepared';
  if (f.source) return 'collected';
  return 'none';
};

// What the tester does next for a story, as a label and the action the UI offers.
const nextStep = (s) => {
  const e2e = s.cases?.cases?.filter(c => c.automation === 'e2e').length ?? 0;
  switch (s.stage) {
    case 'collected': return { label: 'Prepare the test plan', action: 'prepare' };
    case 'prepared': return e2e ? { label: 'Run the tests', action: 'test' } : { label: 'No e2e cases: nothing to run', action: null };
    case 'tested': return s.results?.row ? { label: 'Draft the report', action: 'report-draft' } : { label: 'Nothing automated: row left unchanged', action: null };
    case 'drafted': return { label: 'Review and approve the report', action: 'report-post' };
    case 'reported': return { label: 'Done. Move the ticket in Jira by hand', action: null };
    default: return { label: '', action: null };
  }
};

const readStory = (key, full = false) => {
  const dir = join(CASES, key);
  const sourceText = readText(join(dir, 'source.md'));
  const reportText = readText(join(dir, 'report.md'));
  const s = {
    key,
    source: parseSource(sourceText),
    cases: readJson(join(dir, 'cases.json')),
    results: readJson(join(dir, 'results.json')),
    // A report.md counts as a draft only when it holds what would be posted (a Jira or Sheet section).
    report: reportText ? { posted: /^## Posted/m.test(reportText), draft: /^## (Jira|Sheet)\b/m.test(reportText), text: full ? reportText : undefined, at: mtime(join(dir, 'report.md')) } : null,
  };
  const testFile = `tests/${key.toLowerCase()}.e2e.ts`;
  s.testFile = existsSync(join(ROOT, testFile)) ? testFile : null;
  s.stage = stageOf(s);
  s.next = nextStep(s);
  if (full) s.sourceText = sourceText;
  return s;
};

const listStories = () => {
  if (!existsSync(CASES)) return [];
  return readdirSync(CASES).filter(d => KEY.test(d)).map(key => {
    const s = readStory(key);
    const cases = s.cases?.cases ?? [];
    return {
      key, stage: s.stage, next: s.next,
      summary: s.source?.summary ?? s.cases?.story?.summary ?? '',
      status: s.source?.status ?? null, tier: s.source?.tier ?? null, lane: s.source?.lane ?? s.source?.status ?? null, sheetRows: s.source?.sheetRows ?? [],
      topic: s.cases?.session?.topic ?? s.source?.session?.match(/topic (.*)$/)?.[1] ?? null,
      collectedAt: s.source?.collectedAt ?? null,
      counts: { cases: cases.length, e2e: cases.filter(c => c.automation === 'e2e').length, open: s.cases?.openQuestions?.length ?? 0 },
      summaryCounts: s.results?.summary ?? null,
      rowState: s.results?.row?.sheetState ?? null,
      reported: Boolean(s.report?.posted),
    };
  });
};

// Only the expiry of the saved QA access, never its values.
const qaAccess = () => {
  const state = readJson(join(ROOT, '.qa-access', 'state.json'));
  if (!state) return { saved: false };
  const cf = state.cookies?.filter(c => c.name?.startsWith('CF_')).map(c => c.expires).filter(Boolean) ?? [];
  const expires = cf.length ? new Date(Math.min(...cf) * 1000).toISOString() : null;
  return { saved: true, expires, valid: expires ? new Date(expires) > new Date() : false };
};

const overview = () => {
  const config = readJson(join(CASES, 'config.json'));
  return {
    tester: config?.tester ?? null,
    sheet: config?.sheet?.url ?? null,
    jiraSite: config?.jira?.site ?? null,
    session: config?.session ? { topic: config.session.topic, stories: config.session.stories, startedAt: config.session.startedAt } : null,
    qaAccess: qaAccess(),
    stories: listStories(),
    jobs: [...jobs.values()].map(publicJob),
  };
};

// --- Running the skills through Claude Code --------------------------------------------

const READ_TOOLS = ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Bash', 'Skill', 'ToolSearch', 'mcp__atlassian-capi-soft', 'mcp__claude_ai_Google_Sheets__get_values', 'mcp__claude_ai_Google_Sheets__get_spreadsheet'];
// Everything that writes to Jira or the sheet. Draft and test runs can't call these at all.
const WRITE_TOOLS = ['mcp__atlassian-capi-soft__createJiraIssue', 'mcp__atlassian-capi-soft__addOrEditJiraIssueComment', 'mcp__atlassian-capi-soft__executeWrite', 'mcp__atlassian-capi-soft__executeDestructive', 'mcp__atlassian-capi-soft__editJiraIssue', 'mcp__atlassian-capi-soft__transitionJiraIssue', 'mcp__claude_ai_Google_Sheets__update_values', 'mcp__claude_ai_Google_Sheets__append_values', 'mcp__claude_ai_Google_Sheets__update_spreadsheet', 'mcp__claude_ai_Google_Sheets__batch_clear_values'];
const POST_TOOLS = ['mcp__atlassian-capi-soft__createJiraIssue', 'mcp__atlassian-capi-soft__addOrEditJiraIssueComment', 'mcp__atlassian-capi-soft__executeWrite', 'mcp__claude_ai_Google_Sheets__update_values'];
const NEVER = ['mcp__atlassian-capi-soft__executeDestructive', 'mcp__atlassian-capi-soft__editJiraIssue', 'mcp__atlassian-capi-soft__transitionJiraIssue', 'mcp__claude_ai_Google_Sheets__batch_clear_values'];

const HEADLESS = 'You run headless, started from the testing UI by the tester. Nobody can answer you during this run. When you need a decision from the tester, stop and end with the question, worded so it can be answered later.';

const ACTIONS = {
  test: (key) => ({
    title: `Run tests for ${key}`,
    prompt: `/test ${key}`,
    system: `${HEADLESS} Never post to Jira and never write to the sheet in this run.`,
    allowed: READ_TOOLS, disallowed: WRITE_TOOLS,
  }),
  'report-draft': (key) => ({
    title: `Draft the report for ${key}`,
    prompt: `/report ${key}`,
    system: `${HEADLESS} Draft only: do steps 0 to 4b, write test-cases/${key}/report.md, and stop before section 5. The write tools are disabled in this run; the tester reviews the draft in the UI. End with a short summary of the drafts, the routing, and every sheet cell marked "needs permission".`,
    allowed: READ_TOOLS, disallowed: WRITE_TOOLS,
  }),
  'report-post': (key, body) => {
    const cells = (body?.permittedCells ?? []).filter(c => /^[A-Z]+\d+$/.test(c));
    return {
      title: `Post the report for ${key}`,
      prompt: `/report ${key}`,
      system: `${HEADLESS} The tester reviewed the draft in test-cases/${key}/report.md in the testing UI and confirmed it at ${new Date().toISOString()}: post exactly that draft (section 5) and record it (section 6). Do not redraft. Permission to overwrite existing values is given for these cells only: ${cells.length ? cells.join(', ') : 'none'}. Any other cell that already holds a value keeps it. If something changed since the draft (a target cell, a Jira status, the rules), stop without posting and explain.`,
      allowed: [...READ_TOOLS, ...POST_TOOLS], disallowed: NEVER,
    };
  },
};

const PREPARE_TOOLS = ['Read', 'Glob', 'Grep', 'Edit', 'Write', 'Skill', 'ToolSearch'];
const NO_CONNECTORS = ['mcp__atlassian-capi-soft', 'mcp__claude_ai_Google_Sheets', ...WRITE_TOOLS];
ACTIONS.prepare = (keys) => ({
  title: keys.length === 1 ? `Prepare ${keys[0]}` : `Prepare ${keys.length} stories`,
  prompt: `/prepare ${keys.join(' ')}`,
  system: `${HEADLESS} Prepare without the review step: write cases.json for each story right away, one story at a time. Anything you would normally ask the tester to confirm (priority mapping, ambiguous criteria, missing test data, choices between readings) goes into that story's openQuestions, worded so /refine can settle it later; do not guess past it. Use only the files in test-cases/: no Jira, no sheet.`,
  allowed: PREPARE_TOOLS, disallowed: NO_CONNECTORS,
});

const jobs = new Map();
const QA_JOB = 'QA-ACCESS';
const publicJob = (j) => ({ id: j.id, key: j.key, keys: j.keys, action: j.action, title: j.title, state: j.state, startedAt: j.startedAt, endedAt: j.endedAt, result: j.result });
const busy = (key) => [...jobs.values()].some(j => j.state === 'running' && j.keys.includes(key));

const startJob = (keys, action, body) => {
  const spec = action === 'prepare' ? ACTIONS.prepare(keys) : ACTIONS[action]?.(keys[0], body);
  if (!spec) throw new Error(`Unknown action ${action}`);
  const taken = keys.filter(busy);
  if (taken.length) throw new Error(`Already running for ${taken.join(', ')}`);
  mkdirSync(JOBS_DIR, { recursive: true });
  const key = keys.length === 1 ? keys[0] : 'BATCH';
  const id = `${Date.now()}-${key}-${action}`;
  const job = { id, key, keys, action, title: spec.title, state: 'running', startedAt: new Date().toISOString(), endedAt: null, result: null, events: [], listeners: new Set(), log: join(JOBS_DIR, `${id}.jsonl`) };
  jobs.set(id, job);
  const args = ['-p', spec.prompt, '--output-format', 'stream-json', '--verbose', '--permission-mode', 'acceptEdits',
    '--append-system-prompt', spec.system, '--allowedTools', ...spec.allowed, '--disallowedTools', ...spec.disallowed];
  return runProcess(job, 'claude', args, true);
};

// Renewing QA access opens a Chromium window where the tester signs in by hand; it reads no input.
const startQaAccess = () => {
  if ([...jobs.values()].some(j => j.key === QA_JOB && j.state === 'running')) throw new Error('QA access is already being renewed');
  mkdirSync(JOBS_DIR, { recursive: true });
  const id = `${Date.now()}-qa-access`;
  const job = { id, key: QA_JOB, keys: [], action: 'qa-access', title: 'Renew QA access', state: 'running', startedAt: new Date().toISOString(), endedAt: null, result: null, events: [], listeners: new Set(), log: join(JOBS_DIR, `${id}.jsonl`) };
  jobs.set(id, job);
  return runProcess(job, process.execPath, [join(ROOT, 'scripts', 'qa-access.mjs')], false);
};

const runProcess = (job, command, args, streamJson) => {
  const child = spawn(command, args, { cwd: ROOT, env: { ...process.env }, stdio: ['ignore', 'pipe', 'pipe'] });
  job.child = child;
  const emit = (event) => {
    job.events.push(event);
    appendFileSync(job.log, JSON.stringify(event) + '\n');
    for (const res of job.listeners) res.write(`data: ${JSON.stringify(event)}\n\n`);
  };
  let buffer = '';
  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim(); buffer = buffer.slice(nl + 1);
      if (!line) continue;
      if (!streamJson) { emit({ type: 'text', text: line }); job.result = line; continue; }
      try { for (const e of toEvents(JSON.parse(line))) { if (e.type === 'result') job.result = e.text; emit(e); } } catch { emit({ type: 'log', text: line }); }
    }
  });
  child.stderr.on('data', (chunk) => emit({ type: 'stderr', text: String(chunk) }));
  child.on('close', (code) => {
    job.state = code === 0 ? 'done' : 'failed';
    job.endedAt = new Date().toISOString();
    emit({ type: 'end', state: job.state, code });
    for (const res of job.listeners) res.end();
    job.listeners.clear();
  });
  return publicJob(job);
};

// Claude Code's stream-json messages, reduced to what the UI shows.
const toEvents = (m) => {
  if (m.type === 'assistant') return (m.message?.content ?? []).flatMap(c =>
    c.type === 'text' ? [{ type: 'text', text: c.text }]
    : c.type === 'tool_use' ? [{ type: 'tool', name: c.name, detail: describeTool(c) }] : []);
  if (m.type === 'result') return [{ type: 'result', text: m.result ?? '', isError: m.is_error ?? false, cost: m.total_cost_usd ?? null }];
  if (m.type === 'system' && m.subtype === 'init') return [{ type: 'info', text: `Session started (${m.model ?? 'model'})` }];
  return [];
};
const describeTool = (c) => {
  const i = c.input ?? {};
  if (c.name === 'Bash') return i.description ?? String(i.command ?? '').slice(0, 120);
  if (['Read', 'Write', 'Edit'].includes(c.name)) return String(i.file_path ?? '').replace(ROOT + '/', '');
  if (c.name === 'Skill') return i.skill;
  return Object.keys(i).slice(0, 3).join(', ');
};

// --- HTTP ----------------------------------------------------------------------------

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };
const send = (res, status, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
};
const readBody = (req) => new Promise((resolve) => { let b = ''; req.on('data', c => { b += c; }); req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch { resolve({}); } }); });

const server = createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  try {
    // Only same-origin browser calls may start jobs.
    if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://127.0.0.1:${PORT}` && req.headers.origin !== `http://localhost:${PORT}`) return send(res, 403, { error: 'origin' });
    if (p === '/api/overview') return send(res, 200, overview());
    let m;
    if ((m = p.match(/^\/api\/stories\/([A-Z0-9-]+)$/)) && KEY.test(m[1])) {
      if (!existsSync(join(CASES, m[1]))) return send(res, 404, { error: 'not found' });
      return send(res, 200, { ...readStory(m[1], true), jobs: [...jobs.values()].filter(j => j.keys.includes(m[1])).map(publicJob) });
    }
    if ((m = p.match(/^\/api\/stories\/([A-Z0-9-]+)\/(prepare|test|report-draft|report-post)$/)) && req.method === 'POST' && KEY.test(m[1])) {
      if (m[2] === 'prepare' && !existsSync(join(CASES, m[1], 'source.md'))) return send(res, 400, { error: `${m[1]} isn't collected` });
      return send(res, 202, startJob([m[1]], m[2], await readBody(req)));
    }
    if (p === '/api/prepare' && req.method === 'POST') {
      const keys = [...new Set((await readBody(req)).keys ?? [])].filter(k => KEY.test(k) && existsSync(join(CASES, k, 'source.md')));
      if (!keys.length) return send(res, 400, { error: 'No collected stories selected' });
      return send(res, 202, startJob(keys, 'prepare'));
    }
    if (p === '/api/qa-access' && req.method === 'POST') return send(res, 202, startQaAccess());
    if ((m = p.match(/^\/api\/jobs\/([\w-]+)\/events$/))) {
      const job = jobs.get(m[1]);
      if (!job) return send(res, 404, { error: 'not found' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive' });
      for (const e of job.events) res.write(`data: ${JSON.stringify(e)}\n\n`);
      if (job.state !== 'running') return res.end();
      job.listeners.add(res);
      req.on('close', () => job.listeners.delete(res));
      return;
    }
    if ((m = p.match(/^\/api\/jobs\/([\w-]+)\/stop$/)) && req.method === 'POST') {
      const job = jobs.get(m[1]);
      if (job?.state === 'running') job.child.kill('SIGTERM');
      return send(res, 200, { ok: true });
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not found' });
    const file = join(PUBLIC, p === '/' ? 'index.html' : p.replace(/\.\.+/g, ''));
    if (file.startsWith(PUBLIC) && existsSync(file) && statSync(file).isFile()) return send(res, 200, readFileSync(file), TYPES[extname(file)] ?? 'application/octet-stream');
    return send(res, 200, readFileSync(join(PUBLIC, 'index.html')), TYPES['.html']);
  } catch (err) {
    return send(res, 400, { error: String(err.message ?? err) });
  }
});

server.listen(PORT, '127.0.0.1', () => console.log(`Testing UI on http://127.0.0.1:${PORT}`));
