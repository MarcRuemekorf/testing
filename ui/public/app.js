// The TestPilot UI, laid out as the "QA workspace redesign" canvas: the inbox (left, collapsible to a
// rail), the work on one ticket (middle) and its context (right). A ticket has four screens:
// #/KEY the overview with its next step, #/KEY/run the automated run, #/KEY/manual/CASE the manual
// case runner and #/KEY/report the report review. Actions run the pipeline's skills through the local server.
const $ = (id) => document.getElementById(id);
const inboxEl = $('inbox'), detailEl = $('detail'), sideEl = $('side');

let overview = null;
let story = null;
// The screen of the selected ticket ('overview', 'run', 'manual', 'report') and, for manual, its case.
let view = 'overview';
let viewCase = null;
let sideTab = null;
let stream = null;
const filter = { q: '' };

const ICONS = {
  external: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  back: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  play: '<path d="M6 4.5v15l13-7.5z"/>',
  prepare: '<path d="M9 6h11"/><path d="M9 12h11"/><path d="M9 18h11"/><path d="m3 6 1.5 1.5L7 5"/><path d="m3 12 1.5 1.5L7 11"/><path d="m3 18 1.5 1.5L7 17"/>',
  draft: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6"/><path d="M9 17h4"/>',
  review: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  send: '<path d="m22 2-7 20-4-9-9-4z"/><path d="M22 2 11 13"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.5"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  tool: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  cross: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9 7a3 3 0 0 1 6 0"/><path d="M3 13h4"/><path d="M17 13h4"/><path d="m4 8 3 2"/><path d="m20 8-3 2"/><path d="m4 19 3-2"/><path d="m20 19-3-2"/><path d="M12 11v9"/>',
  comment: '<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M3 15h18"/><path d="M9 4v16"/>',
  import: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  filter: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>',
  wait: '<path d="M12 7v6"/><path d="M12 17h.01"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
};
const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const api = async (path, opts) => {
  const res = await fetch(path, opts);
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? res.statusText);
  return body;
};
const fmt = (iso) => iso ? new Date(iso).toLocaleString('nl-NL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
const short = (id) => id.split('-').pop();
// A time as the top bars show it: the clock today, else the day.
const fmtShort = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString('nl-NL', { day: '2-digit', month: '2-digit' });
};
const initial = (name) => (String(name ?? '').trim()[0] ?? '?').toUpperCase();
// Per-viewer conveniences (inbox scope, collapsed rail), kept in this browser only.
const loadPref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const savePref = (k, v) => { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } };

const STAGES = {
  collected: { label: 'Collected', cls: '' },
  prepared: { label: 'Prepared', cls: 'info' },
  tested: { label: 'Tested', cls: 'warn' },
  drafted: { label: 'Report drafted', cls: 'accent' },
  reported: { label: 'Reported', cls: 'ok' },
  skipped: { label: 'Report skipped', cls: 'ok' },
};
const STATE_CLS = { Passed: 'ok', 'Passed with remarks': 'ok', Failed: 'bad', Blocked: 'warn', 'Not testable': 'warn' };
const RANK = { failed: 0, blocked: 1, flaky: 2, passed: 3, 'not-automated': 4, skipped: 5 };
const CASE_CLS = { passed: 'ok', failed: 'bad', blocked: 'warn', flaky: 'warn' };
// The tester moves the ticket in Jira by hand once the result is recorded (context.md).
// Jira lanes that close a ticket: nothing is left to test or report on it.
const CLOSED_LANES = new Set(['Done', 'Closed', 'Resolved', 'Released']);
// Reported (or skipped) and closed in Jira: finished, even with cases still without a result.
const closedInJira = (s) => (s.reported || s.stage === 'skipped' || s.report?.posted) && CLOSED_LANES.has(jiraStatus(s.key)) && !s.retest;
const MOVE_TO = { Passed: 'Next version', 'Passed with remarks': 'Next version', Failed: 'More Work Required', Blocked: 'More Work Required' };
const stagePill = (s) => `<span class="stage stage-${esc(s)}"><i aria-hidden="true"></i>${esc(STAGES[s]?.label ?? s)}</span>`;
const statePill = (s, partial = false) => s ? `<span class="pill ${STATE_CLS[s] ?? ''}${partial ? ' partial' : ''}" ${partial ? 'title="Result of the cases tested so far. The sheet waits until every case has a result."' : ''}>${esc(s)}${partial ? ' so far' : ''}</span>` : '';
const isRunning = (key) => overview?.jobs.some(j => j.state === 'running' && (j.keys ?? [j.key]).includes(key));
const jiraUrl = (key) => overview?.jiraSite ? `${overview.jiraSite}/browse/${key}` : null;

// --- Notification bar, running jobs and settings ---------------------------------------

const QA_JOB = 'QA-ACCESS';
const qaState = () => {
  const renewing = overview.jobs.some(j => j.key === QA_JOB && j.state === 'running');
  const last = overview.jobs.filter(j => j.key === QA_JOB).at(-1);
  return renewing ? 'renewing' : overview.qaAccess.valid ? 'ok' : last?.state === 'failed' ? 'failed' : 'expired';
};
const renderNotice = () => { if (settings.open) renderSettings(); };
const renewAccess = async () => {
  try { await api('/api/qa-access', { method: 'POST' }); await refresh(); } catch (e) { alert(e.message); }
};

// The inbox footer: QA access when it blocks automated runs (Renew right there), then the tester.
const accessBanner = (st) => st === 'renewing'
  ? `<button class="access busy" id="access-btn" title="Sign in to Cloudflare (and the admin) in the Chromium window that opened">${icon('refresh')}<span><strong>Renewing QA access</strong> · sign in in the window that opened</span></button>`
  : `<button class="access" id="access-btn">${icon('lock')}<span><strong>QA access ${overview.qaAccess.saved ? 'expired' : 'not saved'}</strong> · blocks automated runs${st === 'failed' ? '. The last renewal didn\'t finish' : ''}</span><span class="go">Renew</span></button>`;
const renderFooter = () => {
  const foot = $('inbox-foot');
  const st = qaState(), me = overview.tester ?? 'No tester';
  const running = overview.jobs.filter(j => j.state === 'running' && j.key !== QA_JOB).length;
  foot.innerHTML = collapsed
    ? `${st !== 'ok' ? `<button class="rail-lock" id="access-btn" aria-label="${st === 'renewing' ? 'Renewing QA access' : 'QA access expired, renew'}" title="${st === 'renewing' ? 'Renewing QA access' : 'QA access expired · Renew'}">${icon(st === 'renewing' ? 'refresh' : 'lock')}</button>` : ''}
      <button class="icon-btn" id="settings-open" aria-label="Settings" title="Settings">${icon('settings')}</button>
      <span class="avatar lg" title="${esc(me)}">${esc(initial(me))}</span>`
    : `${st !== 'ok' ? accessBanner(st) : ''}
      <div class="me">
        <div class="me-name"><span class="avatar lg" aria-hidden="true">${esc(initial(me))}</span>${esc(me)}${running ? `<span class="running">· ${running} running</span>` : ''}</div>
        <button class="icon-btn" id="settings-open" aria-label="Settings" title="Settings">${icon('settings')}</button>
      </div>`;
  $('settings-open').onclick = openSettings;
  const access = $('access-btn');
  if (access) access.onclick = () => st === 'renewing' ? openSettings() : renewAccess();
};

const settings = $('settings');
const settingRow = (ic, label, value, aside = '') => `
  <li class="setting">
    <span class="setting-icon">${icon(ic)}</span>
    <div class="setting-text"><span class="setting-label">${label}</span><span class="setting-value">${value}</span></div>
    ${aside}
  </li>`;
const renderSettings = () => {
  const { session, qaAccess: qa } = overview;
  const host = (url) => { try { return new URL(url).host; } catch { return url; } };
  $('settings-body').innerHTML = `
    <h3 class="settings-group">Testing</h3>
    <ul class="settings-list">
      ${settingRow('user', 'Tester', esc(overview.tester ?? 'Not set'))}
      ${settingRow('layers', 'Domain', session
        ? `${esc(session.topic)} <span class="muted">· ${session.stories.length} stories · started ${esc(fmt(session.startedAt))}</span>`
        : '<span class="muted">None yet</span>', '<button type="button" id="settings-session" class="small-btn quiet">Change domain</button>')}
    </ul>
    ${(() => {
      const done = withJiraOnly(overview.stories).filter(s => placeOf(s).group === 'finished').sort((a, b) => b.key.localeCompare(a.key, undefined, { numeric: true }));
      return done.length ? `<details class="settings-fold"><summary class="settings-group">Finished stories <span class="muted">${done.length}</span></summary>
      <ul class="settings-list">${done.map(s => settingRow('check', `<a href="#/${esc(s.key)}">${esc(s.key)}</a>`, `${esc(s.summary)} <span class="muted">· ${esc(placeOf(s).line)}</span>`)).join('')}</ul></details>` : '';
    })()}
    <h3 class="settings-group">Connections</h3>
    <ul class="settings-list">
      ${(() => {
        const st = qaState();
        const value = st === 'renewing' ? 'Renewing: sign in to Cloudflare (and the admin) in the Chromium window that opened'
          : qa.valid ? `Valid until ${esc(fmt(qa.expires))}`
          : `${qa.saved ? `Expired ${esc(fmt(qa.expires))}` : 'Not saved'}. Tests can't run until it is renewed.${st === 'failed' ? ' The last renewal didn\'t finish.' : ''}`;
        const aside = st === 'renewing' ? '<span class="pill warn">Renewing</span>' : qa.valid ? '<span class="pill ok">Valid</span>' : '<button type="button" id="settings-renew" class="small-btn">Renew</button>';
        return settingRow('shield', 'QA access', value, aside);
      })()}
      ${settingRow('ticket', 'Jira', overview.jiraSite ? `<a class="ext" href="${esc(overview.jiraSite)}" target="_blank" rel="noopener">${esc(host(overview.jiraSite))}${icon('external')}</a>` : '<span class="muted">Not set</span>')}
      ${settingRow('table', 'Google Sheet', overview.sheet ? `<a class="ext" href="${esc(overview.sheet)}" target="_blank" rel="noopener">Open the test plan${icon('external')}</a>` : '<span class="muted">Not set</span>')}
    </ul>
    <p class="settings-note">${icon('info')}<span>To switch tester, run <code>/setup</code> in Claude Code.</span></p>`;
  $('settings-session').onclick = () => { settings.close(); openSession('form'); };
  const renew = $('settings-renew');
  if (renew) renew.onclick = renewAccess;
};
const openSettings = () => { renderSettings(); settings.showModal(); };

// --- Confirmation modal, in place of the browser's confirm() --------------------------------

const confirmDlg = $('confirm');
const ask = ({ title, body = '', ok, okIcon = 'check', danger = false }) => new Promise((resolve) => {
  $('confirm-title').textContent = title;
  $('confirm-body').innerHTML = body;
  const okBtn = $('confirm-ok');
  okBtn.innerHTML = `${icon(okIcon)} ${esc(ok)}`;
  okBtn.classList.toggle('danger', danger);
  const done = (answer) => { confirmDlg.close(); resolve(answer); };
  okBtn.onclick = () => done(true);
  $('confirm-cancel').onclick = () => done(false);
  confirmDlg.oncancel = (e) => { e.preventDefault(); done(false); }; // Escape
  confirmDlg.showModal();
  $('confirm-cancel').focus(); // the safe choice has focus
});

// --- Session dialog: a new session (topic → scope → confirm) and the log of a sync ---------

const sessionDlg = $('session');
let sessionView = { mode: 'form' };
let sessionStream = null;
const JOB_TEXT = {
  sync: ['Syncing the domain', 'Collects the domain again and checks the sheet against Jira. Reads only: nothing is written to Jira or the sheet.'],
  'session-scope': ['Checking the scope', 'Reads the sheet and Jira to see which stories the domain covers. Nothing is collected yet.'],
  'session-start': ['Switching domain', 'Collects the stories you confirmed.'],
  'import-scope': ['Looking up the tickets', 'Reads Jira and the sheet to find the tickets and their rows. Nothing is collected yet.'],
  'import-start': ['Importing the tickets', 'Collects the tickets you confirmed into the domain.'],
};
const openSession = (mode) => {
  const job = sessionJob();
  sessionView = job ? { mode: 'job', id: job.id } : { mode: mode ?? 'form' };
  renderSession();
  if (!sessionDlg.open) sessionDlg.showModal();
};
$('session-close').onclick = () => sessionDlg.close();
sessionDlg.addEventListener('close', () => { sessionStream?.close(); sessionStream = null; });

const sessionOutcome = (job, state) => {
  const said = job?.result ? `<details class="outcome-text" open><summary>What the run said</summary><div class="md">${markdown(job.result)}</div></details>` : '';
  if (['import-start', 'session-start'].includes(job?.action)) {
    const fresh = (job.targets ?? []).filter(k => { const st = overview.stories.find(x => x.key === k); return st?.collectedAt && new Date(st.collectedAt) >= new Date(job.startedAt); });
    const missed = (job.targets ?? []).filter(k => !fresh.includes(k));
    if (!fresh.length) return `<div class="alert alert-bad outcome">${icon('cross')}<div><b>Nothing was ${job.action === 'import-start' ? 'imported' : 'collected'}.</b> The run ${state === 'done' ? 'stopped without collecting' : 'failed or was stopped'}; the inbox is unchanged.${said}</div></div>`;
    return `<div class="alert alert-ok outcome">${icon('check')}<div><b>${job.action === 'import-start' ? 'Imported' : 'Collected'} ${esc(fresh.join(', '))}.</b>${missed.length ? ` Not collected: ${esc(missed.join(', '))}.` : ''} Open ${fresh.length > 1 ? 'them' : 'it'} in the inbox to prepare the test plan.${said.replace(' open>', '>')}</div></div>`;
  }
  return said ? `<div class="outcome-plain">${said}</div>` : '';
};

const renderSession = () => {
  const body = $('session-body');
  const v = sessionView;
  if (v.mode === 'job') {
    const job = overview.jobs.find(j => j.id === v.id);
    const [title, what] = JOB_TEXT[job?.action] ?? ['Running', ''];
    $('session-title').textContent = title;
    body.innerHTML = `
      <p class="small muted">${esc(what)}</p>
      <div class="log session-log" id="session-log"></div>
      <div class="dialog-actions" id="session-actions">${job?.state === 'running' ? `<button type="button" id="session-stop">${icon('stop')} Stop</button>` : ''}</div>`;
    const log = $('session-log');
    sessionStream?.close();
    sessionStream = new EventSource(`/api/jobs/${v.id}/events`);
    sessionStream.onmessage = async (m) => {
      const e = JSON.parse(m.data);
      log.appendChild(logLine(e)); log.scrollTop = log.scrollHeight;
      if (e.type !== 'end') return;
      sessionStream.close();
      if (job?.state === 'running') await refresh();
      if (job.action.endsWith('-scope') && e.state === 'done' && overview.scope) { sessionView = { mode: 'scope' }; renderSession(); return; }
      // Say what the run achieved, not only that it ended: a collect run can stop without collecting.
      const ended = overview.jobs.find(j => j.id === v.id) ?? job;
      $('session-actions').insertAdjacentHTML('beforebegin', sessionOutcome(ended, e.state));
      $('session-actions').innerHTML = `<button type="button" class="primary" id="session-done">${icon('check')} Close</button>`;
      $('session-done').onclick = () => sessionDlg.close();
    };
    const stop = $('session-stop');
    if (stop) stop.onclick = () => api(`/api/jobs/${v.id}/stop`, { method: 'POST' });
    return;
  }
  if (v.mode === 'scope' && overview.scope) {
    const sc = overview.scope;
    const importing = sc.mode === 'import';
    $('session-title').textContent = importing ? `Import into ${sc.topic}` : `Change domain to ${sc.topic}`;
    const stories = sc.stories ?? [];
    const known = new Set(overview.stories.map(x => x.key));
    body.innerHTML = `
      <p class="small muted">Looked up ${esc(fmt(sc.checkedAt))}. ${importing ? `The tickets join ${esc(overview.session?.topic ?? 'the current domain')}. A ticket already in the inbox is collected again, with its latest criteria.`
        : overview.session ? `This replaces ${esc(overview.session.topic)} as your domain; its stories stay in the inbox.` : ''}</p>
      ${(() => {
        // Keys asked for that came back as another ticket (such as a sub-task listed as its parent).
        if (!importing) return '';
        const asked = overview.jobs.filter(j => j.action === 'import-scope').at(-1)?.targets ?? [];
        const found = new Set([...stories.map(x => x.key), ...(sc.notFound ?? []).map(x => x.key)]);
        const swapped = asked.filter(k => !found.has(k));
        return swapped.length ? `<div class="alert alert-warn">${icon('alert')}<div><b>Not found as asked:</b> ${esc(swapped.join(', '))} ${swapped.length > 1 ? 'are' : 'is'} not in the list below; another ticket came back instead. Check the note below before importing.</div></div>` : '';
      })()}
      ${sc.notFound?.length ? `<div class="alert alert-warn">${icon('alert')}<div><b>Not found:</b> ${sc.notFound.map(n => `${esc(n.key)} (${esc(n.reason)})`).join(', ')}</div></div>` : ''}
      ${stories.length ? `<ul class="scope-list">${stories.map(st => `
        <li><label><input type="checkbox" class="scope-pick" value="${esc(st.key)}" checked>
          <span><b class="key">${esc(st.key)}</b> ${esc(st.summary ?? '')}<span class="small muted"> · ${esc(st.status ?? '')}${st.rows?.length ? ` · row ${esc(st.rows.join(', '))}` : ' · no sheet row'}${known.has(st.key) ? ' · already in the inbox' : ''}</span></span></label></li>`).join('')}</ul>`
        : '<p>No stories found for this domain.</p>'}
      ${sc.missingName?.length ? `<div class="alert alert-warn">${icon('alert')}<div><b>Your name is missing</b> on ${sc.missingName.map(r => `row ${esc(r.row)} (${esc(r.key)})`).join(', ')}. Add it in the sheet before reporting.</div></div>` : ''}
      ${sc.othersRows?.length ? `<div class="alert alert-info">${icon('info')}<div><b>Left out, assigned to someone else:</b> ${sc.othersRows.map(r => `${esc(r.key)} (row ${esc(r.row)}, ${esc(r.tester)})`).join(', ')}. To take one over, agree it with them and change the name in the sheet.</div></div>` : ''}
      ${sc.skipped?.length ? `<p class="small muted">Skipped: ${sc.skipped.map(r => `${esc(r.key)} (${esc(r.reason)})`).join(', ')}</p>` : ''}
      ${sc.notes ? `<p class="small">${esc(sc.notes)}</p>` : ''}
      <div class="dialog-actions">
        <button type="button" id="scope-back">${importing ? 'Change tickets' : 'Change domain'}</button>
        ${stories.length ? `<button type="button" class="primary" id="scope-start">${icon(importing ? 'import' : 'play')} ${importing ? 'Import' : 'Switch with'} <span id="scope-n">${stories.length}</span> ${importing ? 'tickets' : 'stories'}</button>` : ''}
      </div>`;
    const picks = () => [...body.querySelectorAll('.scope-pick:checked')].map(i => i.value);
    body.querySelectorAll('.scope-pick').forEach(c => c.onchange = () => { $('scope-n').textContent = picks().length; $('scope-start').disabled = !picks().length; });
    $('scope-back').onclick = () => { sessionView = importing ? { mode: 'import', text: stories.map(x => x.key).join(', ') } : { mode: 'form', topic: sc.topic }; renderSession(); };
    const start = $('scope-start');
    if (start) start.onclick = async () => {
      try {
        const job = await api(importing ? '/api/import/start' : '/api/session/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys: picks() }) });
        await loadOverview(); sessionView = { mode: 'job', id: job.id }; renderSession();
      } catch (e) { alert(e.message); }
    };
    return;
  }
  if (v.mode === 'import') {
    $('session-title').textContent = `Import tickets into ${overview.session?.topic ?? 'the domain'}`;
    body.innerHTML = `
      <form id="import-form" class="topic-form">
        <label for="import-keys">Ticket keys or Jira links</label>
        <textarea id="import-keys" rows="4" placeholder="MAK-123, MAK-456&#10;https://…/browse/MAK-789">${esc(v.text ?? '')}</textarea>
        <p class="small muted" id="import-found">Up to 20 at a time.</p>
        <p class="small muted">Each ticket's sheet rows come along whatever their topic; rows assigned to another tester are left out. You see what was found before anything is collected.</p>
        <div class="dialog-actions"><button type="submit" class="primary" id="import-go" disabled>${icon('review')} Look them up</button></div>
      </form>`;
    const area = $('import-keys');
    const update = () => {
      const keys = [...new Set(area.value.toUpperCase().match(/\b[A-Z][A-Z0-9]+-\d+\b/g) ?? [])];
      $('import-found').textContent = keys.length ? `${plural(keys.length, 'ticket')}: ${keys.join(', ')}${keys.length > 20 ? ' (at most 20)' : ''}` : 'Up to 20 at a time.';
      $('import-go').disabled = !keys.length || keys.length > 20;
    };
    area.oninput = update; update();
    $('import-form').onsubmit = async (ev) => {
      ev.preventDefault();
      try {
        const job = await api('/api/import/scope', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: area.value }) });
        await loadOverview(); sessionView = { mode: 'job', id: job.id }; renderSession();
      } catch (e) { alert(e.message); }
    };
    area.focus();
    return;
  }
  $('session-title').textContent = 'Change domain';
  body.innerHTML = `
    <form id="topic-form" class="topic-form">
      <label for="topic">Domain</label>
      <input id="topic" name="topic" required autocomplete="off" value="${esc(v.topic ?? '')}" placeholder="As the sheet's Domain column names it, such as Account">
      <p class="small muted">Collects every sheet row in this domain. Rows assigned to another tester are left out. You see the scope before anything is collected.</p>
      <div class="dialog-actions"><button type="submit" class="primary">${icon('review')} Check the scope</button></div>
    </form>`;
  $('topic-form').onsubmit = async (ev) => {
    ev.preventDefault();
    try {
      const job = await api('/api/session/scope', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ topic: $('topic').value }) });
      await loadOverview(); sessionView = { mode: 'job', id: job.id }; renderSession();
    } catch (e) { alert(e.message); }
  };
  $('topic').focus();
};

// --- Left: inbox ------------------------------------------------------------------------

// Each story sits in the first group that matches, in this order; the inbox shows them in GROUPS order.
// A Jira check is per ticket ("keyChecks", from a check of one story) or for the whole list.
const checkedAt = (key) => overview.jira?.keyChecks?.[key] ?? overview.jira?.checkedAt ?? null;
// "I moved it" counts until a Jira check newer than the move says otherwise.
const movedBy = (key) => { const m = overview.moves?.[key]; const c = checkedAt(key); return m && (!c || m.at > c) ? m : null; };
const jiraStatus = (key) => movedBy(key)?.lane ?? overview.jira?.statuses?.[key] ?? null;
const jiraChecking = (key) => overview.jobs.some(j => j.state === 'running' && (j.key === 'JIRA' || j.key === 'SESSION' || (j.action === 'jira-check' && j.key === key)));
// A sheet whose own Jira column lags behind holds no task for the tester: that column isn't theirs to
// write (it follows the sheet's Jira Status tab), so it never keeps a story waiting on Jira.
const sheetLags = (f) => f.kind ? f.kind === 'sheet-lags' : /Jira column lags/i.test(f.flag ?? '');
const jiraFlag = (key) => overview.jira?.flags?.find(m => m.key === key && !sheetLags(m)) ?? null;
// The inbox follows the steps of a story. A story the tester is done with (reported or skipped, and
// its ticket out of QA Testing without a flag from the Jira check) is finished: it leaves the inbox.
const GROUPS = [
  { id: 'prepare', title: 'Prepare' },
  { id: 'test', title: 'Test' },
  { id: 'report', title: 'Report' },
  { id: 'jira', title: 'Waiting on Jira' },
  // Claimed by another tester since it was collected: theirs to test and report, so folded away.
  { id: 'other', title: 'Not yours' },
  // Only while searching: finished stories are otherwise in Settings.
  { id: 'finished', title: 'Finished' },
];
const folded = new Set(['other', 'archived']);
// Whose a story's sheet row is now, as a label: another tester's name, or nobody's yet.
// Another tester's name needs no pill: the row's line already names them.
const ownerPill = (o) => o?.state === 'unclaimed' ? `<span class="pill" title="Sheet row ${esc(o.row)} has no tester yet: put your name in it">Unclaimed</span>` : '';
// Where a story stands: its group, the one line on what's next, its rank within the group (lower first),
// and `mismatch` when the sheet's result and the Jira lane disagree.
const placeOf = (s) => {
  if (s.owner?.state === 'other') return { group: 'other', line: `${s.owner.tester}'s row: archive it`, rank: 0 };
  const untested = s.counts?.manualOpen ?? 0;
  if (closedInJira(s)) return { group: 'finished', line: `${jiraStatus(s.key)} in Jira${untested ? ` · ${plural(untested, 'case')} without a result` : ''}`, rank: 0 };
  const done = s.jiraOnly || ['reported', 'skipped'].includes(s.stage);
  if (done && s.retest) return { group: 'test', line: `Back in QA Testing since your test on ${s.retest.testDate || 'an unknown date'}: test it again`, rank: 0 };
  if (done) {
    const lane = jiraStatus(s.key), want = MOVE_TO[s.rowState];
    if (!lane) return { group: 'jira', line: 'Jira lane unknown: check Jira', rank: 1 };
    // Not testable has no lane in the rules (context.md): it waits, but nothing contradicts.
    if (lane === 'QA Testing' && s.rowState && !want) return { group: 'jira', line: `Still in QA Testing: the rules give ${s.rowState} no lane`, rank: 1 };
    if (lane === 'QA Testing') return { group: 'jira', line: `Still in QA Testing${want ? `: move it to ${want}` : ''}`, mismatch: `Sheet ${s.rowState ?? 'has no result'}, Jira QA Testing`, rank: 0 };
    // "No retest needed" accepts the lane Jira gave the ticket, so its flag no longer applies.
    const flag = !movedBy(s.key) && !s.noRetest && jiraFlag(s.key);
    if (flag) return { group: 'jira', line: flag.flag, mismatch: `Sheet ${flag.sheet}, Jira ${flag.jira}`, rank: 0 };
    return { group: 'finished', line: `${s.stage === 'skipped' ? 'Report skipped' : 'Reported'} · ${lane}${s.noRetest ? ' · no retest needed' : ''}`, rank: 0 };
  }
  if (s.stage === 'collected') return { group: 'prepare', line: 'Prepare the test plan', rank: 0 };
  if (s.next.action === 'test') return { group: 'test', line: s.next.label, rank: 1 };
  const open = s.counts?.manualOpen ?? 0;
  if (open) return { group: 'test', line: `${plural(open, 'manual case')} to test${s.reportedEarly ? ' · result already in the sheet' : ''}`, rank: 2 };
  if (s.next.action === 'report-draft') return { group: 'report', line: s.next.label, rank: 1 };
  if (s.next.action === 'report-post') return { group: 'report', line: 'Review the draft and post it', rank: 0 };
  return { group: 'report', line: s.next.label, rank: 2 };
};
// Tickets to move that have no story folder (tested before this checkout) still get a row.
const withJiraOnly = (stories) => [...stories, ...(overview.jira?.toMove ?? []).filter(m => !stories.some(s => s.key === m.key))
  .map(m => ({ key: m.key, summary: m.summary ?? '', stage: 'none', next: { action: null }, rowState: m.result, tier: null, lane: m.jira, jiraOnly: true }))];
const selected = new Set();

// Filters are a per-viewer convenience, kept in this browser only.
const FILTERS = {
  stage: { label: 'Stage', values: ['collected', 'prepared', 'tested', 'drafted', 'reported', 'skipped'], name: v => STAGES[v].label, of: s => s.stage },
  result: { label: 'Sheet result', values: ['Passed', 'Passed with remarks', 'Failed', 'Blocked', 'Not testable', 'none'], name: v => v === 'none' ? 'No result yet' : v, of: s => s.rowState ?? 'none' },
  tier: { label: 'Priority', values: ['P0', 'P1', 'P2', 'P3', 'none'], name: v => v === 'none' ? 'No tier' : v, of: s => s.tier ?? 'none' },
};
const loadFilters = () => { try { return JSON.parse(localStorage.getItem('inbox-filters')) ?? {}; } catch { return {}; } };
const activeFilters = loadFilters();
const saveFilters = () => { try { localStorage.setItem('inbox-filters', JSON.stringify(activeFilters)); } catch { /* storage unavailable */ } };
const filterCount = () => Object.values(activeFilters).reduce((n, v) => n + (v?.length ?? 0), 0);
const passesFilters = (s) => Object.entries(activeFilters).every(([k, vals]) => !vals?.length || vals.includes(FILTERS[k].of(s)));

// Whose tickets the inbox lists: the tester's own, the sheet rows nobody claimed yet, or the whole team's.
const SCOPES = [['mine', 'Mine'], ['unclaimed', 'Unclaimed'], ['team', 'Team']];
const scopeOf = (s) => s.owner?.state === 'unclaimed' ? 'unclaimed' : s.owner?.state === 'other' ? 'other' : 'mine';
const inScope = (s, sc) => sc === 'team' || scopeOf(s) === sc;
let inboxScope = loadPref('inbox-scope', 'mine');
let collapsed = loadPref('inbox-collapsed', '0') === '1';
const setCollapsed = (on) => { collapsed = on; savePref('inbox-collapsed', on ? '1' : '0'); renderInbox(); renderFooter(); };

// A row's stage, as one name and a tone for its dot: neutral, blocked (amber), off (red), or running (blue).
const stageOfRow = (s, place) => {
  if (isRunning(s.key)) return ['Running', 'link', 'a run is in progress'];
  switch (place.group) {
    case 'prepare': return ['Prepare', '', place.line];
    case 'test':
      if (s.retest && ['reported', 'skipped'].includes(s.stage)) return ['Retest', '', place.line];
      if (s.next?.action === 'test') return overview.qaAccess.valid ? ['Run', '', place.line] : ['Run', 'warn', 'blocked by QA access'];
      return ['Manual', '', place.line];
    case 'report': return s.next?.action === 'report-post' ? ['Review report', '', 'draft ready'] : ['Draft report', '', place.line];
    case 'jira': return ['Move in Jira', place.mismatch ? 'bad' : 'warn', place.line];
    case 'other': return ['Not yours', '', place.line];
    case 'finished': return ['Done', 'ok', place.line];
    default: return ['', '', place.line];
  }
};
const shortKey = (key) => key.replace(/^[A-Z][A-Z0-9]*-/, '');

// The TestPilot mark: four square-cut ticks turned around the centre, like a propeller.
const logo = (size) => `<span class="brand-mark" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 48 48" fill="none" stroke="#fff" stroke-width="5">${[0, 90, 180, 270].map(r => `<path d="M13.5 8.5 21 16 34.5 2.5" transform="rotate(${r} 24 24)"/>`).join('')}</svg></span>`;

const renderInbox = () => {
  $('inbox-pane').classList.toggle('rail', collapsed);
  if (collapsed) { filtersPanel.hidden = true; return renderRail(); }
  const q = filter.q.toLowerCase();
  const all = withJiraOnly(overview.stories)
    .map(s => ({ ...s, place: placeOf(s) }))
    // Finished stories only come back for a search.
    .filter(s => s.place.group !== 'finished' || q)
    .filter(passesFilters)
    .filter(s => !q || `${s.key} ${s.summary} ${s.topic ?? ''}`.toLowerCase().includes(q));
  const list = all.filter(s => inScope(s, inboxScope));
  const item = (s, selectable) => {
    const [stage, tone, detail] = stageOfRow(s, s.place);
    return `
    <div class="item-wrap">
      ${selectable && !isRunning(s.key) ? `<input type="checkbox" class="pick" aria-label="Select ${esc(s.key)} to prepare" value="${esc(s.key)}" ${selected.has(s.key) ? 'checked' : ''}>` : ''}
      <a class="item ${story?.key === s.key ? 'on' : ''}" href="#/${esc(s.key)}">
        <div class="item-top">
          <span class="key">${esc(s.key)}${isRunning(s.key) ? '<span class="running-spin" role="img" aria-label="Running" title="A run is in progress"></span>' : ''}</span>
          <span class="flags">${ownerPill(s.owner)}${s.place.mismatch ? `<span class="pill bad mismatch" title="${esc(s.place.mismatch)}">${icon('alert')} Jira</span>` : ''}${statePill(s.rowState, s.rowPartial)}${s.tier ? `<span class="tier">${esc(s.tier)}</span>` : ''}</span>
        </div>
        <div class="desc">${esc(s.summary)}</div>
        <div class="item-foot ${tone ? `tone-${tone}` : ''}"><span class="dot" aria-hidden="true"></span><span class="stage-name">${esc(stage)}</span>${detail ? `<span class="next-line">· ${esc(detail)}</span>` : ''}</div>
      </a>
    </div>`;
  };
  const groups = GROUPS.map(g => {
    // Within a step: the most pressing first, then the oldest work.
    const items = list.filter(s => s.place.group === g.id).sort((a, b) => a.place.rank - b.place.rank
      || String(a.testedAt ?? a.collectedAt ?? '').localeCompare(String(b.testedAt ?? b.collectedAt ?? '')) || a.key.localeCompare(b.key, undefined, { numeric: true }));
    if (!items.length) return '';
    const preparable = g.id === 'prepare' ? items.filter(s => !isRunning(s.key) && scopeOf(s) !== 'other') : [];
    const picked = preparable.filter(s => selected.has(s.key)).map(s => s.key);
    const batch = g.id === 'prepare' && preparable.length
      ? `<button class="group-action" data-prepare="${esc((picked.length ? picked : preparable.map(s => s.key)).join(','))}">${picked.length ? `Prepare ${picked.length} selected` : `Prepare all ${preparable.length}`}</button>` : '';
    return `<section class="group group-${g.id}${folded.has(g.id) ? ' folded' : ''}">
      <header class="group-head"><h3><button class="group-toggle" data-fold="${g.id}" aria-expanded="${!folded.has(g.id)}">${icon('chevron')}${esc(g.title)}</button> <span class="count">${items.length}</span></h3>${batch}${g.id === 'jira' ? `<button class="group-action" id="jira-check-all" title="Check every ticket with a result in Jira, without collecting${overview.jira?.checkedAt ? `. Last checked ${esc(fmt(overview.jira.checkedAt))}` : ''}" ${jiraChecking() ? 'disabled' : ''}>${icon('refresh')} ${jiraChecking() ? 'Checking…' : 'Check Jira'}</button>` : ''}</header>
      ${folded.has(g.id) ? '' : items.map(s => item(s, g.id === 'prepare' && scopeOf(s) !== 'other')).join('')}
    </section>`;
  }).join('');
  // Archived stories (test-cases/.archive/) have no story page any more: only a way back.
  const archived = (overview.archived ?? []).filter(a => !q || `${a.key} ${a.summary}`.toLowerCase().includes(q));
  const archivedGroup = archived.length ? `<section class="group group-archived${folded.has('archived') ? ' folded' : ''}">
      <header class="group-head"><h3><button class="group-toggle" data-fold="archived" aria-expanded="${!folded.has('archived')}">${icon('chevron')}Archived</button> <span class="count">${archived.length}</span></h3></header>
      ${folded.has('archived') ? '' : archived.map(a => `
      <div class="item">
        <div class="item-top"><span class="key">${esc(a.key)}</span><button class="group-action" data-restore="${esc(a.key)}" title="Back into the inbox">Restore</button></div>
        <div class="desc">${esc(a.summary)}</div>
        <div class="item-foot"><span class="next-line">Archived ${esc(fmt(a.archivedAt))}</span></div>
      </div>`).join('')}
    </section>` : '';
  const keepFocus = document.activeElement?.id === 'search';
  // The inbox is rebuilt on every change; keep the reader where they were.
  const scrollTop = inboxEl.querySelector('.pane-scroll')?.scrollTop ?? 0;
  const nFilters = filterCount();
  const open = (sc) => all.filter(s => inScope(s, sc) && !['finished'].includes(s.place.group)).length;
  inboxEl.innerHTML = `
    <div class="inbox-top">
      <div class="brand" role="img" aria-label="TestPilot">${logo(18)}<span class="wordmark" aria-hidden="true">Test<span>Pilot</span></span></div>
      <div class="inbox-tools">
        <button id="import" class="icon-btn" title="Import tickets by key into the domain" aria-label="Import tickets" ${overview.session && !sessionJob() ? '' : 'disabled'}>${icon('import')}</button>
        <button id="sync" class="icon-btn sync${sessionJob() ? ' spinning' : ''}" title="${sessionJob() ? `${esc(sessionJob().title)}…` : `Sync with Jira and the sheet: collect ${esc(overview.session?.topic ?? 'the domain')} again and check Jira`}" aria-label="Sync with Jira and the sheet" ${overview.session || sessionJob() ? '' : 'disabled'}>${icon('refresh')}</button>
        <button id="inbox-collapse" class="icon-btn" aria-label="Collapse inbox" title="Collapse inbox  [">${icon('panel')}</button>
      </div>
    </div>
    <label class="search">${icon('search')}<input type="search" id="search" placeholder="Search key or title" aria-label="Search tickets" value="${esc(filter.q)}"><span class="kbd" aria-hidden="true">/</span></label>
    <div class="scope-chips" role="group" aria-label="Whose tickets">
      ${SCOPES.map(([id, label]) => `<button class="chip${inboxScope === id ? ' on' : ''}" aria-pressed="${inboxScope === id}" data-scope="${id}">${label} <span class="chip-n">${open(id)}</span></button>`).join('')}
      <button id="filters-open" class="icon-btn" aria-label="Filters" title="Filters" aria-expanded="${!filtersPanel.hidden}" aria-controls="filters">${icon('filter')}${nFilters ? `<span class="badge">${nFilters}</span>` : ''}</button>
    </div>
    ${nFilters ? `<div class="filter-note">${nFilters} filter${nFilters > 1 ? 's' : ''} on · ${list.length} shown <button class="linkish" id="clear-filters">Clear</button></div>` : ''}
    <div class="pane-scroll">${groups || `<div class="placeholder">${overview.stories.length ? (filterCount() || q ? 'No tickets match.' : inboxScope === 'mine' ? 'Nothing waits on you.' : 'No tickets here.') : 'No stories. Pick a domain in Settings, or run /collect in Claude Code.'}</div>`}${archivedGroup}</div>`;
  inboxEl.querySelector('.pane-scroll').scrollTop = scrollTop;
  inboxEl.querySelectorAll('[data-fold]').forEach(b => b.onclick = () => { folded.has(b.dataset.fold) ? folded.delete(b.dataset.fold) : folded.add(b.dataset.fold); renderInbox(); });
  inboxEl.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { inboxScope = b.dataset.scope; savePref('inbox-scope', inboxScope); renderInbox(); });
  $('sync').onclick = () => sessionJob() ? openSession() : startSync();
  $('import').onclick = () => openSession('import');
  $('inbox-collapse').onclick = () => setCollapsed(true);
  $('filters-open').onclick = () => toggleFilters();
  const checkAll = $('jira-check-all');
  if (checkAll) checkAll.onclick = async () => { try { await api('/api/jira-check', { method: 'POST' }); await refresh(); } catch (e) { alert(e.message); } };
  inboxEl.querySelectorAll('.pick').forEach(c => c.onchange = () => {
    c.checked ? selected.add(c.value) : selected.delete(c.value);
    renderInbox();
    inboxEl.querySelector(`.pick[value="${CSS.escape(c.value)}"]`)?.focus({ preventScroll: true });
  });
  inboxEl.querySelectorAll('[data-prepare]').forEach(b => b.onclick = () => prepareBatch(b.dataset.prepare.split(',')));
  inboxEl.querySelectorAll('[data-restore]').forEach(b => b.onclick = async () => {
    try { await api(`/api/archive/${b.dataset.restore}/restore`, { method: 'POST' }); await refresh(); } catch (e) { alert(e.message); }
  });
  const clear = $('clear-filters');
  if (clear) clear.onclick = () => { for (const k of Object.keys(activeFilters)) delete activeFilters[k]; saveFilters(); renderInbox(); };
  const search = $('search');
  search.oninput = () => { filter.q = search.value; renderInbox(); };
  if (keepFocus) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
};

// The collapsed inbox: the tester's own open tickets as a rail of short keys with their stage dot.
const renderRail = () => {
  const order = Object.fromEntries(GROUPS.map((g, i) => [g.id, i]));
  const mine = withJiraOnly(overview.stories).map(s => ({ ...s, place: placeOf(s) }))
    .filter(s => scopeOf(s) === 'mine' && !['finished', 'other'].includes(s.place.group))
    .sort((a, b) => order[a.place.group] - order[b.place.group] || a.place.rank - b.place.rank || a.key.localeCompare(b.key, undefined, { numeric: true }));
  inboxEl.innerHTML = `<div class="rail-col">
    ${logo(21)}
    <button class="icon-btn" id="inbox-expand" aria-label="Expand inbox" title="Expand inbox  ]">${icon('panel')}</button>
    <div class="rail-sep"></div>
    ${mine.map(s => {
      const [stage, tone, detail] = stageOfRow(s, s.place);
      return `<a class="rail-item${story?.key === s.key ? ' on' : ''}" href="#/${esc(s.key)}" aria-label="${esc(`${s.key}: ${stage}${detail ? `, ${detail}` : ''}`)}" title="${esc(`${s.key} · ${stage}${detail ? ` · ${detail}` : ''}`)}">
        <span class="n">${esc(shortKey(s.key))}</span><span class="dot ${tone ? `tone-${tone}` : 'tone-n'}"></span></a>`;
    }).join('')}
  </div>`;
  $('inbox-expand').onclick = () => setCollapsed(false);
};

const sessionJob = () => overview.jobs.find(j => j.key === 'SESSION' && j.state === 'running') ?? null;
const startSync = async () => {
  try { await api('/api/sync', { method: 'POST' }); await refresh(); openSession(); } catch (e) { alert(e.message); }
};

const prepareBatch = async (keys) => {
  if (!keys.length) return;
  try {
    await api('/api/prepare', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keys }) });
    keys.forEach(k => selected.delete(k));
    await refresh();
  } catch (e) { alert(e.message); }
};

// Filters panel above the footer.
const filtersPanel = $('filters');
const renderFilters = () => {
  const count = (k, v) => overview.stories.filter(s => FILTERS[k].of(s) === v).length;
  filtersPanel.innerHTML = `
    ${Object.entries(FILTERS).map(([k, f]) => `
      <div class="filter-group" role="group" aria-label="${esc(f.label)}">
        <span class="filter-label">${esc(f.label)}</span>
        <div class="chips">
          ${f.values.map(v => ({ v, n: count(k, v), on: (activeFilters[k] ?? []).includes(v) })).filter(c => c.n || c.on).map(({ v, n, on }) => `
            <button class="chip${on ? ' on' : ''}" aria-pressed="${on}" data-filter="${k}" data-value="${esc(v)}">${on ? icon('check') : ''}${esc(f.name(v))}<span class="chip-n">${n}</span></button>`).join('')}
        </div>
      </div>`).join('')}
    <div class="filters-actions"><button class="linkish" id="filters-clear" ${filterCount() ? '' : 'hidden'}>Clear all</button><button id="filters-done">Done</button></div>`;
  filtersPanel.querySelectorAll('[data-filter]').forEach(c => c.onclick = () => {
    const vals = new Set(activeFilters[c.dataset.filter] ?? []);
    vals.has(c.dataset.value) ? vals.delete(c.dataset.value) : vals.add(c.dataset.value);
    activeFilters[c.dataset.filter] = [...vals];
    saveFilters(); renderFilters(); renderInbox();
    filtersPanel.querySelector(`[data-filter="${c.dataset.filter}"][data-value="${CSS.escape(c.dataset.value)}"]`)?.focus();
  });
  $('filters-clear').onclick = () => { for (const k of Object.keys(activeFilters)) delete activeFilters[k]; saveFilters(); renderFilters(); renderInbox(); };
  $('filters-done').onclick = () => toggleFilters(false);
};
const toggleFilters = (open = filtersPanel.hidden) => {
  filtersPanel.hidden = !open;
  $('filters-open').setAttribute('aria-expanded', String(open));
  if (open) renderFilters();
};

// --- Middle: story context, configuration and test actions -------------------------------

// The top bar of every ticket screen: where you are on the left, receipts from Jira and the sheet on the right.
const topbar = (crumbs, right = '') => `<div class="topbar"><nav class="crumbs" aria-label="Breadcrumb"><a class="back-link icon-btn" href="#/" aria-label="Back to the inbox">${icon('back')}</a>${crumbs}</nav><div class="topbar-right">${right}</div></div>`;
const crumbKey = (here) => `<a class="key" href="#/${esc(story.key)}">${esc(story.key)}</a><span>/</span><span class="here">${esc(here)}</span>`;
// The ticket's Jira status; a click checks this ticket alone (also for tickets not collected here).
const jiraChip = () => {
  const lane = jiraStatus(story.key), moved = movedBy(story.key), at = checkedAt(story.key), busy = jiraChecking(story.key);
  const when = moved ? `moved by you ${fmtShort(moved.at)}` : at ? `checked ${fmtShort(at)}` : 'not checked yet';
  return `<button class="receipt" data-jira-check title="${esc(busy ? 'Checking Jira…' : `Check ${story.key} in Jira (about half a minute)${at ? `. Last checked ${fmt(at)}` : ''}`)}" ${busy || isRunning(story.key) ? 'disabled' : ''}>
    <b>Jira</b>${busy ? '<span>Checking…</span>' : `<span>${esc(lane ?? 'status unknown')}</span><span class="faint">· ${esc(when)}</span>`}</button>`;
};
// The sheet row and the result it holds from this pipeline: written only on post, shown as a receipt.
const sheetChip = () => {
  const rows = story.source?.sheetRows ?? [], state = story.results?.row?.sheetState;
  const tone = { ok: 'tone-ok', bad: 'tone-bad', warn: 'tone-warn' }[STATE_CLS[state]] ?? '';
  const inner = `<b>Sheet</b><span>${rows.length ? `Row ${esc(rows.join(', '))}` : 'No row'}</span>${state ? `<span class="${tone}">${esc(state)}${story.rowPartial ? ' so far' : ''}</span>` : ''}`;
  return overview.sheet ? `<a class="button receipt" href="${esc(overview.sheet)}" target="_blank" rel="noopener" title="Open the sheet">${inner}</a>` : `<span class="button receipt">${inner}</span>`;
};
const whoChip = () => `<span class="who"><span class="avatar" aria-hidden="true">${esc(initial(overview.tester))}</span>${esc(overview.tester ?? 'No tester')}</span>`;

// Collect lists a story's attachments; the tester fetches them (download and read) when they matter.
const RELEVANCE = { essential: ['Essential', 'bad'], context: ['Context', 'info'], none: ['Not relevant', ''] };
const attachmentsSection = () => {
  const fetched = story.attachments, listed = story.source?.attachments;
  const running = isRunning(story.key);
  if (!fetched && listed && !listed.length) return '<p class="small muted">None in Jira at collect.</p>';
  const button = `<button data-action="attachments" ${running ? 'disabled' : ''}>${fetched ? `${icon('refresh')} Fetch again` : 'Fetch'}</button>`;
  if (!fetched) return `
    ${listed ? `<ul class="att-listed">${listed.map(a => `<li>${esc(a.filename)} <span class="faint">· ${esc(a.mimeType)} · ${esc(a.size)} · ${esc(a.added)}</span></li>`).join('')}</ul>` : ''}
    <div class="att-empty"><span>${listed ? 'Not read yet.' : 'Not listed at collect: fetching checks Jira for them.'} Fetching summarises images, PDFs and videos for testing.</span>${button}</div>`;
  // A plan made before the fetch didn't see the summaries.
  const stale = story.cases?.preparedAt && fetched.fetchedAt > story.cases.preparedAt && fetched.files?.some(f => f.relevance === 'essential');
  // A test run checks Jira for files added since this fetch.
  const added = story.attachmentsCheck?.checkedAt > fetched.fetchedAt ? story.attachmentsCheck.newFiles ?? [] : [];
  const files = fetched.files ?? [];
  const essential = files.filter(f => f.relevance === 'essential'), rest = files.filter(f => f.relevance !== 'essential');
  const restCounts = ['context', 'none'].map(r => [rest.filter(f => f.relevance === r).length, RELEVANCE[r][0].toLowerCase()]).filter(([n]) => n).map(([n, l]) => `${n} ${l}`);
  return `
    ${added.length ? `<div class="alert alert-info">${icon('alert')}<div><b>${plural(added.length, 'new file')} in Jira since this fetch:</b> ${added.map(f => esc(f.filename)).join(', ')}. Fetch again to read ${added.length > 1 ? 'them' : 'it'}.</div></div>` : ''}
    <div class="att-list">${essential.map(attachmentCard).join('') || '<p class="small muted">No attachment is essential to this story.</p>'}</div>
    ${rest.length ? `<details class="att-more" data-fold-id="att-more"${openFolds.has('att-more') ? ' open' : ''}>
      <summary>${icon('chevron')} ${plural(rest.length, 'more file')}: ${esc(restCounts.join(', '))}</summary>
      <div class="att-list">${rest.map(attachmentCard).join('')}</div>
    </details>` : ''}
    ${(fetched.notFetched ?? []).map(f => `<p class="small">${esc(f.filename)} <span class="pill">Not fetched</span> <span class="muted">${esc(f.reason)}</span></p>`).join('')}
    ${stale ? `<div class="alert alert-warn">${icon('alert')}<div>Fetched after the test plan was made, and an attachment is essential: prepare again to use it.</div></div>` : ''}
    <div class="att-foot"><span class="small faint">${plural(files.length, 'file')} · fetched ${esc(fmt(fetched.fetchedAt))}</span>${button}</div>`;
};
const ATT_KIND = { image: 'Image', pdf: 'PDF', video: 'Video', text: 'Text', 'not read': 'File' };
// One line per file (kind, name, relevance, why); the summary and the file open on click.
const attachmentCard = (f) => {
  const [label, tone] = RELEVANCE[f.relevance] ?? [f.relevance, ''];
  const name = String(f.filename).replace(new RegExp(`^${story.key}[-_ ]`, 'i'), '');
  const id = `att-${f.id}`;
  return `<details class="att" data-fold-id="${esc(id)}"${openFolds.has(id) ? ' open' : ''}>
    <summary>
      <span class="att-kind">${esc(ATT_KIND[f.readAs] ?? 'File')}</span>
      <span class="att-main"><span class="att-head"><span class="att-name" title="${esc(f.filename)}">${esc(name)}</span>${f.acRefs?.length ? `<span class="att-acs">${esc(f.acRefs.join(', '))}</span>` : ''}</span><span class="att-why">${esc(f.why ?? '')}</span></span>
      <span class="pill ${tone}">${esc(label)}</span>
    </summary>
    <div class="att-body">
      ${f.summary ? `<p>${esc(f.summary)}</p>` : ''}
      <p class="small muted">${[f.author, f.created].filter(Boolean).map(esc).join(' · ')} · <a href="/api/stories/${esc(story.key)}/attachments/${esc(f.id)}" target="_blank" rel="noopener">Open file</a></p>
    </div>
  </details>`;
};
const checkOne = async () => {
  try { await api(`/api/stories/${story.key}/jira-check`, { method: 'POST' }); await refresh(); } catch (e) { alert(e.message); }
};

// --- Stages and results of one ticket -------------------------------------------------------

// The stages of a test round, read from the files in test-cases/<KEY>/. Each is done, the current one,
// blocked (something outside the tester's hands stops it), still to come, or not needed for this ticket.
const stagesOf = () => {
  const c = story.cases, a = story.next.action, rep = story.report;
  const e2e = c?.cases?.filter(k => k.automation === 'e2e').length ?? 0, manual = (c?.cases?.length ?? 0) - e2e;
  const retest = Boolean(story.retest && !story.noRetest && ['reported', 'skipped'].includes(story.stage));
  const job = story.jobs.find(j => j.state === 'running');
  const skipped = story.stage === 'skipped' && !retest;
  const reported = story.stage === 'reported' && !retest;
  const run = !e2e ? 'none' : !c ? 'todo' : ['test', 'rerun'].includes(job?.action) ? 'now'
    : a === 'test' || retest ? (overview.qaAccess.valid ? 'now' : 'blocked') : story.results ? 'done' : 'todo';
  const hand = !manual ? 'none' : !c || run === 'now' || run === 'blocked' ? (story.manualOpen ? 'todo' : 'done') : story.manualOpen ? 'now' : 'done';
  const draft = a === 'report-draft' ? 'now' : !retest && (['drafted', 'reported', 'skipped'].includes(story.stage) || rep?.posted) ? 'done' : 'todo';
  const review = a === 'report-post' ? 'now' : reported ? 'done' : skipped ? 'none' : 'todo';
  return [
    ['Prepare', c ? 'done' : 'now'],
    [run === 'blocked' ? 'Run · blocked' : run === 'none' ? 'Run · none' : 'Run', run],
    [hand === 'none' ? 'Manual · none' : 'Manual', hand],
    [skipped ? 'Report skipped' : 'Draft report', skipped ? 'none' : draft],
    ['Review report', review],
    [skipped ? 'Post · skipped' : 'Post', reported ? 'done' : skipped ? 'none' : 'todo'],
  ];
};
const stageRail = () => {
  const stages = stagesOf();
  const now = stages.find(([, s]) => s === 'now' || s === 'blocked');
  const retest = story.retest && !story.noRetest && ['reported', 'skipped', 'tested'].includes(story.stage) && story.report?.posted;
  const r = story.results;
  return `<div>
    <div class="round"><span><strong>${retest ? 'Retest' : 'Test'}</strong>${now ? ` · ${esc(now[0].replace(' · blocked', ''))}${now[1] === 'blocked' ? ' is blocked' : ''}` : ''}</span>
      ${retest ? `<span>Back in QA Testing since your test on ${esc(story.retest.testDate || 'an unknown date')}</span>` : r ? `<span>Last run ${esc(fmt(r.runAt))}</span>` : ''}</div>
    <div class="stage-rail" style="--n:${stages.length}" role="list" aria-label="Stages">${stages.map(([name, s]) => `<div class="stage-cell ${s}" role="listitem" aria-label="${esc(name)}: ${{ done: 'done', now: 'current', blocked: 'blocked', todo: 'to do', none: 'not needed' }[s]}"><span class="bar"></span><span class="name">${esc(name)}</span></div>`).join('')}</div>
  </div>`;
};

// A case's result as the tester or the run gave it: pass, fail, blocked, or open (none yet).
const caseState = (k) => {
  const r = resultOf(k);
  if (!r) return 'open';
  const own = r.manual ?? r.verdict;
  if (own) return { 'Passed': 'pass', 'Passed with remarks': 'pass', 'Failed': 'fail', 'Blocked': 'blocked', 'Not testable': 'blocked' }[own.result] ?? 'open';
  return { passed: 'pass', failed: 'fail', blocked: 'blocked', flaky: 'blocked' }[r.status] ?? 'open';
};
const STATE_ICON = { pass: ['check', 'ok', 'passed'], fail: ['cross', 'bad', 'failed'], blocked: ['wait', 'warn', 'blocked'] };
const caseHref = (k) => k.automation === 'e2e' ? `#/${story.key}/run` : `#/${story.key}/manual/${short(k.id)}`;
const caseTag = (k) => {
  const ic = STATE_ICON[caseState(k)];
  return `<a class="case-tag" href="${caseHref(k)}" title="${esc(k.title)}">${esc(short(k.id))}${ic ? `<svg class="icon ${ic[1]}" viewBox="0 0 24 24" role="img" aria-label="${ic[2]}">${ICONS[ic[0]]}</svg>` : ''}</a>`;
};
const VERDICT = {
  met: ['Met', 'Every case for this criterion passed.'],
  notmet: ['Not met', 'At least one case for this criterion failed.'],
  blocked: ['Blocked', 'A case for this criterion couldn\'t run or couldn\'t be tested, so nothing says it works yet.'],
  open: ['Not tested yet', 'A case for this criterion has no result yet.'],
  none: ['Not covered', 'No case tests this criterion. Prepare again to add one, or say why in the report.'],
};
// Each acceptance criterion, as written, with the cases that test it and what their results add up to.
const acTable = () => {
  const c = story.cases, acs = c?.story?.acceptanceCriteria ?? story.source?.acceptanceCriteria ?? [];
  if (!c || !acs.length) return '';
  const rows = acs.map(a => {
    const cases = c.cases.filter(k => k.acRefs?.includes(a.id));
    const st = cases.map(caseState);
    const v = !cases.length ? 'none' : st.includes('fail') ? 'notmet' : st.includes('blocked') ? 'blocked' : st.includes('open') ? 'open' : 'met';
    const bugs = [...new Set(cases.map(k => resultOf(k)?.reportedAs?.issue).filter(Boolean))];
    const remarks = cases.some(k => (resultOf(k)?.manual ?? resultOf(k)?.verdict)?.result === 'Passed with remarks');
    return { a, cases, v, sub: [bugs.length && `bug ${bugs.join(', ')}`, remarks && 'with remarks'].filter(Boolean).join(' · ') };
  });
  const legend = Object.keys(VERDICT).map(v => [v, rows.filter(x => x.v === v).length]).filter(([, n]) => n)
    .map(([v, n]) => `<span><i class="lg-${v}" aria-hidden="true"></i>${n} ${VERDICT[v][0].toLowerCase()}</span>`).join('');
  return `<section>
    <div class="sec-head"><h2>Result by acceptance criterion</h2><div class="legend">${legend}</div></div>
    <div role="table" class="grid-table" aria-label="Result by acceptance criterion">
      <div role="row" class="grid-row head"><span role="columnheader">AC</span><span role="columnheader">Criterion, as written</span><span role="columnheader">Cases</span><span role="columnheader">Verdict</span></div>
      ${rows.map(x => `<div role="row" class="grid-row">
        <span role="cell" class="ac">${esc(x.a.id)}</span>
        <span role="cell" class="crit" title="${esc(x.a.text)}">${esc(x.a.text)}</span>
        <span role="cell" class="cases">${x.cases.map(caseTag).join('') || '<span class="small faint">No case</span>'}</span>
        <span role="cell" class="verdict"><span class="v-${x.v}" title="${esc(VERDICT[x.v][1])}">${VERDICT[x.v][0]}</span>${x.sub ? `<span class="sub">${esc(x.sub)}</span>` : ''}</span>
      </div>`).join('')}
    </div>
  </section>`;
};

// --- Middle: the screens of one ticket ------------------------------------------------------

const renderDetail = () => {
  // Rebuilt on every change: keep the scroll position and anything typed while the screen stays the same.
  const screen = `${story?.key}/${view}/${viewCase ?? ''}`;
  const scrollTop = detailEl.dataset.screen === screen ? detailEl.scrollTop : 0;
  // The manual runner keeps its own notes as they're typed, so only the reason fields come back here.
  const typed = ['skip-reason', 'noretest-reason'].map(id => [id, $(id)?.value]).filter(([, v]) => v !== undefined);
  detailEl.dataset.screen = screen;
  if (!story) renderEmpty();
  else if (story.notCollected) renderNotCollected();
  else if (view === 'run') renderRun();
  else if (view === 'manual') renderManual();
  else if (view === 'report') renderReportMain();
  else renderOverview();
  for (const [id, v] of typed) if ($(id) && v) $(id).value = v;
  detailEl.scrollTop = scrollTop;
  detailEl.querySelectorAll('[data-jira-check]').forEach(b => b.onclick = () => { sideTab = 'activity'; checkOne(); });
  detailEl.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => openTab(b.dataset.tab));
  detailEl.querySelectorAll('[data-fold-id]').forEach(d => d.ontoggle = () => { d.open ? openFolds.add(d.dataset.foldId) : openFolds.delete(d.dataset.foldId); });
};
// A context tab, from any screen: the tabs live on the ticket's overview.
const openTab = (tab) => {
  sideTab = tab;
  if (view !== 'overview') location.hash = `#/${story.key}`;
  else renderSide();
};

// Empty state: what waits, and a way straight into the most urgent story.
const renderEmpty = () => {
  const placed = withJiraOnly(overview.stories).map(s => ({ ...s, place: placeOf(s) })).filter(s => scopeOf(s) === 'mine');
  const by = (g) => placed.filter(s => s.place.group === g).sort((a, b) => a.place.rank - b.place.rank);
  // What waits on the tester: stories to test, report or prepare. Waiting on Jira is theirs too, but outside this UI.
  const act = [...by('test'), ...by('report')], prep = by('prepare'), done = by('finished');
  const first = act[0] ?? prep[0];
  detailEl.innerHTML = `
    <div class="empty"><div class="empty-inner">
      <h1>${act.length ? `${act.length === 1 ? 'One ticket needs' : `${act.length} tickets need`} you` : 'Nothing waiting on you'}</h1>
      <p>Pick a ticket in the inbox to see its next step, run its cases and review its report.</p>
      <div class="empty-stats">
        <div class="empty-stat ${act.length ? 'hot' : ''}"><b>${act.length}</b><span>To test or report</span></div>
        <div class="empty-stat"><b>${prep.length}</b><span>To prepare</span></div>
        <div class="empty-stat"><b>${done.length}</b><span>Finished</span></div>
      </div>
      ${first ? `<a class="button primary big" href="#/${esc(first.key)}">Open ${esc(first.key)}</a>` : ''}
    </div></div>`;
};

// On the move list but never collected here: a details page from the Jira check alone.
const renderNotCollected = () => {
  const m = story.move, moved = movedBy(story.key);
  detailEl.innerHTML = `
    ${topbar(`<span class="key">${esc(story.key)}</span><span class="pill">Not collected here</span>`, `${jiraChip()}${whoChip()}`)}
    <div class="main-body narrow">
      <h1>${esc(m.summary ?? story.key)}</h1>
      <div class="alert alert-info">${icon('info')}<div><b>Not collected in this checkout.</b> The sheet has a result for it, but there's no test plan, test run or report here yet. To test it from the UI, <b>import it</b>: the ticket is collected into your domain and gets its own screens.</div></div>
      <section class="next">
        <h2>${moved ? `${icon('check')} Moved to ${esc(moved.lane)}` : `Move the ticket to ${esc(m.moveTo)} in Jira`}</h2>
        <dl class="kv">
          <dt>Sheet</dt><dd>${m.tab ? `${esc(m.tab)} row ${esc(m.row)}` : 'No row'}</dd>
          <dt>Result</dt><dd>${statePill(m.result)}</dd>
          <dt>Test date</dt><dd>${esc(m.testDate || 'missing')}</dd>
          ${moved ? `<dt>Moved</dt><dd>By you, ${esc(fmt(moved.at))}</dd>` : ''}
        </dl>
        <div class="buttons">
          ${jiraUrl(story.key) ? `<a class="button big" href="${esc(jiraUrl(story.key))}" target="_blank" rel="noopener">${icon('external')} Open in Jira</a>` : ''}
          ${moved ? `<button class="big" data-moved="undo">${icon('back')} Undo</button>` : `<button class="primary big" data-moved="${esc(m.moveTo)}">${icon('check')} I moved it</button>`}
          <button class="big" data-import ${overview.session ? '' : 'disabled title="Pick a domain in Settings first"'}>${icon('import')} Import it</button>
        </div>
      </section>
    </div>`;
  detailEl.querySelectorAll('[data-moved]').forEach(b => b.onclick = () => markMoved(b.dataset.moved));
  detailEl.querySelector('[data-import]').onclick = () => { openSession('import'); $('import-keys').value = story.key; $('import-keys').dispatchEvent(new Event('input')); };
};

// #/KEY: the ticket, where its round stands, the one next step, and the result per criterion.
const renderOverview = () => {
  const src = story.source ?? {};
  const c = story.cases;
  const running = isRunning(story.key);
  const topic = c?.session?.topic ?? overview.session?.topic;
  // Another tester claimed the row since collect: read-only, with Archive as the way out.
  const o = story.owner, locked = o?.state === 'other';
  const ownerAlert = locked
    ? `<div class="alert alert-warn">${icon('alert')}<div><b>This is ${esc(o.tester)}'s story now.</b> Sheet row ${esc(o.row)} is on ${esc(o.tester)}'s name (checked ${esc(fmt(o.checkedAt))}), so testing and reporting it is theirs: the pipeline won't run, post or write anything for it. If you found something worth knowing, tell ${esc(o.tester)} yourself.
        <div class="buttons"><button class="primary" data-archive>${icon('inbox')} Archive</button><button data-claim ${running ? 'disabled' : ''} title="Puts your name in the Tester cell instead of ${esc(o.tester)}'s">${icon('user')} Collect</button></div></div></div>`
    : o?.state === 'unclaimed' ? `<div class="alert alert-info">${icon('info')}<div><b>Nobody's name is on sheet row ${esc(o.row)} yet.</b> Put yours in the Tester column before you test it, so no one else picks it up.
        <div class="buttons"><button class="primary" data-claim ${running ? 'disabled' : ''} title="Puts your name in the Tester cell">${icon('user')} Collect</button></div></div></div>` : '';
  detailEl.innerHTML = `
    ${topbar(`${topic ? `<span>${esc(topic)}</span><span>/</span>` : ''}<span class="key">${esc(story.key)}</span>${src.type ? `<span class="pill">${esc(src.type)}</span>` : ''}${src.tier ? `<span class="pill">${esc(src.tier)}</span>` : ''}${jiraUrl(story.key) ? `<a class="ext small" href="${esc(jiraUrl(story.key))}" target="_blank" rel="noopener">Open in Jira ${icon('external')}</a>` : ''}`,
      `${jiraChip()}${sheetChip()}${whoChip()}`)}
    <div class="main-body">
      <h1>${esc(src.summary ?? c?.story?.summary ?? story.key)}</h1>
      ${ownerAlert}
      ${stageRail()}
      ${nextSection()}
      ${story.rerunPending ? `<div class="alert alert-warn">${icon('alert')}<div><b>${plural(story.rerunPending.newFailures.length, 'new failure')} to judge.</b> The rerun of ${esc(fmt(story.rerunPending.runAt))} found ${story.rerunPending.newFailures.length > 1 ? 'failures' : 'a failure'} it can't judge on its own, so nothing was recorded yet:
        <ul>${story.rerunPending.newFailures.map(f => `<li><b>${esc(f.title)}</b>: ${esc(f.before === 'passed' ? 'passed before, fails now' : f.before ? 'fails differently than before' : 'not run before')} (${esc(f.errorCode ?? 'error')}${f.page ? ` on ${esc(f.page)}` : ''})</li>`).join('')}</ul>
        Claude decides whether the app or the test is wrong.
        <div class="buttons"><button class="primary" data-action="test-judge" ${running ? 'disabled' : ''}>${icon('play')} Run with Claude</button></div></div></div>` : ''}
      ${story.reportedEarly ? `<div class="alert alert-warn">${icon('alert')}<div><b>Reported before every case had a result.</b> ${plural(story.manualOpen, 'manual case')} still ${story.manualOpen > 1 ? 'need' : 'needs'} a result. Test ${story.manualOpen > 1 ? 'them' : 'it'} by hand; the story then asks for a new report, which updates the sheet and Jira. Don't move the ticket until then.</div></div>` : ''}
      ${c?.openQuestions?.length ? `<section><div class="sec-head"><h2>Open questions</h2><span class="small faint">${plural(c.openQuestions.length, 'question')}</span></div>${planQuestions(c.openQuestions, running)}</section>` : ''}
      ${acTable()}
    </div>`;
  bindNext(detailEl);
  const claim = detailEl.querySelector('[data-claim]');
  if (claim) claim.onclick = () => claimStory(story);
  const archive = detailEl.querySelector('[data-archive]');
  if (archive) archive.onclick = () => archiveStory(story.key);
  bindPlanQuestions();
};

// --- #/KEY/run: the automated cases of the last (or current) run, with its log alongside ----------

const RUN_STATE = {
  passed: ['Passed', 'tone-ok', 'ok', 'check'], failed: ['Failed', 'tone-bad', 'bad', 'cross'],
  blocked: ['No result', 'tone-warn', 'warn', 'wait'], flaky: ['Flaky', 'tone-warn', 'warn', 'wait'],
  running: ['Running', 'tone-link', 'now', null], none: ['Not run', 'faint', 'todo', null],
};
const runJob = () => story.jobs.filter(j => ['test', 'rerun'].includes(j.action)).at(-1) ?? null;
const duration = (from, to) => {
  const s = Math.max(0, Math.round((new Date(to) - new Date(from)) / 1000));
  return s >= 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s} s`;
};
const runButton = (label, cls = 'primary big') => {
  const qaOk = overview.qaAccess.valid, busy = isRunning(story.key);
  return story.rerun?.ok
    ? `<button class="${cls}" data-action="rerun" ${busy || !qaOk ? 'disabled' : ''} title="Runs the existing tests without Claude">${icon('play')} ${label}</button>`
    : `<button class="${cls}" data-action="test" ${busy || !qaOk ? 'disabled' : ''} title="Runs /test ${esc(story.key)} through Claude Code">${icon('play')} ${label}</button>`;
};
const renderRun = () => {
  const e2e = (story.cases?.cases ?? []).filter(k => k.automation === 'e2e');
  const job = runJob(), live = job?.state === 'running', r = story.results;
  const stateOf = (k) => live ? 'running' : runOf(k)?.status ?? 'none';
  const n = (st) => e2e.filter(k => stateOf(k) === st).length;
  const parts = [[n('passed'), 'passed'], [n('failed'), 'failed'], [n('blocked') + n('flaky'), 'couldn\'t run'], [n('none'), 'without a result']].filter(([x]) => x).map(([x, l]) => `${x} ${l}`);
  const title = !e2e.length ? 'No automated cases' : live ? `Running ${plural(e2e.length, 'automated case')}` : r ? `${plural(e2e.length, 'automated case')}: ${parts.join(', ')}` : `${plural(e2e.length, 'automated case')}, not run yet`;
  const qaOk = overview.qaAccess.valid;
  detailEl.innerHTML = `
    ${topbar(crumbKey('Run'), live
      ? `<span>Running · started ${esc(fmtShort(job.startedAt))}</span><button id="stop-run">${icon('stop')} Stop run</button>`
      : job?.endedAt ? `<span>Last run ${esc(fmtShort(job.endedAt))} · ${esc(job.state === 'done' ? 'finished' : 'stopped or failed')}</span>` : '')}
    <div class="main-body narrow">
      <div>
        <h1 class="case-h1">${esc(title)}</h1>
        <p class="note" style="margin-top:8px"><code>${esc(story.testFile ?? `tests/${story.key.toLowerCase()}.e2e.ts`)}</code>${story.testFile ? '' : ' (written on the first run)'} on the QA environment${job?.endedAt && !live ? ` · ${duration(job.startedAt, job.endedAt)}` : ''}${r && !live ? ` · results of ${esc(fmt(r.runAt))}` : ''}</p>
      </div>
      ${e2e.length ? `<div class="progress" role="progressbar" aria-label="Run progress" aria-valuemin="0" aria-valuemax="${e2e.length}" aria-valuenow="${e2e.length - n('none') - n('running')}" style="--n:${e2e.length}">${e2e.map(k => `<span class="p-${stateOf(k)}"></span>`).join('')}</div>` : ''}
      ${!qaOk && !live ? `<div class="alert alert-warn inline" role="alert">${icon('lock')}<span style="flex:1">Automated runs need QA access, and yours ${overview.qaAccess.saved ? 'expired' : 'isn\'t saved'}.</span><button class="primary" data-renew>Renew access</button></div>` : ''}
      ${story.rerunPending ? `<div class="alert alert-warn">${icon('alert')}<div><b>${plural(story.rerunPending.newFailures.length, 'new failure')} to judge.</b> The rerun found ${story.rerunPending.newFailures.length > 1 ? 'failures' : 'a failure'} it can't judge on its own, so nothing was recorded yet. Claude decides whether the app or the test is wrong.
        <div class="buttons"><button class="primary" data-action="test-judge" ${live ? 'disabled' : ''}>${icon('play')} Run with Claude</button></div></div></div>` : ''}
      <ol class="run-list">${e2e.map(k => {
        const st = stateOf(k), run = runOf(k), res = resultOf(k);
        const [label, tone, badge, ic] = RUN_STATE[st] ?? RUN_STATE.none;
        const own = res?.verdict;
        const problem = ['failed', 'blocked', 'flaky'].includes(st);
        return `<li class="run-case is-${st}">
          <div class="run-row">
            <span class="st ${badge}">${ic ? icon(ic) : ''}</span>
            <div style="display:flex;flex-direction:column;gap:4px;min-width:0">
              <span class="run-title"><span class="case-id">${esc(short(k.id))}</span><span>${esc(k.title)}</span></span>
              <span class="run-meta">${esc((k.acRefs ?? []).join(' · '))}${run?.uncertain ? ' · uncertain' : ''}</span>
            </div>
            <span class="run-state ${tone}">${own ? `Your verdict: ${esc(own.result)}` : label}</span>
          </div>
          ${problem || run?.notes || res?.reportedAs || run ? `<div class="run-detail">
            ${problem && run?.expected ? `<p><b>Expected</b> ${esc(run.expected)}</p>` : ''}
            ${problem && run?.actual ? `<p><b>Actual</b> ${esc(run.actual)}</p>` : ''}
            ${run?.notes && !own ? `<p>${esc(run.notes)}</p>` : ''}
            ${res?.reportedAs ? `<p><b>Reported</b> ${esc(res.reportedAs.type)} on ${esc(res.reportedAs.issue)}</p>` : ''}
            ${!live ? manualBlock(k) : ''}
            ${proofLine(k)}
          </div>` : ''}
        </li>`;
      }).join('')}</ol>
      ${e2e.length && !live ? `<div class="buttons">${runButton(r ? 'Run again' : 'Run tests')}${story.manualOpen ? `<a class="button big" href="#/${esc(story.key)}/manual">Go to the manual cases</a>` : ''}</div>` : ''}
      <p class="note">You can leave this screen while cases run. The inbox shows the progress, and the results land on the ticket.</p>
    </div>`;
  bindNext(detailEl);
  const stop = $('stop-run');
  if (stop) stop.onclick = () => api(`/api/jobs/${job.id}/stop`, { method: 'POST' });
  detailEl.querySelectorAll('.manual[data-case]').forEach(bindManual);
};

// --- #/KEY/manual/CASE: a manual case, step by step --------------------------------------------

// A step's verdict and what happened stay in this browser until the case's result is saved; that
// result goes into results.json like a run's (POST /manual). The steps themselves aren't stored.
const stepsKey = (id) => `manual-steps:${story.key}:${id}`;
const getRunner = (k) => { try { return JSON.parse(localStorage.getItem(stepsKey(k.id))) ?? { steps: [] }; } catch { return { steps: [] }; } };
const setRunner = (k, st) => { try { localStorage.setItem(stepsKey(k.id), JSON.stringify(st)); } catch { /* storage unavailable */ } };
const clearRunner = (k) => { try { localStorage.removeItem(stepsKey(k.id)); } catch { /* storage unavailable */ } };
const manualCases = () => (story.cases?.cases ?? []).filter(k => k.automation !== 'e2e');
const stepsOf = (k) => k.steps?.length ? k.steps : [k.title];
// What a step should show: its own expectation when the plan has one per step, else all of them on the last.
const stepExpect = (k, i) => {
  const exp = k.expected ?? [], n = stepsOf(k).length;
  return exp.length === n ? (exp[i] ? [exp[i]] : []) : i === n - 1 ? exp : [];
};
const STEP = { pass: ['Passed', 'ok', 'check', 'tone-ok'], fail: ['Failed', 'bad', 'cross', 'tone-bad'], blocked: ['Blocked', 'warn', 'wait', 'tone-warn'] };
// The step being worked on: the one the tester opened, else the first without a verdict; null once all have one.
const activeStep = (k, st) => {
  const n = stepsOf(k).length;
  if (st.at !== undefined && st.at !== null && st.at < n) return st.at;
  const open = [...Array(n).keys()].find(i => !st.steps[i]?.v);
  return open ?? null;
};
const derivedResult = (st) => st.steps.some(s => s?.v === 'fail') ? 'Failed' : st.steps.some(s => s?.v === 'blocked') ? 'Blocked' : 'Passed';
const derivedNote = (k, st) => stepsOf(k).map((s, i) => st.steps[i]?.note?.trim() ? `Step ${i + 1} (${s}): ${st.steps[i].note.trim()}` : null).filter(Boolean).join('\n');
const currentCase = () => {
  const list = manualCases();
  return list.find(k => viewCase && (short(k.id) === viewCase || k.id === viewCase))
    ?? list.find(k => !resultOf(k)?.manual) ?? list[0] ?? null;
};
const renderManual = () => {
  const list = manualCases(), k = currentCase();
  if (!k) {
    detailEl.innerHTML = `${topbar(crumbKey('Manual cases'))}<div class="main-body narrow"><h1 class="case-h1">No manual cases</h1><p class="note">Every case of this plan is automated. <a href="#/${esc(story.key)}/run">See the run</a>.</p></div>`;
    return;
  }
  const idx = list.indexOf(k), steps = stepsOf(k), st = getRunner(k), at = activeStep(k, st);
  const done = resultOf(k)?.manual, locked = story.owner?.state === 'other';
  const judged = steps.every((_, i) => st.steps[i]?.v);
  const result = st.result ?? derivedResult(st), note = st.note ?? derivedNote(k, st);
  const nextOpen = list.slice(idx + 1).find(x => !resultOf(x)?.manual) ?? list.find(x => x !== k && !resultOf(x)?.manual);
  const exp = (i) => stepExpect(k, i);
  const acs = (i) => exp(i).length && k.acRefs?.length ? ` <span class="acs">${esc(k.acRefs.join(' · '))}</span>` : '';
  const given = [...(k.preconditions ?? []).map(p => [p, null]), ...Object.entries(k.testData ?? {}).map(([n, v]) => [n, typeof v === 'string' ? v : JSON.stringify(v)])];
  const step = (s, i) => {
    const v = st.steps[i]?.v;
    if (i === at && !locked) return `<li class="step now" aria-current="step">
      <div class="step-main">
        <span class="st now">${i + 1}</span>
        <div>
          <span class="what">${esc(s)}</span>
          ${exp(i).length ? `<div class="expect"><span>Expect</span><span>${esc(exp(i).join('; '))}${acs(i)}</span></div>` : ''}
          <label class="field-label">What happened<textarea id="step-note" rows="2" placeholder="${esc(v === 'pass' ? 'Optional' : 'What you saw, so the report and a bug can say it')}">${esc(st.steps[i]?.note ?? '')}</textarea></label>
        </div>
      </div>
      <div class="verdicts" role="group" aria-label="Verdict for step ${i + 1}">
        <button class="v-pass" data-step-v="pass" aria-pressed="${v === 'pass'}">${v === 'pass' ? icon('check') : ''}Pass <span class="kbd">P</span></button>
        <button class="v-fail" data-step-v="fail" aria-pressed="${v === 'fail'}">${v === 'fail' ? icon('check') : ''}Fail <span class="kbd">F</span></button>
        <button class="v-block" data-step-v="blocked" aria-pressed="${v === 'blocked'}">${v === 'blocked' ? icon('check') : ''}Blocked <span class="kbd">B</span></button>
      </div>
    </li>`;
    if (v) return `<li class="step done">
      <span class="st ${STEP[v][1]}">${icon(STEP[v][2])}</span>
      <div><button class="step-open" data-step-open="${i}" ${locked ? 'disabled' : ''}><span class="what">${esc(s)}</span></button>${st.steps[i]?.note ? `<span class="exp">${esc(st.steps[i].note)}</span>` : exp(i).length ? `<span class="exp">${esc(exp(i).join('; '))}</span>` : ''}</div>
      <span class="said ${STEP[v][3]}">${STEP[v][0]}</span>
    </li>`;
    return `<li class="step">
      <span class="st todo">${i + 1}</span>
      <div><span class="what">${esc(s)}</span>${exp(i).length ? `<span class="exp">Expect: ${esc(exp(i).join('; '))}${k.acRefs?.length ? ` · ${esc(k.acRefs.join(' · '))}` : ''}</span>` : ''}</div>
    </li>`;
  };
  const needsNote = result !== 'Passed';
  const v = at !== null ? st.steps[at]?.v : null;
  detailEl.innerHTML = `
    ${topbar(crumbKey('Manual cases'), `<span>Case <strong>${idx + 1}</strong> of ${list.length}</span><span class="sep"></span><span>${done ? `Saved ${esc(fmtShort(done.at))}` : 'Not saved yet'}</span><a class="button" href="#/${esc(story.key)}" style="height:30px;font-size:12px">Pause</a>`)}
    <div class="main-body narrow">
      <div style="display:flex;flex-direction:column;gap:10px">
        <div class="case-meta"><span class="case-id">${esc(short(k.id))}</span><span class="pill hand">By hand</span>${k.acRefs?.length ? `<span>covers</span><span class="acs">${esc(k.acRefs.join(' · '))}</span>` : ''}${done ? `<span>· saved: <span class="${{ ok: 'tone-ok', bad: 'tone-bad', warn: 'tone-warn' }[STATE_CLS[done.result]] ?? ''}">${esc(done.result.toLowerCase())}</span></span>` : ''}</div>
        <h1 class="case-h1">${esc(k.title)}</h1>
        ${k.manualReason ? `<p class="note">${esc(k.manualReason)}</p>` : ''}
      </div>
      ${locked ? `<div class="alert alert-warn">${icon('alert')}<div><b>This is ${esc(story.owner.tester)}'s story now.</b> Results can't be recorded for it here.</div></div>` : ''}
      ${given.length ? `<div class="given"><span class="eyebrow">Given</span>${given.map(([t, val]) => `<div class="given-row"><span>${esc(t)}${val ? `: <code>${esc(val)}</code>` : ''}</span>${val ? `<button data-copy="${esc(val)}">Copy</button>` : ''}</div>`).join('')}</div>` : ''}
      <ol class="step-list">${steps.map(step).join('')}</ol>
      ${judged && at === null && !locked ? `<section class="case-result ${result === 'Failed' ? 'fail' : ''}" aria-label="Case result">
        <h2>Case result: ${statePill(result)}</h2>
        <p>Follows from its steps${st.result && st.result !== derivedResult(st) ? `; you changed it from ${esc(derivedResult(st))}` : ''}. Saving records it like a run's result, and the report takes it to the sheet and Jira.</p>
        <div class="chips" role="group" aria-label="Case result">${MANUAL_RESULTS.map(x => `<button class="chip${result === x ? ' on' : ''}" aria-pressed="${result === x}" data-case-result="${esc(x)}">${esc(x)}</button>`).join('')}</div>
        <label class="field-label">Note for the report<textarea id="case-note" rows="3" placeholder="${esc(NOTE_ASKS[result] ?? '')}">${esc(note)}</textarea></label>
        <div class="buttons"><button class="primary big" id="case-save" ${needsNote && !note.trim() ? 'disabled' : ''} ${isRunning(story.key) ? 'disabled' : ''}>${icon('check')} Save result</button>
          <button class="ghost" id="steps-reset">Start the steps over</button>
          ${done ? '<button class="ghost" id="case-clear">Remove the saved result</button>' : ''}</div>
      </section>` : ''}
    </div>
    <div class="runner-foot">
      <div class="left"><span class="segs" aria-hidden="true">${steps.map((_, i) => `<span class="${i === at ? 's-now' : st.steps[i]?.v ? `s-${st.steps[i].v}` : ''}"></span>`).join('')}</span>
        ${at === null ? `All ${plural(steps.length, 'step')} judged · ${esc(result.toLowerCase())}` : `Step ${at + 1} of ${steps.length}${v ? ` · ${STEP[v][0].toLowerCase()}` : ''} · the case result follows from its steps`}</div>
      ${at !== null && !locked ? `<button class="primary big" id="step-next" ${v ? '' : 'disabled'}>${judged || at === steps.length - 1 ? 'Finish steps' : 'Next step'} <span class="kbd">${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'}↵</span></button>`
        : nextOpen ? `<a class="button primary big" href="#/${esc(story.key)}/manual/${esc(short(nextOpen.id))}">Next case: ${esc(short(nextOpen.id))}</a>` : `<a class="button big" href="#/${esc(story.key)}">Back to the ticket</a>`}
    </div>`;
  bindRunner(k);
};
const bindRunner = (k) => {
  const st = getRunner(k);
  const save = () => setRunner(k, st);
  const note = $('step-note');
  const at = activeStep(k, st);
  if (note) note.oninput = () => { st.steps[at] = { ...st.steps[at], note: note.value }; save(); };
  detailEl.querySelectorAll('[data-step-v]').forEach(b => b.onclick = () => judgeStep(k, b.dataset.stepV));
  detailEl.querySelectorAll('[data-step-open]').forEach(b => b.onclick = () => { st.at = Number(b.dataset.stepOpen); save(); renderDetail(); $('step-note')?.focus(); });
  const next = $('step-next');
  if (next) next.onclick = () => nextStep(k);
  detailEl.querySelectorAll('[data-copy]').forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { /* clipboard unavailable */ } });
  detailEl.querySelectorAll('[data-case-result]').forEach(b => b.onclick = () => { st.result = b.dataset.caseResult; save(); renderDetail(); });
  const caseNote = $('case-note');
  if (caseNote) caseNote.oninput = () => {
    st.note = caseNote.value; save();
    $('case-save').disabled = (st.result ?? derivedResult(st)) !== 'Passed' && !caseNote.value.trim();
  };
  const reset = $('steps-reset');
  if (reset) reset.onclick = () => { clearRunner(k); renderDetail(); };
  const saveBtn = $('case-save');
  if (saveBtn) saveBtn.onclick = async () => {
    const result = st.result ?? derivedResult(st), text = (st.note ?? derivedNote(k, st)).trim();
    try {
      story = { ...story, ...await api(`/api/stories/${story.key}/manual`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: k.id, result, note: text }) }) };
      clearRunner(k);
      await loadOverview();
      // On to the next case without a result, or back to the ticket when every case has one.
      const nextOpen = manualCases().find(x => !resultOf(x)?.manual);
      if (nextOpen) location.hash = `#/${story.key}/manual/${short(nextOpen.id)}`;
      else location.hash = `#/${story.key}`;
      render();
    } catch (e) { alert(e.message); }
  };
  const clear = $('case-clear');
  if (clear) clear.onclick = () => ask({ title: `Remove your result for ${short(k.id)}?`, body: `<p>${esc(k.title)}</p><p class="small muted">The case goes back to having no result.</p>`, ok: 'Remove result', okIcon: 'cross', danger: true })
    .then(async yes => {
      if (!yes) return;
      try { story = { ...story, ...await api(`/api/stories/${story.key}/manual`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: k.id, result: null, note: '' }) }) }; await refresh(); } catch (e) { alert(e.message); }
    });
};
const judgeStep = (k, v) => {
  const st = getRunner(k), at = activeStep(k, st);
  if (at === null) return;
  st.steps[at] = { ...st.steps[at], v, note: $('step-note')?.value ?? st.steps[at]?.note ?? '' };
  // A new verdict on a step changes the case result again; a choice made over the old one no longer holds.
  delete st.result; delete st.note;
  st.at = at;
  setRunner(k, st);
  renderDetail();
  $('step-note')?.focus();
};
const nextStep = (k) => {
  const st = getRunner(k), at = activeStep(k, st);
  if (at === null || !st.steps[at]?.v) return;
  const n = stepsOf(k).length;
  // The next step without a verdict after this one, or the result once every step has one.
  const after = [...Array(n).keys()].find(i => i > at && !st.steps[i]?.v) ?? [...Array(n).keys()].find(i => !st.steps[i]?.v);
  st.at = after ?? null;
  setRunner(k, st);
  renderDetail();
  if (after === undefined) $('case-note')?.focus(); else $('step-note')?.focus();
};
// P, F and B judge the active step (not while typing), and Cmd/Ctrl+Enter moves on.
const runnerKey = (e, typing) => {
  const k = currentCase();
  if (!k || story.owner?.state === 'other') return false;
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    if ($('step-next')) { e.preventDefault(); nextStep(k); return true; }
    if ($('case-save') && !$('case-save').disabled) { e.preventDefault(); $('case-save').click(); return true; }
    return false;
  }
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return false;
  const v = { p: 'pass', f: 'fail', b: 'blocked' }[e.key.toLowerCase()];
  if (!v || !$('step-note')) return false;
  e.preventDefault();
  judgeStep(k, v);
  return true;
};

// The plan's open questions (from prepare or a test run), answered here and applied by /refine.
// The key of a question: its text as it stands in the file (the one line for a structured question).
const qText = (q) => typeof q === 'string' ? q : q?.question ?? q?.text ?? JSON.stringify(q);

// A question for the tester (.claude/skills/refine/question-format.md): one line, context behind an
// expand, and an answer control that fits it. Older questions are paragraphs: the sentence with the
// question mark becomes the question, the rest the context.
const normQ = (q) => {
  if (q && typeof q === 'object' && q.question) return { question: q.question, context: q.context ?? '', answer: q.answer ?? { type: 'text' } };
  const t = qText(q).trim();
  const sentences = t.split(/(?<=[.?!])\s+(?=[A-Z0-9"'(*])/);
  const at = sentences.findIndex(x => x.includes('?'));
  if (t.length <= 160 || at < 0) return { question: t, context: '', answer: { type: 'text' } };
  // A short question ("Can the developer confirm it?") keeps the sentence it refers to.
  const from = sentences[at].length < 80 && at > 0 ? at - 1 : at;
  return { question: sentences.slice(from, at + 1).join(' '), context: sentences.filter((_, j) => j < from || j > at).join(' '), answer: { type: 'text' } };
};
const answerOptions = (a) => a.type === 'yesno' ? (a.options?.length === 2 ? a.options : ['Yes', 'No']) : a.type === 'choice' ? (a.options ?? []) : [];
const otherOpen = new Set(); // questions whose "Other…" field is open while still empty
const questionCard = (q, i, value = '', disabled = false) => {
  const { question, context, answer: a } = normQ(q);
  const key = qText(q), opts = answerOptions(a);
  const other = opts.length && (a.other || a.type === 'choice') && (otherOpen.has(key) || (value && !opts.includes(value)));
  const dis = disabled ? 'disabled' : '';
  return `
    <div class="question" data-qi="${i}">
      <div class="q-line"><span class="q-n">${i + 1}.</span><span>${inline(question)}</span></div>
      ${context ? `<details class="q-context"><summary>More context</summary><div class="q-ctx">${context.split('\n').slice(0, 5).map(l => `<p>${inline(l)}</p>`).join('')}</div></details>` : ''}
      ${opts.length ? `<div class="chips q-chips" role="group" aria-label="Answer to question ${i + 1}">
        ${opts.map(o => `<button type="button" class="chip${value === o ? ' on' : ''}" aria-pressed="${value === o}" data-opt="${esc(o)}" ${dis}>${value === o ? icon('check') : ''}${esc(o)}${a.recommended === o ? '<span class="chip-n">recommended</span>' : ''}</button>`).join('')}
        ${a.other || a.type === 'choice' ? `<button type="button" class="chip${other ? ' on' : ''}" aria-pressed="${Boolean(other)}" data-opt-other ${dis}>${other ? icon('check') : ''}Other…</button>` : ''}
      </div>` : ''}
      ${!opts.length || other ? `<textarea class="answer q-text" rows="${opts.length ? 1 : 2}" aria-label="${opts.length ? 'Your other answer' : 'Your answer'} to question ${i + 1}" placeholder="${esc(a.placeholder ?? (opts.length ? 'Your answer' : 'Your answer'))}" ${dis}>${esc(!opts.length || other ? value : '')}</textarea>` : ''}
    </div>`;
};
// Wires the cards inside root: answers are stored by question key through get/set.
const bindQuestions = (root, questions, get, set, onChange, disabled = false) => {
  root.querySelectorAll('.question[data-qi]').forEach(function wire(card) {
    const i = Number(card.dataset.qi), q = questions[i], key = qText(q);
    const redraw = (focusText) => {
      card.outerHTML = questionCard(q, i, get()[key] ?? '', disabled);
      const fresh = root.querySelector(`.question[data-qi="${i}"]`);
      wire(fresh);
      if (focusText) fresh.querySelector('.q-text')?.focus();
    };
    const store = (v) => { const all = get(); all[key] = v; set(all); onChange(); };
    card.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => {
      otherOpen.delete(key);
      store(get()[key] === b.dataset.opt ? '' : b.dataset.opt); redraw();
    });
    const otherBtn = card.querySelector('[data-opt-other]');
    if (otherBtn) otherBtn.onclick = () => {
      const opts = answerOptions(normQ(q).answer), v = get()[key] ?? '';
      const isOpen = otherOpen.has(key) || (v && !opts.includes(v));
      if (isOpen) { otherOpen.delete(key); if (!opts.includes(v)) store(''); redraw(); }
      else { otherOpen.add(key); if (opts.includes(v)) store(''); redraw(true); }
    };
    const text = card.querySelector('.q-text');
    if (text) text.oninput = () => store(text.value);
  });
};
const planKey = () => `plan-answers:${story.key}`;
const getPlanAnswers = () => { try { return JSON.parse(localStorage.getItem(planKey())) ?? {}; } catch { return {}; } };
const setPlanAnswers = (all) => { try { Object.values(all).some(v => v?.trim()) ? localStorage.setItem(planKey(), JSON.stringify(all)) : localStorage.removeItem(planKey()); } catch { /* storage unavailable */ } };
const planQuestions = (questions, running) => {
  const answers = getPlanAnswers();
  const n = questions.filter(q => answers[qText(q)]?.trim()).length;
  return `
    <p class="small muted">Answer what you can. Applying updates the test plan and records each answer under Decisions; questions you leave empty stay open. Nothing goes to Jira or the sheet.</p>
    <div class="plan-questions">${questions.map((q, i) => questionCard(q, i, answers[qText(q)] ?? '', running)).join('')}</div>
    <div class="actions"><button class="primary" id="apply-answers" ${running || !n ? 'disabled' : ''}>${icon('check')} <span id="apply-label">${n ? `Apply ${plural(n, 'answer')}` : 'Apply answers'}</span></button></div>`;
};
const bindPlanQuestions = () => {
  const questions = story.cases?.openQuestions ?? [];
  const box = detailEl.querySelector('.plan-questions');
  if (box) bindQuestions(box, questions, getPlanAnswers, setPlanAnswers, () => {
    const all = getPlanAnswers(), n = questions.filter(q => all[qText(q)]?.trim()).length;
    $('apply-label').textContent = n ? `Apply ${plural(n, 'answer')}` : 'Apply answers';
    $('apply-answers').disabled = !n;
  }, isRunning(story.key));
  const apply = $('apply-answers');
  if (apply) apply.onclick = async () => {
    const all = getPlanAnswers();
    const answers = questions.map(qText).filter(q => all[q]?.trim()).map(q => ({ question: q, answer: all[q].trim() }));
    await runAction('refine', { answers });
    if (isRunning(story.key)) setPlanAnswers({}); // kept until the run starts
  };
};

// Recording a manual case: the tester's verdict goes into results.json, as a test run would.
const MANUAL_RESULTS = ['Passed', 'Passed with remarks', 'Failed', 'Blocked', 'Not testable'];
const NOTE_ASKS = {
  'Passed': 'Optional: anything worth noting, such as the account or device used',
  'Passed with remarks': 'The remark: what works differently than it should, without blocking acceptance',
  'Failed': 'What happened instead of the expected result',
  'Blocked': 'What blocks it: missing test data, environment down, …',
  'Not testable': 'What is unclear in the criteria',
};
const manualDrafts = new Map();
const resultOf = (k) => story.results?.cases?.find(r => r.id === k.id) ?? null;
// The tester's own result: on a manual case, or their verdict on an e2e case's run.
const manualOf = (k) => (k.automation === 'e2e' ? resultOf(k)?.verdict : resultOf(k)?.manual) ?? null;
// The run's own result of an e2e case (kept under `e2e` while a verdict replaces it).
const runOf = (k) => { const r = resultOf(k); const run = r?.e2e ?? r; return run && !['skipped', 'not-automated'].includes(run.status) ? run : null; };
const manualBlock = (k) => {
  const e2e = k.automation === 'e2e';
  const run = e2e ? runOf(k) : null;
  // An e2e case without a run has nothing to disagree with yet.
  if (e2e && !run) return '';
  const done = manualOf(k);
  // Another tester's story: a result already given is shown, nothing can be changed.
  if (story.owner?.state === 'other') return done ? `
    <div class="manual"><div class="manual-done">${e2e ? '<span class="small muted">Your verdict</span>' : ''}${statePill(done.result)}<span class="small muted">by ${esc(done.tester ?? 'you')}, ${esc(fmt(done.at))}</span></div>
      ${done.note ? `<p class="manual-note">${esc(done.note)}</p>` : ''}</div>` : '';
  const draft = manualDrafts.get(k.id);
  const runSaid = run ? `<span class="small muted">${done ? 'Run said' : 'Run'}</span>${statePill(run.sheetState ?? run.status)}` : '';
  if (done && !draft) return `
    <div class="manual" data-case="${esc(k.id)}">
      <div class="manual-done">${e2e ? '<span class="small muted">Your verdict</span>' : ''}${statePill(done.result)}<span class="small muted">by ${esc(done.tester ?? 'you')}, ${esc(fmt(done.at))}</span>${e2e ? `<span class="verdict-run">${runSaid}</span>` : ''}
        <button class="edit-btn" data-manual="edit" ${isRunning(story.key) ? 'disabled' : ''}>Change</button></div>
      ${done.note ? `<p class="manual-note">${esc(done.note)}</p>` : ''}
    </div>`;
  if (e2e && !draft) return `
    <div class="manual manual-quiet" data-case="${esc(k.id)}">
      <div class="manual-done">${runSaid}
        <button class="edit-btn" data-manual="edit" ${isRunning(story.key) ? 'disabled' : ''} title="Give your own result when you don't agree with the run">Disagree</button></div>
    </div>`;
  const d = draft ?? { result: null, note: '' };
  // A verdict always says why: it overrules the run.
  const needsNote = d.result && (e2e || d.result !== 'Passed');
  return `
    <div class="manual" data-case="${esc(k.id)}">
      <div class="manual-label">${e2e ? `Your verdict <span class="verdict-run">${runSaid}</span>` : 'Your result'}</div>
      <div class="chips" role="group" aria-label="Result of ${esc(short(k.id))}">
        ${MANUAL_RESULTS.map(r => `<button class="chip res-${esc(STATE_CLS[r] ?? '')}${d.result === r ? ' on' : ''}" aria-pressed="${d.result === r}" data-result="${esc(r)}">${d.result === r ? icon('check') : ''}${esc(r)}</button>`).join('')}
      </div>
      ${d.result ? `
        <textarea class="manual-input" rows="2" placeholder="${esc(e2e ? 'Why you disagree with the run: what you checked and what happened' : NOTE_ASKS[d.result])}" aria-label="Note">${esc(d.note)}</textarea>
        <div class="manual-actions">
          <button class="primary" data-manual="save" ${needsNote && !d.note.trim() ? 'disabled' : ''}>${icon('check')} ${e2e ? 'Save verdict' : 'Save result'}</button>
          <button data-manual="cancel">Cancel</button>
          ${done ? `<button class="linkish danger" data-manual="clear">${e2e ? 'Remove verdict' : 'Remove result'}</button>` : ''}
        </div>` : done || e2e ? '<div class="manual-actions"><button data-manual="cancel">Cancel</button></div>' : ''}
    </div>`;
};
// What /test read in the developers' attachments for a case. On a manual case without a result it
// proposes one, which only counts once the tester saves it; on an e2e case it never changes the run.
const proofFiles = (p) => (p.files ?? []).map(f => `<a href="/api/stories/${esc(story.key)}/attachments/${esc(f.id)}" target="_blank" rel="noopener">${esc(String(f.filename).replace(new RegExp(`^${story.key}[-_ ]`, 'i'), ''))}</a>`).join(', ');
const proofLine = (k) => {
  const p = resultOf(k)?.proof;
  if (!p) return '';
  if (k.automation === 'e2e') return p.conflict ? `<div class="alert alert-warn proof">${icon('alert')}<div><b>Developer proof disagrees with the run.</b> ${esc(p.conflict)} <span class="small muted">(${proofFiles(p)})</span></div></div>` : '';
  if (manualOf(k) || !p.proposed || manualDrafts.has(k.id) || story.owner?.state === 'other') return '';
  return `<div class="proof" data-proof="${esc(k.id)}">
    <div class="small"><span class="muted">Proposed from developer proof</span> ${statePill(p.proposed)}</div>
    <p class="small">${esc(p.says)} <span class="muted">(${proofFiles(p)})</span></p>
    <button data-use-proof ${isRunning(story.key) ? 'disabled' : ''}>${icon('check')} Use this</button>
    <span class="small muted">You still save the result yourself.</span>
  </div>`;
};
const bindProof = (el) => {
  const id = el.dataset.proof;
  const k = story.cases.cases.find(c => c.id === id), p = resultOf(k).proof;
  const names = (p.files ?? []).map(f => f.filename).join(', ');
  el.querySelector('[data-use-proof]').onclick = () => {
    manualDrafts.set(id, { result: p.proposed, note: `From the developer's proof (${names}), not seen on QA myself: ${p.says}` });
    render();
    document.querySelector(`.manual[data-case="${CSS.escape(id)}"] .manual-input`)?.focus();
  };
};
const bindManual = (el) => {
  const id = el.dataset.case;
  const k = story.cases.cases.find(c => c.id === id);
  const redraw = () => { el.outerHTML = manualBlock(k); bindManual(document.querySelector(`.manual[data-case="${CSS.escape(id)}"]`)); };
  const e2e = k.automation === 'e2e';
  const save = async (result, note) => {
    try {
      story = { ...story, ...await api(`/api/stories/${story.key}/${e2e ? 'verdict' : 'manual'}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ caseId: id, result, note }) }) };
      manualDrafts.delete(id);
      await loadOverview(); render();
    } catch (e) { alert(e.message); }
  };
  el.querySelectorAll('[data-result]').forEach(b => b.onclick = () => {
    const d = manualDrafts.get(id) ?? { note: manualOf(k)?.note ?? '' };
    manualDrafts.set(id, { ...d, result: b.dataset.result });
    redraw();
    document.querySelector(`.manual[data-case="${CSS.escape(id)}"] .manual-input`)?.focus();
  });
  const input = el.querySelector('.manual-input');
  if (input) input.oninput = () => {
    const d = manualDrafts.get(id); d.note = input.value;
    const btn = el.querySelector('[data-manual="save"]');
    btn.disabled = (e2e || d.result !== 'Passed') && !d.note.trim();
  };
  el.querySelectorAll('[data-manual]').forEach(b => b.onclick = () => {
    const what = b.dataset.manual;
    if (what === 'edit') { const m = manualOf(k); manualDrafts.set(id, { result: m?.result ?? null, note: m?.note ?? '' }); redraw(); }
    if (what === 'cancel') { manualDrafts.delete(id); redraw(); }
    if (what === 'save') { const d = manualDrafts.get(id); save(d.result, d.note); }
    if (what === 'clear') ask(e2e
      ? { title: `Remove your verdict for ${short(id)}?`, body: `<p>${esc(k.title)}</p><p class="small muted">The run's own result counts again.</p>`, ok: 'Remove verdict', okIcon: 'cross', danger: true }
      : { title: `Remove your result for ${short(id)}?`, body: `<p>${esc(k.title)}</p><p class="small muted">The case goes back to having no result.</p>`, ok: 'Remove result', okIcon: 'cross', danger: true }).then(yes => yes && save(null, ''));
  });
};

// --- The next step: one card in the main column, with the one action that moves the ticket on ------

// The story whose report the tester is about to skip: the card then asks for the reason.
let skipFor = null;
let noRetestFor = null;
// Folded reference (decisions, source.md, attachment cards); one the tester opens stays open on re-render.
const openFolds = new Set();
const fold = (id, title, body, count = '') => `<details class="fold" data-fold-id="${id}"${openFolds.has(id) ? ' open' : ''}>
  <summary>${icon('chevron')}${esc(title)}${count ? ` <span class="count">${count}</span>` : ''}</summary><div class="fold-body">${body}</div></details>`;
const skipButton = `<button class="ghost big" data-skip="ask" title="For a story that needs no report: nothing is posted to Jira or written to the sheet">Skip report</button>`;

const card = ({ title, why = '', extra = '', alert = '', actions = '', side = '', done = false }) => `
  <section class="next${done ? ' done' : ''}" aria-labelledby="next-step">
    <h2 id="next-step">${done ? icon('check') : ''}${title}</h2>
    ${why ? `<p class="why">${why}</p>` : ''}
    ${extra}${alert}
    ${actions || side ? `<div class="buttons">${actions}${side ? `<span class="spacer"></span>${side}` : ''}</div>` : ''}
  </section>`;
const qaAlert = () => `<div class="alert alert-warn inline" role="alert">${icon('lock')}<span>Automated runs need QA access, and yours ${overview.qaAccess.saved ? 'expired' : 'isn\'t saved'}.${qaState() === 'renewing' ? ' Renewing: sign in in the window that opened.' : ''}</span></div>`;
const renewButton = () => `<button class="primary big" data-renew ${qaState() === 'renewing' ? 'disabled' : ''}>${icon('lock')} ${qaState() === 'renewing' ? 'Renewing access…' : 'Renew access'}</button>`;

const nextSection = () => {
  const r = story.results, c = story.cases, a = story.next.action, key = esc(story.key);
  const running = isRunning(story.key);
  const e2e = c?.cases?.filter(k => k.automation === 'e2e').length ?? 0;
  const qaOk = overview.qaAccess.valid;
  const firstOpen = manualCases().find(k => !resultOf(k)?.manual);
  const prepAgain = c ? `<button class="ghost big" data-action="prepare" ${running ? 'disabled' : ''} title="Rewrites the plan from source.md; case ids and decisions are kept">Prepare again</button>` : '';
  const handButton = (cls = 'big') => firstOpen ? `<a class="button ${cls}" href="#/${key}/manual/${esc(short(firstOpen.id))}">${icon('hand')} Start ${esc(short(firstOpen.id))} by hand</a>` : '';
  // A retest redoes a manual case that already has a result: the first one that didn't pass, else the first.
  const redo = manualCases().find(k => caseState(k) !== 'pass') ?? manualCases()[0];
  const redoButton = (cls = 'big') => redo ? `<a class="button ${cls}" href="#/${key}/manual/${esc(short(redo.id))}">${icon('hand')} Redo ${esc(short(redo.id))} by hand</a>` : '';
  if (running) {
    const job = story.jobs.find(j => j.state === 'running');
    const isRun = ['test', 'rerun'].includes(job?.action);
    return card({ title: `${esc(job?.title ?? 'A run')} is in progress`, why: isRun ? 'You can leave this screen while cases run. The inbox shows the progress.' : 'Its log is in Activity.',
      actions: isRun ? `<a class="button primary big" href="#/${key}/run">Watch the run</a>` : `<button class="primary big" data-tab="activity">${icon('tool')} Watch it in Activity</button>` });
  }
  if (story.owner?.state === 'other') return '';
  if (closedInJira(story)) {
    const untested = story.manualOpen ?? 0;
    return card({ done: true, title: `${esc(jiraStatus(story.key))} in Jira`, why: `The ticket is closed and your report is in${untested ? `. ${plural(untested, 'case')} never got a result; nothing is left to record for ${untested > 1 ? 'them' : 'it'}` : ''}.` });
  }
  if (skipFor === story.key && ['report-draft', 'report-post'].includes(a)) return card({ title: 'Why does this story need no report?',
    why: 'Nothing is posted to Jira or written to the sheet. The reason is kept in report.md.',
    extra: `<input type="text" class="reason" id="skip-reason" maxlength="500" placeholder="For example: tested and recorded under MAK-123" aria-label="Why this story needs no report">`,
    actions: `<button class="primary big" data-skip="confirm">${icon('check')} Skip report</button><button class="big" data-skip="cancel">Cancel</button>` });
  // Jira sent the ticket back after the report. Usually a retest, but not when, say, the defect moved
  // to a Bug of its own: the tester can say so, which keeps the posted report and the sheet as they are.
  const retest = (story.report?.posted || story.report?.skipped) && story.retest;
  const retested = retest && story.stage === 'tested';
  if (retest && noRetestFor === story.key) return card({ title: 'Why does this ticket need no retest?',
    why: 'The posted report and the sheet stay as they are, and nothing goes to Jira. Testing the story again undoes this.',
    extra: `<input type="text" class="reason" id="noretest-reason" maxlength="500" placeholder="Optional, for example: defect moved to MAK-123" aria-label="Why this ticket needs no retest">`,
    actions: `<button class="primary big" data-noretest="confirm">${icon('check')} No retest needed</button><button class="big" data-noretest="cancel">Cancel</button>` });
  const noRetestBtn = `<button class="ghost big" data-noretest="ask" title="For a ticket that came back without needing a new test, such as a defect moved to its own Bug. Asks for a reason and can be undone">No retest needed…</button>`;
  if (retest && retested && !story.manualOpen && a !== 'test') return card({ title: 'Retested: draft the new report',
    why: 'The new results replace the ones in the sheet once the report is posted.',
    actions: `<button class="primary big" data-action="report-draft">${icon('draft')} Draft report</button>`, side: noRetestBtn });
  if (retest && (retested || ['reported', 'skipped'].includes(story.stage))) {
    const todo = [e2e && `rerun the ${plural(e2e, 'automated case')}`, firstOpen ? `redo ${story.manualOpen > 1 ? `${plural(story.manualOpen, 'case')}` : esc(short(firstOpen.id))} by hand` : manualCases().length && 'give the manual cases a new result where they need one'].filter(Boolean);
    return card({ title: todo.length ? `${todo.join(', then ').replace(/^./, ch => ch.toUpperCase())}` : 'Test it again',
      why: `Jira moved ${key} back to QA Testing after your test on ${esc(retest.testDate || 'an unknown date')}. The new results then go to the report.`,
      alert: e2e && !qaOk ? qaAlert() : '',
      actions: `${e2e ? (qaOk ? runButton(r ? 'Run tests again' : 'Run tests') : renewButton()) : ''}${firstOpen ? handButton(e2e ? 'big' : 'primary big') : redoButton(e2e ? 'big' : 'primary big')}`,
      side: `${prepAgain}${noRetestBtn}` });
  }
  if (story.noRetest && ['reported', 'skipped'].includes(story.stage)) return card({ done: true, title: 'No retest needed',
    why: `${story.noRetest.reason ? `${esc(story.noRetest.reason)} · ` : ''}${esc(fmt(story.noRetest.at))}`, actions: `<button class="big" data-noretest="undo">${icon('back')} Undo</button>` });
  if (story.stage === 'skipped') {
    // Skipping the report still leaves the ticket to move: to the lane its result decides, or, with no
    // result at all, to the lane the tester picks. A result without a lane (Not testable) has no move.
    const state = r?.row?.sheetState;
    const lanes = state ? [MOVE_TO[state]].filter(Boolean) : ['Next version', 'More Work Required'];
    const undoSkip = `<button class="big" data-skip="undo">${icon('back')} Undo skip</button>`;
    return moveCard(lanes, { note: `Report skipped: ${esc(story.report?.skipReason ?? '')}. `, extra: undoSkip })
      || card({ done: true, title: 'Report skipped', why: esc(story.report?.skipReason ?? ''), actions: undoSkip });
  }
  if (a === 'prepare') return card({ title: 'Prepare the test plan', why: `Runs <code>/prepare ${key}</code>. Questions it can't settle land under Open questions.`,
    actions: `<button class="primary big" data-action="prepare">${icon('prepare')} Prepare test plan</button>` });
  if (a === 'test') {
    const then = story.manualOpen ? `, then test ${firstOpen && story.manualOpen === 1 ? esc(short(firstOpen.id)) : plural(story.manualOpen, 'case')} by hand` : '';
    const hint = c?.openQuestions?.length ? `${plural(c.openQuestions.length, 'open question')}: answer ${c.openQuestions.length > 1 ? 'them' : 'it'} below first, so the tests check the right thing.`
      : story.rerun?.ok ? 'Runs the existing tests without Claude. Passes, flaky tests and failures judged before are recorded right away; only a new failure needs Claude.'
      : `Runs <code>/test ${key}</code> through Claude Code${story.testFile && story.rerun?.reason ? ` (${esc(story.rerun.reason.toLowerCase())})` : ''}.`;
    return card({ title: `Run the ${plural(e2e, 'automated case')}${then}`, why: `${story.next.label && !/^Run the tests$/.test(story.next.label) ? `${esc(story.next.label)}. ` : ''}${hint}`,
      alert: qaOk ? '' : qaAlert(),
      actions: `${qaOk ? runButton(r ? 'Run tests again' : 'Run tests') : renewButton()}${handButton()}`, side: prepAgain });
  }
  if (story.manualOpen && !a && c) return card({ title: `Test ${firstOpen && story.manualOpen === 1 ? esc(short(firstOpen.id)) : plural(story.manualOpen, 'case')} by hand`,
    why: 'Step by step, noting what happened at each step. The case result follows from its steps.',
    actions: `${handButton('primary big')}${e2e && r ? `<a class="button big" href="#/${key}/run">See the run</a>` : ''}`,
    side: `${e2e && r ? runButton('Run tests again', 'ghost big') : ''}${prepAgain}` });
  if (a === 'report-draft') return card({ title: esc(story.next.label.replace(/^Every case has a result: d/, 'D')) || 'Draft the report',
    why: `Runs <code>/report ${key}</code> as a draft: nothing is posted until you approve it.`,
    actions: `<button class="primary big" data-action="report-draft">${icon('draft')} Draft report</button>`, side: `${e2e ? runButton('Run tests again', 'ghost big') : ''}${skipButton}` });
  if (a === 'report-post') return card({ title: 'Review the draft, then approve to post it', why: 'The draft shows exactly what goes to Jira and the sheet.',
    actions: `<a class="button primary big" href="#/${key}/report">${icon('review')} Review report</a>`, side: skipButton });
  if (story.stage === 'reported' && r?.row?.sheetState) return moveCard([MOVE_TO[r.row.sheetState]].filter(Boolean));
  if (story.next.label) return card({ title: esc(story.next.label), actions: '', side: prepAgain });
  return '';
};
const bindNext = (root) => {
  root.querySelectorAll('[data-action]').forEach(b => b.onclick = () => b.dataset.action === 'test-judge' ? runAction('test', { judge: true }) : runAction(b.dataset.action));
  root.querySelectorAll('[data-moved]').forEach(b => b.onclick = () => markMoved(b.dataset.moved));
  root.querySelectorAll('[data-skip]').forEach(b => b.onclick = () => skipReport(b.dataset.skip));
  root.querySelectorAll('[data-noretest]').forEach(b => b.onclick = () => noRetest(b.dataset.noretest));
  root.querySelectorAll('[data-renew]').forEach(b => b.onclick = renewAccess);
  if (skipFor === story.key) $('skip-reason')?.focus();
  if (noRetestFor === story.key) $('noretest-reason')?.focus();
};

// The last step once nothing is left to post: the tester moves the ticket in Jira by hand (context.md).
// One lane when the result decides it, else a button per lane. `note` and `extra` add to the card.
const moveCard = (lanes, { note = '', extra = '' } = {}) => {
  if (!lanes.length || !jiraUrl(story.key)) return '';
  const moved = movedBy(story.key);
  if (moved) return card({ done: true, title: `Moved to ${esc(moved.lane)}`, why: `By you, ${esc(fmt(moved.at))}. The next Jira check confirms it.`,
    actions: `<button class="big" data-moved="undo">${icon('back')} Undo</button>${extra}` });
  // Already in that lane according to the last check: nothing left to do.
  if (lanes.includes(jiraStatus(story.key))) return card({ done: true, title: `${esc(jiraStatus(story.key))} in Jira`, why: 'Reported, and the ticket is in the lane its result asks for.', actions: extra });
  const one = lanes.length === 1;
  return card({ title: `Move the ticket ${one ? `to ${esc(lanes[0])} ` : ''}in Jira`,
    why: `${note}By hand: the pipeline never moves tickets.${one ? '' : ' No result says where to, so pick the lane you moved it to.'}`,
    actions: `<a class="button primary big" href="${esc(jiraUrl(story.key))}" target="_blank" rel="noopener">${icon('external')} Open in Jira</a>${one
      ? `<button class="big" data-moved="${esc(lanes[0])}">${icon('check')} I moved it</button>`
      : lanes.map(l => `<button class="big" data-moved="${esc(l)}">${icon('check')} Moved to ${esc(l)}</button>`).join('')}${extra}` });
};

// Collect: the tester's name goes in the Tester cell of the story's row (the one sheet write outside /report).
const claimStory = (s) => {
  const o = s.owner, me = overview.tester ?? 'you', where = `sheet row ${esc(o.row)} of '${esc(o.tab)}'`;
  return ask(o.state === 'other' ? {
    title: `Take over ${s.key} from ${o.tester}?`,
    body: `<p>The Tester cell of ${where} says <b>${esc(o.tester)}</b>. Collect replaces it with <b>${esc(me)}</b>.</p><p class="small muted">Only do this when you agreed it with ${esc(o.tester)}. Nothing else in the sheet changes, and nothing goes to Jira.</p>`,
    ok: `Take over from ${o.tester}`, okIcon: 'user', danger: true,
  } : {
    title: `Put your name on ${s.key}?`,
    body: `<p>Writes <b>${esc(me)}</b> in the empty Tester cell of ${where}, so no one else picks it up.</p><p class="small muted">Nothing else in the sheet changes, and nothing goes to Jira.</p>`,
    ok: 'Collect', okIcon: 'user',
  }).then(async (yes) => {
    if (!yes) return;
    try { await api(`/api/stories/${s.key}/claim`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expected: o.tester }) }); sideTab = 'activity'; await refresh(); } catch (e) { alert(e.message); }
  });
};

// Moves the story folder to test-cases/.archive/: into the inbox's Archived group, restorable from there.
const archiveStory = (key) => ask({
  title: `Archive ${key}?`,
  body: `<p>It leaves your inbox. Its test plan, results and report stay in <code>test-cases/.archive/${esc(key)}</code>, and the inbox's Archived group can restore it.</p><p class="small muted">Nothing changes in Jira or the sheet.</p>`,
  ok: 'Archive', okIcon: 'inbox',
}).then(async (yes) => {
  if (!yes) return;
  try { await api(`/api/stories/${key}/archive`, { method: 'POST' }); location.hash = '#/'; await refresh(); } catch (e) { alert(e.message); }
});

const markMoved = async (what) => {
  const undo = what === 'undo';
  try {
    await api(`/api/stories/${story.key}/moved`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(undo ? { undo: true } : { lane: what }) });
    await refresh();
  } catch (e) { alert(e.message); }
};

const skipReport = async (step) => {
  if (step === 'ask' || step === 'cancel') { skipFor = step === 'ask' ? story.key : null; if (view !== 'overview') location.hash = `#/${story.key}`; else renderDetail(); return; }
  const reason = $('skip-reason')?.value.trim() ?? '';
  if (step === 'confirm' && !reason) { $('skip-reason').focus(); return; }
  try {
    story = { ...story, ...await api(`/api/stories/${story.key}/skip-report`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(step === 'undo' ? { undo: true } : { reason }) }) };
    skipFor = null;
    await refresh();
  } catch (e) { alert(e.message); }
};

const noRetest = async (step) => {
  if (step === 'ask' || step === 'cancel') { noRetestFor = step === 'ask' ? story.key : null; renderDetail(); return; }
  try {
    await api(`/api/stories/${story.key}/no-retest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(step === 'undo' ? { undo: true } : { reason: $('noretest-reason')?.value.trim() ?? '' }) });
    noRetestFor = null;
    await refresh();
  } catch (e) { alert(e.message); }
};

// --- Right: the ticket's context. On the overview four tabs; the other screens bring their own panel ---

const renderSide = () => {
  document.body.classList.toggle('wide-side', view === 'run');
  if (!story || story.notCollected) { sideEl.innerHTML = ''; return; }
  if (view === 'run') return renderRunSide();
  if (view === 'manual') return renderManualSide();
  if (view === 'report') return renderReportSide();
  const running = isRunning(story.key);
  sideTab = sideTab ?? (running ? 'activity' : 'ticket');
  const tabs = [['ticket', 'Ticket', false], ['plan', 'Test plan', Boolean(story.manualOpen)], ['files', 'Files', false], ['activity', 'Activity', running]];
  // Rebuilt on every change: keep the scroll position while the story and tab stay the same.
  const at = `${story.key}/${sideTab}`;
  const scrollTop = sideEl.dataset.view === at ? sideEl.querySelector('.pane-scroll')?.scrollTop ?? 0 : 0;
  sideEl.dataset.view = at;
  sideEl.innerHTML = `
    <nav class="tabs" role="tablist" aria-label="Ticket context">${tabs.map(([id, label, dot]) => `<button role="tab" aria-selected="${sideTab === id}" data-tab="${id}" class="${sideTab === id ? 'on' : ''}">${esc(label)}${dot ? '<span class="tab-dot" aria-label="needs attention"></span>' : ''}</button>`).join('')}</nav>
    <div class="pane-scroll"><div class="side-body" id="side-body"></div></div>`;
  sideEl.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sideTab = b.dataset.tab; renderSide(); });
  ({ ticket: sideTicket, plan: sidePlan, files: sideFiles, activity: sideActivity })[sideTab]($('side-body'));
  sideEl.querySelectorAll('[data-fold-id]').forEach(d => d.ontoggle = () => { d.open ? openFolds.add(d.dataset.foldId) : openFolds.delete(d.dataset.foldId); });
  if (sideTab !== 'activity') sideEl.querySelector('.pane-scroll').scrollTop = scrollTop;
};

const sideTicket = (el) => {
  const c = story.cases, src = story.source ?? {};
  const e2e = c?.cases?.filter(k => k.automation === 'e2e').length ?? 0;
  const accounts = [...new Set((c?.cases ?? []).map(k => k.testData?.credential).filter(Boolean))];
  const acs = c?.story?.acceptanceCriteria ?? src.acceptanceCriteria ?? [];
  el.innerHTML = `
    <section>
      <h3 class="eyebrow">Setup</h3>
      <dl class="kv">
        <dt>Tester</dt><dd>${esc(c?.session?.tester ?? overview.tester ?? '')}</dd>
        <dt>Domain</dt><dd>${esc(c?.session?.topic ?? overview.session?.topic ?? '')}</dd>
        ${c ? `<dt>Cases</dt><dd>${e2e} automated · ${c.cases.length - e2e} by hand</dd>
        <dt>Test file</dt><dd>${story.testFile ? `<code>${esc(story.testFile)}</code>` : '<span class="muted">Written by the first run</span>'}</dd>
        <dt>Accounts</dt><dd>${accounts.length ? accounts.map(a => `<code>${esc(a)}</code>`).join(', ') : 'None needed · QA access only'}</dd>
        <dt>Prepared</dt><dd>${esc(fmt(c.preparedAt))}</dd>` : '<dt>Plan</dt><dd class="muted">Not prepared yet</dd>'}
        <dt>Collected</dt><dd>${esc(src.collectedAt ? fmt(src.collectedAt) : '')}${src.lane ?? src.status ? ` · ${esc(src.lane ?? src.status)} then` : ''}</dd>
      </dl>
    </section>
    <section>
      <h3 class="eyebrow">Acceptance criteria</h3>
      ${acs.length ? `<ol class="ac-list">${acs.map(a => `<li><span class="ac-id">${esc(a.id)}</span><div><p>${esc(a.text)}</p>${c ? `<span class="cover">${esc((c.coverage?.[a.id] ?? []).map(short).join(', ') || 'not covered')}</span>` : ''}</div></li>`).join('')}</ol>` : '<p class="small muted">None found.</p>'}
    </section>
    <section>
      <h3 class="eyebrow">Attachments</h3>
      ${attachmentsSection()}
    </section>
    <section>
      ${c?.decisions?.length ? fold('decisions', 'Decisions', `<ul class="plain">${c.decisions.map(d => `<li><b>${esc(d.question)}</b><br>${esc(d.answer)}</li>`).join('')}</ul>`, c.decisions.length) : ''}
      ${story.sourceText ? fold('source', 'Jira story and sheet row', `<div class="md">${markdown(story.sourceText)}</div>`) : ''}
    </section>`;
  el.querySelectorAll('[data-action]').forEach(b => b.onclick = () => runAction(b.dataset.action));
};

const sidePlan = (el) => {
  const c = story.cases;
  if (!c) { el.innerHTML = '<p class="small muted">No test plan yet. Prepare writes one from the story.</p>'; return; }
  el.innerHTML = `<ol class="case-list">${c.cases.map(k => {
    const state = caseState(k), own = resultOf(k)?.manual ?? resultOf(k)?.verdict, run = runOf(k);
    const tag = own ? statePill(own.result) : run ? `<span class="pill ${CASE_CLS[run.status] ?? ''}">${esc(run.status)}</span>` : '';
    return `<li>
      <div class="case-head"><span class="case-id">${esc(short(k.id))}</span><span class="case-title">${esc(k.title)}</span>
        <span class="case-tags">${k.automation === 'e2e' ? '<span class="pill info">Automated</span>' : '<span class="pill hand">By hand</span>'}${tag}${k.acRefs?.length ? `<span class="small faint mono">${esc(k.acRefs.join(' · '))}</span>` : ''}</span></div>
      <dl class="case-detail">
        ${k.preconditions?.length ? `<dt>Given</dt><dd>${esc(k.preconditions.join('; '))}</dd>` : ''}
        ${k.steps?.length ? `<dt>Steps</dt><dd>${k.steps.length > 1 ? `<ol class="steps">${k.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : esc(k.steps[0])}</dd>` : ''}
        ${k.expected?.length ? `<dt>Expect</dt><dd>${esc(k.expected.join('; '))}</dd>` : ''}
        ${k.manualReason ? `<dt>Why</dt><dd>${esc(k.manualReason)}</dd>` : ''}
      </dl>
      ${k.automation === 'e2e' || manualDrafts.has(k.id) ? manualBlock(k) : story.owner?.state === 'other' ? '' : `<div class="case-actions buttons"><a class="button" href="#/${esc(story.key)}/manual/${esc(short(k.id))}">${icon('hand')} ${state === 'open' ? 'Test by hand' : 'Test again'}</a>${own?.note ? `<span class="small muted">${esc(own.note.length > 80 ? `${own.note.slice(0, 80)}…` : own.note)}</span>` : ''}</div>`}
      ${proofLine(k)}
    </li>`;
  }).join('')}</ol>`;
  el.querySelectorAll('.manual[data-case]').forEach(bindManual);
  el.querySelectorAll('[data-proof]').forEach(bindProof);
};

const sideFiles = (el) => {
  el.innerHTML = `<section><h3 class="eyebrow">Attachments</h3>${attachmentsSection()}</section>
    <section><h3 class="eyebrow">Test file</h3>${story.testFile ? `<p class="small" style="margin:0"><code>${esc(story.testFile)}</code> · run on the QA environment</p>` : '<p class="small muted" style="margin:0">Written by the first run.</p>'}</section>`;
  el.querySelectorAll('[data-action]').forEach(b => b.onclick = () => runAction(b.dataset.action));
};

// report.md, split into what it would post: "## Jira: …" sections, the "## Sheet" table, and the
// rest (intro, reminders), which is never posted.
// A report.md can hold several rounds, each ending in "## Posted": only the current one is shown,
// the open draft after the last Posted, or else the round that Posted closed.
const currentRound = (parts) => {
  const ends = parts.map((p, i) => /^Posted\b/.test(p) ? i : -1).filter(i => i >= 0);
  if (!ends.length) return parts;
  const last = ends.at(-1), after = parts.slice(last + 1);
  if (after.some(p => /^(Jira|Sheet)\b/.test(p))) return after;
  return parts.slice((ends.at(-2) ?? -1) + 1, last + 1);
};
// "1. question" items, each with the lines that follow it.
const listItems = (body) => body.split('\n').reduce((items, l) => {
  if (/^\d+\.\s/.test(l) || (/^[-*]\s/.test(l) && !items.length)) items.push(l.replace(/^(\d+\.|[-*])\s+/, ''));
  else if (items.length) items[items.length - 1] += `\n${l.replace(/^ {2,3}/, '')}`;
  return items;
}, []).map(q => q.trim()).filter(Boolean);

const parseReport = (md) => {
  const all = md.split(/^## /m);
  const intro = all.shift().replace(/^# .*\n/, '').trim();
  const parts = currentRound(all);
  const jira = [], notes = intro && parts === all ? [intro] : []; let sheet = null, posted = null, applied = null, questions = [];
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const head = (nl < 0 ? part : part.slice(0, nl)).trim(), body = nl < 0 ? '' : part.slice(nl + 1).trim();
    if (/^(Open )?questions\b/i.test(head)) {
      const json = body.match(/```(?:json)?\s*([\s\S]*?)```/)?.[1];
      try { questions = json ? JSON.parse(json) : []; } catch { questions = []; }
      if (!Array.isArray(questions) || !questions.length) { questions = listItems(body); if (!questions.length && body) questions = [body]; }
      continue;
    }
    // A post's heading, as the server reads it (JIRA_POST): "Jira status" and such are notes.
    if (/^Jira(?::|\s*$|\s+(?:drafts?|comment|bug)\b)/i.test(head)) {
      const kind = /\bbug\b/i.test(head) ? 'bug' : /comment/i.test(head) ? 'comment' : 'other';
      const meta = head.replace(/^Jira:?\s*/, '').replace(/^(new )?bug,?\s*/i, '').replace(/^comment\s*/i, '');
      // A Bug is titled by its summary, which then isn't repeated in the body.
      const summary = kind === 'bug' ? body.match(/^\*\*Summary:\*\*\s*(.+)$/m)?.[1] : null;
      // raw: the section's text exactly as in report.md, which an edit replaces.
      jira.push({ kind, meta, title: summary ?? null, body: summary ? body.replace(/^\*\*Summary:\*\*.*\n+/m, '') : body, raw: body });
    }
    else if (/^Sheet\b/.test(head)) { sheet = parseSheet(body); if (sheet.rest) notes.push(sheet.rest); }
    else if (/^Posted\b/.test(head)) posted = body;
    else if (/^Feedback applied\b/.test(head)) applied = body;
    else notes.push(`## ${head}\n${body}`);
  }
  // Bugs are posted before the comment that refers to them (report, section 5).
  jira.sort((a, b) => (a.kind === 'bug' ? 0 : 1) - (b.kind === 'bug' ? 0 : 1));
  return { jira, sheet, posted, notes, applied, questions };
};
// A change that replaces a value: not an empty cell, a placeholder state, or a note added below the old text.
const PLACEHOLDER = /^\(?(empty|leeg)?\)?$|^(not started|in progress)$/i;
const overwrites = (from, to) => to !== null && !PLACEHOLDER.test((from ?? '').trim()) && !String(to).replace(/<br>/gi, '\n').startsWith(String(from).trim());
// A note added below the existing text: what's added, or null when the change is something else.
const appended = (from, to) => {
  const f = String(from ?? '').trim(), t = String(to ?? '').replace(/<br\s*\/?>/gi, '\n');
  return f && !PLACEHOLDER.test(f) && t.startsWith(f) && t.length > f.length ? t.slice(f.length).trim() : null;
};
const COLUMN = { 'Tester': 'I', 'Test result': 'J', 'Test date': 'K', 'Comment / bug key': 'L' };
const parseSheet = (body) => {
  const lines = body.split('\n');
  const at = lines.findIndex(l => /^\| Tab \| Row \|/.test(l));
  if (at < 0) return { rows: [], rest: body };
  const split = (l) => l.split('|').slice(1, -1).map(c => c.trim());
  const head = split(lines[at]);
  let i = at + 2; const rows = [];
  for (; i < lines.length && lines[i].startsWith('|'); i++) {
    const c = split(lines[i]);
    // The draft may annotate the row ("183 (key MAK-68 checked, not moved)"): a cell address takes only its number.
    const rowNo = c[1].match(/^\d+/)?.[0] ?? c[1];
    // line and raw: the row and each cell exactly as in report.md, for the tester's edits.
    rows.push({ tab: c[0], row: c[1], line: lines[i], cells: head.slice(2).map((h, j) => {
      const raw = c[j + 2] ?? '';
      // Whatever the draft calls it, permission is only given here, at approval.
      const clean = raw.replace(/\((?:needs |no )?permission[^)]*\)/gi, '').trim();
      const [from, to] = clean.includes('→') ? clean.split(/\s*→\s*/, 2) : [clean, null];
      return { column: h, cell: COLUMN[h] ? `${COLUMN[h]}${rowNo}` : null, from, to, raw, needs: overwrites(from, to) || /needs permission/i.test(raw) };
    }) });
  }
  return { rows, rest: [...lines.slice(0, at), ...lines.slice(i)].join('\n').trim() };
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

let reportEditing = null;

// Saves the open edit into report.md: a Jira post's whole text, or one cell's new value, which goes
// back into its table row. The server only replaces text that is still in the draft unchanged.
const saveEdit = async (r, id) => {
  const value = $('report-edit')?.value ?? '';
  let old, text;
  if (id.startsWith('jira-')) {
    old = r.jira[Number(id.slice(5))].raw;
    text = value.trim();
  } else {
    const [ri, ci] = id.slice(5).split('-').map(Number);
    const row = r.sheet.rows[ri], c = row.cells[ci];
    const to = value.trim();
    if (!to || /[|\n]/.test(to)) { alert('A cell value can\'t be empty or hold a "|"'); return; }
    const at = c.raw.lastIndexOf(c.to);
    const cells = row.line.split('|').slice(1, -1).map(x => x.trim());
    cells[ci + 2] = c.raw.slice(0, at) + to + c.raw.slice(at + c.to.length);
    old = row.line;
    text = `| ${cells.join(' | ')} |`;
  }
  if (text === old) { reportEditing = null; redrawReport(); return; }
  try {
    story = { ...story, ...await api(`/api/stories/${story.key}/report-edit`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ old, text }) }) };
    reportEditing = null;
    redrawReport();
  } catch (e) { alert(e.message); }
};

// --- #/KEY/report: the draft as the document it posts, with feedback and what posting does alongside ---

const KIND = { bug: ['bug', 'New Bug'], comment: ['comment', 'Comment'], other: ['ticket', 'Jira'] };
const redrawReport = () => { renderDetail(); renderSide(); };
// What the report screen works from: the parsed draft and what it would write, or null without a draft.
const reportModel = () => {
  const rep = story.report, text = rep?.text;
  if (!text) return null;
  const r = parseReport(text);
  // A report blocked on questions has no Jira or Sheet section yet, but its questions still need answers.
  const blocked = !rep.draft && !rep.posted && !rep.skipped && r.questions.length > 0;
  if (!rep.draft && !blocked) return { rep, r, reviewable: false };
  const cells = r.sheet?.rows.flatMap(x => x.cells.filter(c => c.to !== null)) ?? [];
  const locked = story.owner?.state === 'other', busy = isRunning(story.key);
  return { rep, r, reviewable: true, cells, locked, busy, posted: rep.posted, open: r.questions.length, editable: !rep.posted && !busy && !locked };
};
const renderReportMain = () => {
  const m = reportModel(), rep = story.report;
  const head = topbar(`${crumbKey('Report')}${rep ? `<span class="small" style="margin-left:6px">${rep.posted ? 'Posted' : rep.draft ? 'Review report' : 'Draft'}</span>` : ''}`,
    rep?.at ? `<span>Drafted ${esc(fmtShort(rep.at))}</span>` : '');
  if (!m) {
    detailEl.innerHTML = `${head}<div class="main-body narrow"><h1 class="case-h1">No report yet</h1>
      <p class="note">Drafting one shows here exactly what would be posted, before anything is.</p>
      <div class="buttons">${story.next.action === 'report-draft' ? `<button class="primary big" data-action="report-draft">${icon('draft')} Draft report</button>` : `<a class="button big" href="#/${esc(story.key)}">Back to the ticket</a>`}</div></div>`;
    bindNext(detailEl);
    return;
  }
  if (!m.reviewable) {
    // A draft that posts nothing (no Jira post, no sheet cell that changes) has no Approve: it says why,
    // and what comes first. Results newer than the draft ask for a new one.
    detailEl.innerHTML = `${head}<div class="report-wrap"><article class="report-doc">${!rep.posted && !rep.skipped
      ? `<div class="alert alert-info">${icon('info')}<div><b>This draft posts nothing.</b> ${esc(rep.nothingToPost ?? 'It has no Jira post and changes no sheet cell.')}<p style="margin:6px 0 0"><b>Next:</b> ${esc(story.next.label)}</p></div></div>
        ${fold('draft', 'The draft', `<div class="md">${markdown(rep.text)}</div>`)}`
      : `<p class="note">A note, not a draft: nothing here would be posted.</p><div class="md">${markdown(rep.text)}</div>`}</article></div>`;
    return;
  }
  const { r, posted, open, editable } = m;
  const editing = editable && reportEditing?.key === story.key ? reportEditing.id : null;
  const answers = getAnswers();
  const bugs = r.jira.filter(j => j.kind === 'bug').length, comments = r.jira.length - bugs;
  const jiraWhat = [bugs && plural(bugs, 'Bug'), comments && plural(comments, 'comment')].filter(Boolean).join(' and ');
  const summary = [jiraWhat && `${jiraWhat} to Jira`, m.cells.length && `${plural(m.cells.length, 'cell')} in the sheet`].filter(Boolean).join(', and writes ');
  detailEl.innerHTML = `${head}
    <div class="report-wrap"><article class="report-doc" id="report-doc">
      <div class="doc-meta"><span>${posted ? 'What was posted' : 'Preview of what gets posted · edit any post or cell in place, or select text to comment'}</span><span>Drafted ${esc(fmt(rep.at))}</span></div>
      ${postOutcome(posted)}
      ${posted
        ? `<div class="alert alert-ok">${icon('check')}<div><b>Posted.</b> Jira and the sheet are updated.${r.posted ? `<div class="md posted-md">${markdown(r.posted)}</div>` : ''}</div></div>`
        : open ? `<div class="alert alert-warn">${icon('alert')}<div><b>${plural(open, 'open question')} before this can be posted.</b> Answer ${open > 1 ? 'them' : 'it'} below, then redraft: the draft can't be posted while questions are open.</div></div>`
        : `<div class="alert alert-info">${icon('review')}<div><b>Nothing is posted yet.</b> Approving ${summary ? `posts ${esc(summary)}` : 'posts nothing'}: exactly what is below.</div></div>`}
      ${open && !posted ? `<section><h3 class="post-group" style="margin-bottom:10px">Answer before posting</h3>
        <div class="report-questions questions-list">${r.questions.map((q, i) => questionCard(q, i, answers[qText(q)] ?? '')).join('')}</div></section>` : ''}
      ${r.applied && !posted ? `<details class="applied" open><summary>${icon('check')} Your feedback, applied</summary><div class="md">${markdown(r.applied)}</div></details>` : ''}
      ${r.jira.length ? `<h3 class="post-group">${posted ? 'Posted to Jira' : 'To Jira'}</h3>` : ''}
      ${r.jira.map((j, n) => `
        <article class="post" data-where="${esc(`Jira ${n + 1}: ${KIND[j.kind][1]}${j.title ? ` (${j.title})` : j.meta ? ` (${j.meta})` : ''}`)}">
          <header class="post-head"><span class="post-icon post-${j.kind}">${icon(KIND[j.kind][0])}</span>
            <div><div class="post-kind">${n + 1}. ${KIND[j.kind][1]}${j.title && j.meta ? ` · ${esc(j.meta)}` : ''}</div><div class="post-title">${esc(j.title ?? (j.meta ? j.meta[0].toUpperCase() + j.meta.slice(1) : KIND[j.kind][1]))}</div></div>
            ${editable && editing !== `jira-${n}` ? `<button class="edit-btn post-edit" data-edit="jira-${n}">Edit</button>` : ''}</header>
          ${editing === `jira-${n}`
            ? `<div class="post-editor"><textarea id="report-edit" data-edit="jira-${n}" rows="${Math.min(24, j.raw.split('\n').length + 2)}">${esc(j.raw)}</textarea>
              <p class="small muted">Markdown, posted as you leave it${j.kind === 'bug' ? '. The <code>**Summary:**</code> line is the Bug\'s title' : ''}.</p>
              <div class="buttons"><button class="primary" data-save="jira-${n}">${icon('check')} Save</button><button data-cancel>Cancel</button></div></div>`
            : `<div class="md post-body">${markdown(j.body)}</div>`}
        </article>`).join('')}
      ${r.sheet?.rows.length ? `<h3 class="post-group">${posted ? 'Written to the sheet' : 'To the sheet'}</h3>
        ${r.sheet.rows.map((row, ri) => `
          <article class="post" data-where="${esc(`Sheet: ${row.tab} row ${row.row}`)}">
            <header class="post-head"><span class="post-icon">${icon('table')}</span><div><div class="post-kind">${esc(row.tab)}</div><div class="post-title">Row ${esc(row.row)}</div></div></header>
            <div class="cells">${row.cells.map((c, ci) => `
              <div class="cell-row ${c.to === null ? 'same' : ''}" data-where="${esc(`Sheet row ${row.row}, ${c.column}`)}">
                <span class="cell-col">${esc(c.column)}</span>
                <span class="cell-val">${editing === `cell-${ri}-${ci}`
                  ? `<input type="text" id="report-edit" class="cell-editor" data-edit="cell-${ri}-${ci}" value="${esc(c.to)}">
                    <span class="buttons"><button class="primary" data-save="cell-${ri}-${ci}">${icon('check')} Save</button><button data-cancel>Cancel</button></span>`
                  : c.to === null
                  ? `<span>${esc(c.from || 'empty')} · stays</span>`
                  : appended(c.from, c.to)
                  ? `<span class="faint">${esc(c.from)}</span><span class="added">${icon('check')}<span>Adds a line: <b>${esc(appended(c.from, c.to))}</b></span></span>`
                  : `${c.from && !/^\(?empty\)?$/i.test(c.from) ? `<s>${esc(c.from)}</s> ${icon('back', 'flip')} ` : ''}<b>${esc(c.to)}</b>`}
                  ${editable && c.to !== null && editing !== `cell-${ri}-${ci}` ? `<button class="edit-btn cell-edit" data-edit="cell-${ri}-${ci}" title="Edit the new value">Edit</button>` : ''}
                  ${c.needs && !posted ? `<label class="perm"><input type="checkbox" value="${esc(c.cell)}"> Allow overwriting ${esc(c.cell)}</label>` : ''}</span>
              </div>`).join('')}</div>
          </article>`).join('')}` : ''}
      ${r.notes.length ? `<details class="notes" data-where="Notes (not posted)"><summary>Notes for you (not posted)</summary><div class="md">${markdown(r.notes.join('\n\n'))}</div></details>` : ''}
    </article></div>`;
  const doc = $('report-doc');
  const rq = doc.querySelector('.report-questions');
  if (rq) bindQuestions(rq, r.questions, getAnswers, setAnswers, () => {
    const all = getAnswers();
    const label = $('redraft-label');
    if (label) label.textContent = redraftLabel(r.questions.filter(q => all[qText(q)]?.trim()).length, getFeedback().length);
  });
  doc.querySelectorAll('[data-edit]:not(#report-edit)').forEach(b => b.onclick = () => { reportEditing = { key: story.key, id: b.dataset.edit }; redrawReport(); });
  doc.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => { reportEditing = null; redrawReport(); });
  doc.querySelectorAll('[data-save]').forEach(b => b.onclick = () => saveEdit(r, b.dataset.save));
  const editor = $('report-edit');
  if (editor) {
    editor.focus();
    // A cell is one line: Enter saves it, Escape cancels any edit.
    editor.onkeydown = (e) => {
      if (e.key === 'Escape') { reportEditing = null; redrawReport(); }
      else if (e.key === 'Enter' && editor.tagName === 'INPUT') { e.preventDefault(); saveEdit(r, editor.dataset.edit); }
    };
  }
  if (!posted) markFeedback(doc, getFeedback());
};

const renderReportSide = () => {
  const m = reportModel();
  sideEl.dataset.view = `${story.key}/report`;
  if (!m?.reviewable) {
    sideEl.innerHTML = `<div class="pane-scroll"><section class="side-section"><h2>Nothing to review</h2>
      <p class="small muted">${m ? 'This draft has nothing to post.' : 'No draft yet.'} ${esc(story.next.label ?? '')}</p>
      <a class="button" href="#/${esc(story.key)}">Back to the ticket</a></section></div>`;
    return;
  }
  const { r, posted, open, locked, busy } = m;
  const fb = getFeedback();
  const answers = getAnswers();
  const answered = r.questions.filter(q => answers[qText(q)]?.trim()).length;
  const state = story.results?.row?.sheetState, lane = MOVE_TO[state];
  // What posting does, one line per post; moving the ticket stays the tester's own step (context.md).
  const lines = [
    ...r.jira.map(j => `<li>${icon(KIND[j.kind][0])}<span>${j.kind === 'bug' ? `New Bug: ${esc(j.title ?? j.meta)}` : `${KIND[j.kind][1]} on <span class="mono">${esc(story.key)}</span> in Jira`}</span></li>`),
    ...(r.sheet?.rows ?? []).map(row => {
      const changed = row.cells.filter(c => c.to !== null);
      return `<li>${icon('table')}<span>Sheet row ${esc(row.row)}${changed.length ? `: ${changed.map(c => `${esc(c.column.toLowerCase())} <b>${esc(String(c.to).replace(/<br\s*\/?>/gi, ' '))}</b>`).join(', ')}` : ': no changes'}</span></li>`;
    }),
    ...(lane && jiraUrl(story.key) ? [`<li class="by-hand">${icon('hand')}<span>Then move <span class="mono">${esc(story.key)}</span> to <b>${esc(lane)}</b> in Jira yourself: the pipeline never moves tickets.</span></li>`] : []),
  ];
  const blockers = locked ? `<div class="alert alert-warn">${icon('alert')}<div><b>Not posted: this is ${esc(story.owner.tester)}'s story now.</b> The draft stays here for reference; archive the story to clear it from your inbox.</div></div>`
    : story.manualOpen ? `<div class="alert alert-warn">${icon('alert')}<div><b>${plural(story.manualOpen, 'manual case')} without a result.</b> Every case needs a result before the sheet and Jira are updated. <a href="#/${esc(story.key)}/manual">Test ${story.manualOpen > 1 ? 'them' : 'it'} by hand</a>, then redraft.</div></div>`
    : story.next.action === 'test' ? `<div class="alert alert-warn">${icon('alert')}<div><b>Not ready to post.</b> ${esc(story.next.label)}. This draft reports the old run; redraft after the tests.</div></div>` : '';
  const pending = fb.length + answered;
  sideEl.innerHTML = `<div class="pane-scroll">
    ${posted ? '' : `<section class="side-section">
      <div class="sec-head"><h2>Your feedback</h2><span>${fb.length ? `${fb.length} open` : ''}</span></div>
      ${fb.map((f, i) => `<div class="fb-card">
        <span class="fb-where">On: ${esc(f.where)}</span>
        ${f.quote ? `<blockquote>${esc(f.quote.length > 220 ? `${f.quote.slice(0, 220)}…` : f.quote)}</blockquote>` : ''}
        <span class="fb-comment">${esc(f.comment)}</span>
        <div class="buttons"><button class="ghost" data-fb-remove="${i}">Delete</button></div>
      </div>`).join('')}
      <label class="field-label">Add a note, or select text in the draft<textarea id="fb-note" rows="2" placeholder="What should change in the draft?" ${locked ? 'disabled' : ''}></textarea></label>
      <div class="buttons"><button id="fb-add" disabled>${icon('comment')} Add note</button></div>
      <button class="${pending ? 'primary' : ''} big" id="redraft" ${busy || locked ? 'disabled' : ''}>${icon('draft')} <span id="redraft-label">${redraftLabel(answered, fb.length)}</span></button>
    </section>`}
    <section class="side-section">
      <h2>${posted ? 'What posting did' : 'When you post'}</h2>
      <ul class="post-list">${lines.join('') || '<li><span></span><span class="muted">Nothing to post.</span></li>'}</ul>
      ${posted ? '' : blockers || `<div style="display:flex;flex-direction:column;gap:6px">
        ${m.cells.some(c => c.needs) ? '<p class="small muted" style="margin:0">A cell that already holds a value keeps it unless you allow overwriting it in the draft.</p>' : ''}
        <button class="${pending ? '' : 'primary'} big" id="approve" ${busy || open || reportEditing?.key === story.key ? 'disabled' : ''}>${icon('send')} Post to Jira and the sheet</button>
        ${open ? '<span class="post-note">Posting is possible once no questions are open.</span>' : reportEditing?.key === story.key ? '<span class="post-note">Save or cancel your edit first.</span>' : fb.length ? `<span class="post-note">${plural(fb.length, 'open note')} ${fb.length > 1 ? 'aren\'t' : 'isn\'t'} in this draft yet</span>` : ''}
      </div>`}
      ${posted && lane && jiraUrl(story.key) ? `<a class="button" href="#/${esc(story.key)}">Back to the ticket</a>` : ''}
    </section>
  </div>`;
  sideEl.querySelectorAll('[data-fb-remove]').forEach(b => b.onclick = () => { const list = getFeedback(); list.splice(Number(b.dataset.fbRemove), 1); setFeedback(list); redrawReport(); });
  const note = $('fb-note'), add = $('fb-add');
  if (note) {
    note.oninput = () => { add.disabled = !note.value.trim(); };
    note.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && note.value.trim()) add.click(); };
    add.onclick = () => { setFeedback([...getFeedback(), { where: 'The whole report', quote: '', comment: note.value.trim() }]); redrawReport(); };
  }
  const redraft = $('redraft');
  if (redraft) redraft.onclick = async () => {
    const all = getAnswers();
    const feedback = [
      ...r.questions.filter(q => all[qText(q)]?.trim()).map(q => ({ where: 'Open question', quote: qText(q), comment: all[qText(q)].trim() })),
      ...getFeedback(),
    ];
    await runAction('report-draft', { feedback });
    // Kept until the run starts: a refused start leaves comments and answers in place.
    if (isRunning(story.key)) { setFeedback([]); setAnswers({}); }
  };
  const approve = $('approve');
  if (approve) approve.onclick = () => {
    const permittedCells = [...detailEl.querySelectorAll('.perm input:checked')].map(i => i.value);
    const left = getFeedback().length;
    const items = [
      ...r.jira.map(j => `<li>${icon(KIND[j.kind][0])}<span><b>${KIND[j.kind][1]}</b> ${esc(j.title ?? j.meta)}</span></li>`),
      ...(r.sheet?.rows ?? []).map(row => `<li>${icon('table')}<span><b>Sheet row ${esc(row.row)}</b> ${esc(row.cells.filter(c => c.to !== null).map(c => c.column).join(', ') || 'no changes')}</span></li>`),
    ];
    ask({
      title: `Post the report for ${story.key}?`,
      body: `
        ${left ? `<div class="alert alert-warn">${icon('alert')}<div><b>${plural(left, 'note')} not applied.</b> Posting now posts the draft without ${left > 1 ? 'them' : 'it'}. Redraft first to apply ${left > 1 ? 'them' : 'it'}.</div></div>` : ''}
        <p>This posts exactly the draft you reviewed. Jira posts can't be taken back.</p>
        <ul class="confirm-list">${items.join('')}</ul>
        ${permittedCells.length ? `<p class="small">Overwriting allowed: ${permittedCells.map(c => `<code>${esc(c)}</code>`).join(', ')}</p>` : ''}
        ${lane ? `<p class="small muted">Afterwards, move the ticket to ${esc(lane)} in Jira yourself.</p>` : ''}`,
      ok: 'Post now', okIcon: 'send',
    }).then(yes => yes && runAction('report-post', { permittedCells }));
  };
};

// Marks each comment's quote in the part of the draft it was made on. A selection can span
// paragraphs and styles, so text is compared without whitespace and marked node by node.
const markFeedback = (el, list) => {
  for (const f of list) {
    if (!f.quote) continue;
    const where = [...el.querySelectorAll('[data-where]')].find(n => n.dataset.where === f.where);
    if (where) markText(where, f.quote, f.comment);
  }
};
const markText = (root, quote, comment) => {
  const want = quote.replace(/\s+/g, '');
  if (!want) return;
  const chars = []; let text = '';
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('label, button, .fb-mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    for (let i = 0; i < n.data.length; i++) if (!/\s/.test(n.data[i])) { text += n.data[i]; chars.push([n, i]); }
  }
  const at = text.indexOf(want);
  if (at < 0) return; // the draft changed since the comment
  const spans = new Map();
  for (const [n, i] of chars.slice(at, at + want.length)) {
    const sp = spans.get(n) ?? { from: i, to: i };
    sp.from = Math.min(sp.from, i); sp.to = Math.max(sp.to, i);
    spans.set(n, sp);
  }
  // Inner pieces are marked whole, spaces included, so the mark reads as one stretch.
  const nodes = [...spans.keys()], first = nodes[0], last = nodes.at(-1);
  for (const [n, { from, to }] of [...spans].reverse()) {
    const range = document.createRange();
    range.setStart(n, n === first ? from : 0); range.setEnd(n, n === last ? to + 1 : n.data.length);
    const mark = document.createElement('mark');
    mark.className = 'fb-mark'; mark.title = comment;
    range.surroundContents(mark);
  }
};

// --- Feedback on a draft: select text, comment, then redraft with the comments --------------

const redraftLabel = (answers, comments) => {
  const parts = [answers && plural(answers, 'answer'), comments && plural(comments, 'note')].filter(Boolean);
  return parts.length ? `Redraft with ${parts.join(' and ')}` : 'Redraft';
};
const ansKey = () => `report-answers:${story.key}`;
const getAnswers = () => { try { return JSON.parse(localStorage.getItem(ansKey())) ?? {}; } catch { return {}; } };
const setAnswers = (all) => { try { Object.values(all).some(v => v?.trim()) ? localStorage.setItem(ansKey(), JSON.stringify(all)) : localStorage.removeItem(ansKey()); } catch { /* storage unavailable */ } };

// What the last Approve & post did: running, posted, or stopped without posting (and why).
const postOutcome = (posted) => {
  const job = story.jobs.filter(j => j.action === 'report-post').at(-1);
  if (!job) return '';
  if (job.state === 'running') return `<div class="alert alert-info outcome">${icon('send')}<div><b>Posting…</b> This takes a minute or two. <button class="linkish" data-tab="activity">Watch it in Activity</button></div></div>`;
  // Only the attempt that belongs to the draft on screen: a later redraft starts over.
  if (story.report?.at && job.endedAt && story.report.at > job.endedAt && !posted) return '';
  const said = job.result ? `<details class="outcome-text"${posted ? '' : ' open'}><summary>What the run said</summary><div class="md">${markdown(job.result)}</div></details>` : '';
  if (posted) return `<div class="alert alert-ok outcome">${icon('check')}<div><b>Posted ${esc(fmt(job.endedAt))}.</b>${said}</div></div>`;
  return `<div class="alert alert-bad outcome">${icon('cross')}<div><b>Nothing was posted.</b> The run ${job.state === 'failed' ? 'failed or was stopped' : 'stopped without posting'} (${esc(fmt(job.endedAt))}). Nothing went to Jira or the sheet.${said}</div></div>`;
};

// Kept per story in this browser until the redraft starts.
const fbKey = () => `report-feedback:${story.key}`;
const getFeedback = () => { try { return JSON.parse(localStorage.getItem(fbKey())) ?? []; } catch { return []; } };
const setFeedback = (list) => { try { list.length ? localStorage.setItem(fbKey(), JSON.stringify(list)) : localStorage.removeItem(fbKey()); } catch { /* storage unavailable */ } };
// The Comment button that follows a selection inside a drafted post, and the popover it opens.
const fbButton = document.createElement('button');
fbButton.className = 'fb-float primary'; fbButton.hidden = true;
fbButton.innerHTML = `${icon('comment')} Add a note`;
const fbPop = document.createElement('div');
fbPop.className = 'fb-pop'; fbPop.hidden = true; fbPop.setAttribute('role', 'dialog'); fbPop.setAttribute('aria-label', 'Comment on the draft');
document.body.append(fbButton, fbPop);
let fbTarget = null;
const placeNear = (node, rect) => {
  node.hidden = false;
  const w = node.offsetWidth, h = node.offsetHeight;
  node.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - w - 8))}px`;
  node.style.top = `${rect.bottom + 8 + h > window.innerHeight ? Math.max(8, rect.top - h - 8) : rect.bottom + 8}px`;
};
document.addEventListener('selectionchange', () => {
  if (!fbPop.hidden) return;
  const sel = window.getSelection();
  const text = sel?.toString().trim();
  const node = sel?.anchorNode?.parentElement;
  const where = node?.closest('#report-doc [data-where]');
  if (!text || !where || !story?.report?.draft || story.report.posted) { fbButton.hidden = true; return; }
  fbTarget = { where: (node.closest('.cell-row[data-where]') ?? where).dataset.where, quote: text };
  placeNear(fbButton, sel.getRangeAt(0).getBoundingClientRect());
});
fbButton.onmousedown = (e) => e.preventDefault(); // keep the selection while clicking
fbButton.onclick = () => { const rect = fbButton.getBoundingClientRect(); fbButton.hidden = true; openFeedback(fbTarget, rect); };
const openFeedback = (target, rect) => {
  fbPop.innerHTML = `
    <div class="fb-where">${esc(target.where)}</div>
    ${target.quote ? `<blockquote>${esc(target.quote.length > 220 ? `${target.quote.slice(0, 220)}…` : target.quote)}</blockquote>` : ''}
    <textarea rows="3" aria-label="Your comment" placeholder="What should change here?"></textarea>
    <div class="buttons"><button class="primary" data-fb="add" disabled>${icon('check')} Add note</button><button data-fb="cancel">Cancel</button></div>`;
  placeNear(fbPop, rect);
  const area = fbPop.querySelector('textarea');
  const add = fbPop.querySelector('[data-fb="add"]');
  area.oninput = () => { add.disabled = !area.value.trim(); };
  area.onkeydown = (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && area.value.trim()) add.click(); if (e.key === 'Escape') closeFeedback(); };
  add.onclick = () => { setFeedback([...getFeedback(), { ...target, comment: area.value.trim() }]); closeFeedback(); window.getSelection()?.removeAllRanges(); redrawReport(); };
  fbPop.querySelector('[data-fb="cancel"]').onclick = closeFeedback;
  area.focus();
};
const closeFeedback = () => { fbPop.hidden = true; fbButton.hidden = true; };
document.addEventListener('mousedown', (e) => { if (!fbPop.hidden && !fbPop.contains(e.target)) closeFeedback(); });

// A job's log, replayed and then followed live. Only a run watched live refreshes the panes when it ends;
// a finished job replays its end too, and refreshing on that would reopen the stream, forever.
const streamJob = (job, log) => {
  stream?.close();
  stream = new EventSource(`/api/jobs/${job.id}/events`);
  const live = job.state === 'running';
  stream.onmessage = (m) => {
    const e = JSON.parse(m.data);
    log.appendChild(logLine(e));
    const scroller = log.closest('.pane-scroll'); if (scroller) scroller.scrollTop = scroller.scrollHeight;
    if (e.type === 'end') { stream.close(); if (live) refresh(); }
  };
  stream.onerror = () => stream.close();
};
const jobHead = (job) => `<div class="log-meta"><b style="color:var(--ink);font-weight:600">${esc(job.title)}</b>
  <span class="pill ${job.state === 'running' ? 'accent' : job.state === 'done' ? 'ok' : 'bad'}">${esc(job.state)}</span>
  <span>${esc(fmt(job.startedAt))}</span>
  ${job.state === 'running' ? `<button class="ghost" id="stop" style="height:28px">${icon('stop')} Stop</button>` : ''}</div>`;
const sideActivity = (el) => {
  const job = story.jobs.find(j => j.state === 'running') ?? story.jobs.at(-1);
  if (!job) { el.innerHTML = '<p class="small muted">No runs from the UI yet for this ticket.</p>'; return; }
  el.style.padding = '0';
  el.innerHTML = `${jobHead(job)}<div class="log" id="log"></div>`;
  streamJob(job, $('log'));
  const stop = $('stop');
  if (stop) stop.onclick = () => api(`/api/jobs/${job.id}/stop`, { method: 'POST' });
};

// #/KEY/run's panel: the log of the run, with a filter for problems and a copy of it all.
let onlyProblems = false;
const renderRunSide = () => {
  const job = runJob();
  sideEl.dataset.view = `${story.key}/run`;
  sideEl.innerHTML = `
    <div class="side-head"><h2>Log</h2><div class="buttons">
      <button id="log-problems" aria-pressed="${onlyProblems}">Only problems</button>
      <button id="log-copy" ${job ? '' : 'disabled'}>${icon('copy')} Copy</button></div></div>
    <div class="pane-scroll">${job ? `${jobHead(job)}<div class="log${onlyProblems ? ' only-problems' : ''}" id="log"></div>` : '<p class="small muted" style="padding:16px 20px">No run from the UI yet for this ticket.</p>'}</div>`;
  $('log-problems').onclick = () => { onlyProblems = !onlyProblems; $('log-problems').setAttribute('aria-pressed', String(onlyProblems)); $('log')?.classList.toggle('only-problems', onlyProblems); };
  if (!job) return;
  streamJob(job, $('log'));
  $('log-copy').onclick = async () => {
    const text = [...$('log').children].map(d => d.textContent.trim()).join('\n');
    try { await navigator.clipboard.writeText(text); $('log-copy').textContent = 'Copied'; } catch { /* clipboard unavailable */ }
  };
  const stop = $('stop');
  if (stop) stop.onclick = () => api(`/api/jobs/${job.id}/stop`, { method: 'POST' });
};

// #/KEY/manual's panel: the criteria this case covers, its saved result, the other manual cases, the keys.
const renderManualSide = () => {
  const k = currentCase();
  sideEl.dataset.view = `${story.key}/manual`;
  if (!k) { sideEl.innerHTML = ''; return; }
  const acs = (story.cases?.story?.acceptanceCriteria ?? story.source?.acceptanceCriteria ?? []).filter(a => k.acRefs?.includes(a.id));
  const done = resultOf(k)?.manual, proof = resultOf(k)?.proof;
  const list = manualCases();
  sideEl.innerHTML = `<div class="pane-scroll"><div class="side-body">
    <section><h3 class="eyebrow">Criteria for this case</h3>
      ${acs.length ? `<ol class="ac-list">${acs.map(a => `<li class="hl"><span class="ac-id">${esc(a.id)}</span><p>${esc(a.text)}</p></li>`).join('')}</ol>` : '<p class="small muted">The case names no criterion.</p>'}</section>
    ${done ? `<section><h3 class="eyebrow">Saved result · ${esc(fmt(done.at))}</h3>
      <div class="prev">${statePill(done.result)}${done.note ? `<span style="white-space:pre-wrap">${esc(done.note)}</span>` : ''}<span class="small faint">By ${esc(done.tester ?? 'you')}. Saving again replaces it.</span></div></section>` : ''}
    ${proof?.proposed && !done ? `<section><h3 class="eyebrow">Developer proof</h3>
      <div class="prev">${statePill(proof.proposed)}<span>${esc(proof.says)}</span><span class="small faint">${proofFiles(proof)} · not seen on QA yourself</span></div></section>` : ''}
    ${list.length > 1 ? `<section><h3 class="eyebrow">Manual cases</h3><nav class="case-nav">${list.map(x => {
      const own = resultOf(x)?.manual;
      return `<a href="#/${esc(story.key)}/manual/${esc(short(x.id))}" class="${x === k ? 'on' : ''}"${x === k ? ' aria-current="page"' : ''}><span class="case-id">${esc(short(x.id))}</span><span class="t">${esc(x.title)}</span>${own ? statePill(own.result) : '<span class="small faint">open</span>'}</a>`;
    }).join('')}</nav></section>` : ''}
    <section style="margin-top:auto"><h3 class="eyebrow">Keys</h3>
      <div class="keys"><span><b>P F B</b> verdict</span><span><b>${/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'}↵</b> next step</span><span><b>/</b> search</span><span><b>[ ]</b> inbox</span></div></section>
  </div></div>`;
};

const logLine = (e) => {
  const d = document.createElement('div');
  const [cls, text] = e.type === 'tool' ? ['tool', `${e.name}${e.detail ? `: ${e.detail}` : ''}`]
    : e.type === 'result' ? [e.isError ? 'err' : 'result', e.text]
    : e.type === 'stderr' ? ['err', e.text]
    : e.type === 'end' ? [e.state === 'done' ? 'result' : 'err', e.state === 'done' ? 'Finished' : 'Stopped or failed']
    : [e.type === 'text' ? 'text' : '', e.text ?? ''];
  d.className = cls;
  d.innerHTML = `<span class="t">${e.at ? esc(new Date(e.at).toLocaleTimeString('nl-NL')) : ''}</span><span>${esc(String(text).trim())}</span>`;
  return d;
};

const runAction = async (action, body = {}) => {
  try {
    await api(`/api/stories/${story.key}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    // A test run is followed on the Run screen, a post on the report; anything else in Activity.
    if (['test', 'rerun'].includes(action)) { if (view !== 'run') { location.hash = `#/${story.key}/run`; return; } }
    else if (action !== 'report-post') { sideTab = 'activity'; if (view !== 'overview') { location.hash = `#/${story.key}`; return; } }
    await refresh();
  } catch (e) { alert(e.message); }
};

// A small Markdown renderer for report.md and source.md: headings, lists, tables, code, bold.
const inline = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
const markdown = (md) => {
  const lines = md.split('\n'); const out = []; let list = null;
  const closeList = () => { if (list) { out.push(`</${list}>`); list = null; } };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\|/.test(l) && /^\|[\s-:|]+\|$/.test(lines[i + 1] ?? '')) {
      closeList();
      const row = (r, tag) => `<tr>${r.split('|').slice(1, -1).map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;
      let html = `<div class="table-wrap"><table><thead>${row(l, 'th')}</thead><tbody>`; i += 2;
      while (i < lines.length && /^\|/.test(lines[i])) { html += row(lines[i], 'td'); i++; }
      out.push(html + '</tbody></table></div>'); i--; continue;
    }
    let m;
    // One level down: the story title is the page's only h1.
    if ((m = l.match(/^(#{1,4}) (.*)/))) { closeList(); const h = Math.min(m[1].length + 1, 5); out.push(`<h${h}>${inline(m[2])}</h${h}>`); }
    else if ((m = l.match(/^\s*[-*] (.*)/))) { if (list !== 'ul') { closeList(); out.push('<ul>'); list = 'ul'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = l.match(/^\s*\d+\. (.*)/))) { if (list !== 'ol') { closeList(); out.push('<ol>'); list = 'ol'; } out.push(`<li>${inline(m[1])}</li>`); }
    else if (!l.trim()) closeList();
    else { closeList(); out.push(`<p>${inline(l)}</p>`); }
  }
  closeList();
  return out.join('\n');
};

// --- Routing: #/ is the inbox, #/MAK-123 a ticket, and /run, /manual[/TC01], /report its screens ---

const loadOverview = async () => { overview = await api('/api/overview'); renderNotice(); renderFooter(); };
const loadStory = async (key) => {
  if (!key) { story = null; return; }
  try { story = await api(`/api/stories/${key}`); } catch {
    // On the move list but never collected here: a details page from the Jira check alone.
    const move = overview.jira?.toMove?.find(m => m.key === key);
    story = move ? { key, notCollected: true, move, jobs: [] } : null;
  }
};
const render = () => {
  document.body.classList.toggle('has-story', Boolean(story) && !story.notCollected);
  document.body.classList.toggle('story-view', Boolean(story));
  renderInbox(); renderDetail(); renderSide();
};
const parseHash = () => {
  const [key, screen, id] = location.hash.replace(/^#\/?/, '').split('/');
  return { key: key || null, view: ['run', 'manual', 'report'].includes(screen) ? screen : 'overview', caseId: screen === 'manual' ? decodeURIComponent(id ?? '') || null : null };
};
const route = async () => {
  const h = parseHash();
  if (h.key !== story?.key) { sideTab = null; manualDrafts.clear(); skipFor = null; noRetestFor = null; }
  view = h.view; viewCase = h.caseId;
  if (!overview) await loadOverview();
  await loadStory(h.key);
  render();
};
const refresh = async () => { await loadOverview(); await loadStory(story?.key); render(); };
window.addEventListener('hashchange', route);
// Keep the panes current while jobs run; leave a streaming log alone.
setInterval(async () => {
  if (document.hidden) return;
  const before = JSON.stringify(overview?.jobs);
  await loadOverview();
  const streaming = view === 'run' || (view === 'overview' && sideTab === 'activity');
  if (JSON.stringify(overview.jobs) !== before) { if (streaming) renderInbox(); else { await loadStory(story?.key); render(); } }
}, 5000);

// Keys: / searches the inbox, [ and ] fold it to the rail and back; the manual runner adds its own.
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const typing = Boolean(e.target.closest?.('input, textarea, select, [contenteditable="true"]'));
  if (view === 'manual' && story?.cases && runnerKey(e, typing)) return;
  if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === '/') { e.preventDefault(); if (collapsed) setCollapsed(false); $('search')?.focus(); }
  else if (e.key === '[' && !collapsed) setCollapsed(true);
  else if (e.key === ']' && collapsed) setCollapsed(false);
});
route();
