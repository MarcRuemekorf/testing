// Testing UI in three panes: the inbox of collected stories (left), the selected story's
// context, configuration and test actions (middle), and its results with the suggested next
// step (right). Actions run the pipeline's skills through the local server.
const $ = (id) => document.getElementById(id);
const inboxEl = $('inbox'), detailEl = $('detail'), sideEl = $('side'), noticeEl = $('notice');

let overview = null;
let story = null;
let sideTab = null;
let stream = null;
const filter = { scope: 'all', q: '' };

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
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v8a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2z"/><path d="M14 6v12" stroke-dasharray="2 2"/>',
  table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 10h18"/><path d="M3 15h18"/><path d="M9 4v16"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/>',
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

const STAGES = {
  collected: { label: 'Collected', cls: '' },
  prepared: { label: 'Prepared', cls: 'info' },
  tested: { label: 'Tested', cls: 'warn' },
  drafted: { label: 'Report drafted', cls: 'accent' },
  reported: { label: 'Reported', cls: 'ok' },
};
const STATE_CLS = { Passed: 'ok', 'Passed with remarks': 'ok', Failed: 'bad', Blocked: 'warn', 'Not testable': 'warn' };
const RANK = { failed: 0, blocked: 1, flaky: 2, passed: 3, 'not-automated': 4, skipped: 5 };
const CASE_CLS = { passed: 'ok', failed: 'bad', blocked: 'warn', flaky: 'warn' };
// The tester moves the ticket in Jira by hand once the result is recorded (context.md).
const MOVE_TO = { Passed: 'Next version', 'Passed with remarks': 'Next version', Failed: 'More Work Required', Blocked: 'More Work Required' };
const stagePill = (s) => `<span class="stage stage-${esc(s)}"><i aria-hidden="true"></i>${esc(STAGES[s]?.label ?? s)}</span>`;
const statePill = (s) => s ? `<span class="pill ${STATE_CLS[s] ?? ''}">${esc(s)}</span>` : '';
const isRunning = (key) => overview?.jobs.some(j => j.state === 'running' && (j.keys ?? [j.key]).includes(key));
const jiraUrl = (key) => overview?.jiraSite ? `${overview.jiraSite}/browse/${key}` : null;

// --- Notification bar, running jobs and settings ---------------------------------------

const QA_JOB = 'QA-ACCESS';
const renderNotice = () => {
  const qa = overview.qaAccess;
  const renewing = overview.jobs.find(j => j.key === QA_JOB && j.state === 'running');
  const failed = overview.jobs.filter(j => j.key === QA_JOB).at(-1);
  if (qa.valid && !renewing) { noticeEl.hidden = true; return; }
  noticeEl.hidden = false;
  noticeEl.classList.toggle('busy', Boolean(renewing));
  noticeEl.innerHTML = renewing
    ? `${icon('info')}<span>Renewing QA access: sign in to Cloudflare (and the admin) in the Chromium window that opened.</span>`
    : `${icon('alert')}<span>${qa.saved ? `QA access expired ${esc(fmt(qa.expires))}.` : 'No QA access saved.'} Tests can't run until it is renewed.${failed?.state === 'failed' ? ' The last renewal didn\'t finish.' : ''}</span>
       <button id="renew" class="link">Renew QA access</button>`;
  const renew = $('renew');
  if (renew) renew.onclick = async () => {
    try { await api('/api/qa-access', { method: 'POST' }); await refresh(); } catch (e) { alert(e.message); }
  };
};

const renderFooter = () => {
  const running = overview.jobs.filter(j => j.state === 'running' && j.key !== QA_JOB).length;
  $('running').textContent = running ? `${running} running` : '';
  const n = filterCount();
  $('filters-count').textContent = n ? String(n) : '';
  $('filters-count').hidden = !n;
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
      ${settingRow('layers', 'Session', session
        ? `${esc(session.topic)} <span class="muted">· ${session.stories.length} stories · started ${esc(fmt(session.startedAt))}</span>`
        : '<span class="muted">No session</span>')}
    </ul>
    <h3 class="settings-group">Connections</h3>
    <ul class="settings-list">
      ${settingRow('shield', 'QA access',
        qa.valid ? `Valid until ${esc(fmt(qa.expires))}` : qa.saved ? `Expired ${esc(fmt(qa.expires))}` : 'Not saved',
        qa.valid ? '<span class="pill ok">Valid</span>' : '<button id="settings-renew" class="small-btn">Renew</button>')}
      ${settingRow('ticket', 'Jira', overview.jiraSite ? `<a class="ext" href="${esc(overview.jiraSite)}" target="_blank" rel="noopener">${esc(host(overview.jiraSite))}${icon('external')}</a>` : '<span class="muted">Not set</span>')}
      ${settingRow('table', 'Google Sheet', overview.sheet ? `<a class="ext" href="${esc(overview.sheet)}" target="_blank" rel="noopener">Open the test plan${icon('external')}</a>` : '<span class="muted">Not set</span>')}
    </ul>
    <p class="settings-note">${icon('info')}<span>To switch tester run <code>/setup</code>, to start a session run <code>/collect</code>, both in Claude Code.</span></p>`;
  const renew = $('settings-renew');
  if (renew) renew.onclick = async () => {
    try { await api('/api/qa-access', { method: 'POST' }); settings.close(); await refresh(); } catch (e) { alert(e.message); }
  };
};
$('settings-open').onclick = () => { renderSettings(); settings.showModal(); };

// --- Left: inbox ------------------------------------------------------------------------

const GROUPS = [
  { id: 'act', title: 'Needs you', match: s => s.next.action && s.stage !== 'collected' },
  { id: 'prepare', title: 'To prepare', match: s => s.stage === 'collected' },
  { id: 'stuck', title: 'Nothing to run', match: s => !s.next.action && ['prepared', 'tested'].includes(s.stage) },
  { id: 'done', title: 'Reported', match: s => s.stage === 'reported' },
];
const ORDER = { drafted: 0, tested: 1, prepared: 2 };
const selected = new Set();

// Filters are a per-viewer convenience, kept in this browser only.
const FILTERS = {
  stage: { label: 'Stage', values: ['collected', 'prepared', 'tested', 'drafted', 'reported'], name: v => STAGES[v].label, of: s => s.stage },
  result: { label: 'Sheet result', values: ['Passed', 'Passed with remarks', 'Failed', 'Blocked', 'Not testable', 'none'], name: v => v === 'none' ? 'No result yet' : v, of: s => s.rowState ?? 'none' },
  tier: { label: 'Priority', values: ['P0', 'P1', 'P2', 'P3', 'none'], name: v => v === 'none' ? 'No tier' : v, of: s => s.tier ?? 'none' },
};
const loadFilters = () => { try { return JSON.parse(localStorage.getItem('inbox-filters')) ?? {}; } catch { return {}; } };
const activeFilters = loadFilters();
const saveFilters = () => { try { localStorage.setItem('inbox-filters', JSON.stringify(activeFilters)); } catch { /* storage unavailable */ } };
const filterCount = () => Object.values(activeFilters).reduce((n, v) => n + (v?.length ?? 0), 0);
const passesFilters = (s) => Object.entries(activeFilters).every(([k, vals]) => !vals?.length || vals.includes(FILTERS[k].of(s)));

const renderInbox = () => {
  const session = new Set(overview.session?.stories ?? []);
  const q = filter.q.toLowerCase();
  const list = overview.stories
    .filter(s => filter.scope === 'all' || session.has(s.key))
    .filter(passesFilters)
    .filter(s => !q || `${s.key} ${s.summary} ${s.topic ?? ''}`.toLowerCase().includes(q));
  const item = (s, selectable) => `
    <div class="item-wrap">
      ${selectable && !isRunning(s.key) ? `<input type="checkbox" class="pick" aria-label="Select ${esc(s.key)} to prepare" value="${esc(s.key)}" ${selected.has(s.key) ? 'checked' : ''}>` : ''}
      <a class="item ${story?.key === s.key ? 'on' : ''}" href="#/${esc(s.key)}">
        <div class="item-top">
          <span class="key">${esc(s.key)}</span>
          <span class="flags">${isRunning(s.key) ? '<span class="pill accent">Running</span>' : ''}${statePill(s.rowState)}</span>
        </div>
        <div class="desc">${esc(s.summary)}</div>
        <div class="item-foot">${stagePill(s.stage)}${s.tier ? `<span>${esc(s.tier)}</span>` : ''}${s.lane ? `<span>${esc(s.lane)}</span>` : ''}</div>
      </a>
    </div>`;
  const groups = GROUPS.map(g => {
    const items = list.filter(g.match).sort((a, b) => (ORDER[a.stage] ?? 9) - (ORDER[b.stage] ?? 9) || b.key.localeCompare(a.key, undefined, { numeric: true }));
    if (!items.length) return '';
    const preparable = g.id === 'prepare' ? items.filter(s => !isRunning(s.key)) : [];
    const picked = preparable.filter(s => selected.has(s.key)).map(s => s.key);
    const batch = g.id === 'prepare' && preparable.length
      ? `<button class="group-action" data-prepare="${esc((picked.length ? picked : preparable.map(s => s.key)).join(','))}">${picked.length ? `Prepare ${picked.length} selected` : `Prepare all ${preparable.length}`}</button>` : '';
    return `<section class="group group-${g.id}">
      <header class="group-head"><h3>${esc(g.title)} <span class="count">${items.length}</span></h3>${batch}</header>
      ${items.map(s => item(s, g.id === 'prepare')).join('')}
    </section>`;
  }).join('');
  const keepFocus = document.activeElement?.id === 'search';
  const nFilters = filterCount();
  inboxEl.innerHTML = `
    <div class="inbox-head">
      <div class="seg">
        <button data-scope="all" class="${filter.scope === 'all' ? 'on' : ''}">All (${overview.stories.length})</button>
        <button data-scope="session" class="${filter.scope === 'session' ? 'on' : ''}">Session (${session.size})</button>
      </div>
      <input type="search" id="search" placeholder="Search key or description" value="${esc(filter.q)}">
      ${nFilters ? `<div class="filter-note">${nFilters} filter${nFilters > 1 ? 's' : ''} on · ${list.length} shown <button class="linkish" id="clear-filters">Clear</button></div>` : ''}
    </div>
    <div class="pane-scroll">${groups || `<div class="placeholder">${overview.stories.length ? 'No stories match the filters.' : 'No stories. Start a session with /collect in Claude Code.'}</div>`}</div>`;
  inboxEl.querySelectorAll('[data-scope]').forEach(b => b.onclick = () => { filter.scope = b.dataset.scope; renderInbox(); });
  inboxEl.querySelectorAll('.pick').forEach(c => c.onchange = () => { c.checked ? selected.add(c.value) : selected.delete(c.value); renderInbox(); });
  inboxEl.querySelectorAll('[data-prepare]').forEach(b => b.onclick = () => prepareBatch(b.dataset.prepare.split(',')));
  const clear = $('clear-filters');
  if (clear) clear.onclick = () => { for (const k of Object.keys(activeFilters)) delete activeFilters[k]; saveFilters(); renderInbox(); renderFooter(); };
  const search = $('search');
  search.oninput = () => { filter.q = search.value; renderInbox(); };
  if (keepFocus) { search.focus(); search.setSelectionRange(search.value.length, search.value.length); }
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
    saveFilters(); renderFilters(); renderInbox(); renderFooter();
    filtersPanel.querySelector(`[data-filter="${c.dataset.filter}"][data-value="${CSS.escape(c.dataset.value)}"]`)?.focus();
  });
  $('filters-clear').onclick = () => { for (const k of Object.keys(activeFilters)) delete activeFilters[k]; saveFilters(); renderFilters(); renderInbox(); renderFooter(); };
  $('filters-done').onclick = () => toggleFilters(false);
};
const toggleFilters = (open = filtersPanel.hidden) => {
  filtersPanel.hidden = !open;
  $('filters-open').setAttribute('aria-expanded', String(open));
  if (open) renderFilters();
};
$('filters-open').onclick = () => toggleFilters();

// --- Middle: story context, configuration and test actions -------------------------------

const renderDetail = () => {
  if (!story) {
    // Empty state: what waits, and a way straight into the most urgent story.
    const by = (g) => overview.stories.filter(GROUPS.find(x => x.id === g).match);
    const act = by('act'), prep = by('prepare'), done = by('done');
    const first = act[0] ?? prep[0];
    detailEl.innerHTML = `
      <div class="empty"><div class="empty-inner">
        <div class="empty-art">${icon('inbox')}</div>
        <h1>${act.length ? `${act.length === 1 ? 'One story needs' : `${act.length} stories need`} you` : 'Nothing waiting on you'}</h1>
        <p>Pick a story in the inbox to see its plan, run its tests and report the result.</p>
        <div class="empty-stats">
          <div class="empty-stat ${act.length ? 'hot' : ''}"><b>${act.length}</b><span>Needs you</span></div>
          <div class="empty-stat"><b>${prep.length}</b><span>To prepare</span></div>
          <div class="empty-stat"><b>${done.length}</b><span>Reported</span></div>
        </div>
        ${first ? `<a class="button primary" href="#/${esc(first.key)}">${icon(act.length ? 'review' : 'prepare')} Open ${esc(first.key)}</a>` : ''}
      </div></div>`;
    return;
  }
  const src = story.source ?? {};
  const c = story.cases;
  const running = isRunning(story.key);
  const e2e = c?.cases?.filter(k => k.automation === 'e2e').length ?? 0;
  const accounts = [...new Set((c?.cases ?? []).map(k => k.testData?.credential).filter(Boolean))];
  const canRun = c && e2e > 0;
  const qaOk = overview.qaAccess.valid;
  const acs = c?.story?.acceptanceCriteria ?? src.acceptanceCriteria ?? [];
  const section = (title, body) => `<section class="section"><h2>${esc(title)}</h2>${body}</section>`;
  detailEl.innerHTML = `
    <a class="back" href="#/">${icon('back')} Stories</a>
    <section class="section story-title">
      <h1>${esc(story.key)} ${esc(src.summary ?? c?.story?.summary ?? '')}</h1>
      <div class="facts">
        ${stagePill(story.stage)}
        ${src.tier ? `<span>Tier ${esc(src.tier)}</span>` : ''}
        ${src.lane ?? src.status ? `<span>${esc(src.lane ?? src.status)} at collect</span>` : ''}
        ${src.type ? `<span>${esc(src.type)}</span>` : ''}
        ${src.sheetRows?.length ? `<span>Sheet row ${esc(src.sheetRows.join(', '))}</span>` : ''}
        ${jiraUrl(story.key) ? `<a href="${esc(jiraUrl(story.key))}" target="_blank" rel="noopener" class="ext">Open in Jira ${icon('external')}</a>` : ''}
      </div>
      <div class="actions">
        ${!c ? `<button class="primary" data-action="prepare" ${running ? 'disabled' : ''}>${icon('prepare')} Prepare test plan</button>` : ''}
        ${canRun ? `<button class="primary" data-action="test" ${running || !qaOk ? 'disabled' : ''}>${icon(story.results ? 'refresh' : 'play')} ${story.results ? 'Run tests again' : 'Run tests'}</button>` : ''}
        ${c ? `<button data-action="prepare" ${running ? 'disabled' : ''} title="Rewrites the plan from source.md; case ids and decisions are kept">${icon('prepare')} Prepare again</button>` : ''}
        ${running ? '<span class="pill accent">Running…</span>' : ''}
        <span class="hint">${!c ? 'Writes the test plan from the story. Questions it can\'t settle land under Open questions.'
          : !e2e ? 'No e2e cases in the plan: nothing to run.'
          : !qaOk ? 'Renew QA access first, from the bar at the top.'
          : c.openQuestions?.length ? `${c.openQuestions.length} open question(s): <code>/refine ${esc(story.key)}</code> in chat.`
          : `Runs <code>/test ${esc(story.key)}</code> through Claude Code.`}</span>
      </div>
    </section>

    ${c ? section('Configuration', `<dl class="kv">
        <dt>Session</dt><dd>${esc(c.session?.tester ?? '')} · ${esc(c.session?.topic ?? '')}</dd>
        <dt>Cases</dt><dd>${c.cases.length} (${e2e} e2e, ${c.cases.length - e2e} manual) · prepared ${esc(fmt(c.preparedAt))}</dd>
        <dt>Test file</dt><dd>${story.testFile ? `<code>${esc(story.testFile)}</code>` : '<span class="muted">not written yet (the first run writes it)</span>'}</dd>
        <dt>Accounts</dt><dd>${accounts.length ? accounts.map(a => `<code>${esc(a)}</code>`).join(', ') : '<span class="muted">no login (QA access only)</span>'}</dd>
        <dt>Collected</dt><dd>${esc(src.collectedAt ? fmt(src.collectedAt) : '')}</dd>
      </dl>`) : ''}

    ${section('Acceptance criteria', acs.length ? `<ol class="ac-list">${acs.map(a => `
      <li><span class="ac-id">${esc(a.id)}</span><div><p>${esc(a.text)}</p>${c ? `<span class="cover">${esc((c.coverage?.[a.id] ?? []).map(short).join(', ') || 'not covered')}</span>` : ''}</div></li>`).join('')}</ol>` : '<p class="muted">None found.</p>')}

    ${c ? section('Test plan', `<ol class="case-list">${c.cases.map(k => `
      <li>
        <div class="case-head"><span class="case-id">${esc(short(k.id))}</span><span class="case-title">${esc(k.title)}</span>${k.automation === 'e2e' ? '<span class="pill info">e2e</span>' : '<span class="pill">manual</span>'}</div>
        <dl class="case-detail">
          ${k.preconditions?.length ? `<dt>Given</dt><dd>${esc(k.preconditions.join('; '))}</dd>` : ''}
          ${k.steps?.length ? `<dt>Steps</dt><dd>${k.steps.length > 1 ? `<ol class="steps">${k.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>` : esc(k.steps[0])}</dd>` : ''}
          ${k.expected?.length ? `<dt>Expect</dt><dd>${esc(k.expected.join('; '))}</dd>` : ''}
          ${k.manualReason ? `<dt>Manual</dt><dd>${esc(k.manualReason)}</dd>` : ''}
          ${k.acRefs?.length ? `<dt>Covers</dt><dd>${esc(k.acRefs.join(', '))}</dd>` : ''}
        </dl>
      </li>`).join('')}</ol>`) : ''}

    ${c?.openQuestions?.length ? section('Open questions', `<ul class="plain">${c.openQuestions.map(q => `<li>${esc(q)}</li>`).join('')}</ul>`) : ''}
    ${c?.decisions?.length ? section('Decisions', `<ul class="plain">${c.decisions.map(d => `<li><b>${esc(d.question)}</b><br>${esc(d.answer)}</li>`).join('')}</ul>`) : ''}
    ${story.sourceText ? `<section class="section"><details><summary>Jira story and sheet row (source.md)</summary><div class="md">${markdown(story.sourceText)}</div></details></section>` : ''}`;
  detailEl.querySelectorAll('[data-action]').forEach(b => b.onclick = () => runAction(b.dataset.action));
};

// --- Right: next step, results, report, activity -----------------------------------------

const nextCard = () => {
  const r = story.results;
  if (isRunning(story.key)) return `<div class="next-card"><div class="label">Running</div><div class="what">A run is in progress</div><div class="buttons"><button data-tab="activity">${icon('tool')} Watch the run</button></div></div>`;
  const a = story.next.action;
  if (a === 'prepare') return `<div class="next-card"><div class="label">Next step</div><div class="what">Prepare the test plan</div><div class="small" style="margin:-4px 0 12px">Runs <code>/prepare ${esc(story.key)}</code>. Questions it can't settle land under Open questions.</div><div class="buttons"><button class="primary" data-action="prepare">${icon('prepare')} Prepare test plan</button></div></div>`;
  if (a === 'report-draft') return `<div class="next-card"><div class="label">Next step</div><div class="what">Draft the report for Jira and the sheet</div><div class="small muted" style="margin:-4px 0 10px">Runs <code>/report ${esc(story.key)}</code> as a draft: nothing is posted.</div><div class="buttons"><button class="primary" data-action="report-draft">${icon('draft')} Draft report</button></div></div>`;
  if (a === 'report-post') return `<div class="next-card"><div class="label">Next step</div><div class="what">Review the draft, then approve to post it</div><div class="buttons"><button class="primary" data-tab="report">${icon('review')} Review report</button></div></div>`;
  // Running the tests is the middle pane's main button; no card repeats it.
  if (a === 'test') return '';
  if (story.stage === 'reported' && r?.row?.sheetState) {
    const lane = MOVE_TO[r.row.sheetState];
    if (!lane || !jiraUrl(story.key)) return '';
    return `<div class="next-card"><div class="label">Next step</div><div class="what">Move the ticket to <b>${esc(lane)}</b> in Jira</div>
      <div class="small muted" style="margin:-4px 0 10px">By hand: the pipeline never moves tickets.</div>
      <div class="buttons"><a class="button" href="${esc(jiraUrl(story.key))}" target="_blank" rel="noopener">${icon('external')} Open in Jira</a></div></div>`;
  }
  return '';
};

const renderSide = () => {
  if (!story) { sideEl.innerHTML = ''; return; }
  const running = isRunning(story.key);
  sideTab = sideTab ?? (running ? 'activity' : story.stage === 'drafted' ? 'report' : 'results');
  const tabs = [['results', 'Results', false], ['report', 'Report', Boolean(story.report?.draft && !story.report.posted)], ['activity', 'Activity', running]];
  const next = nextCard();
  sideEl.innerHTML = `
    <nav class="tabs">${tabs.map(([id, label, dot]) => `<button data-tab="${id}" class="${sideTab === id ? 'on' : ''}">${esc(label)}${dot ? '<span class="tab-dot" aria-label="needs attention"></span>' : ''}</button>`).join('')}</nav>
    <div class="pane-scroll"><div class="side-body" id="side-body"></div></div>
    ${next ? `<div class="next-dock">${next}</div>` : ''}`;
  sideEl.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { sideTab = b.dataset.tab; renderSide(); });
  sideEl.querySelectorAll('.next-card [data-action]').forEach(b => b.onclick = () => runAction(b.dataset.action));
  ({ results: sideResults, report: sideReport, activity: sideActivity })[sideTab]($('side-body'));
};

const sideResults = (el) => {
  const r = story.results;
  if (!r) { el.innerHTML = '<p class="muted">Not tested yet.</p>'; return; }
  const s = r.summary ?? {};
  el.innerHTML = `
    ${(() => {
      const parts = [['passed', s.passed ?? 0], ['failed', s.failed ?? 0], ['blocked', (s.blocked ?? 0) + (s.flaky ?? 0)], ['manual', s.notAutomated ?? 0]].filter(([, n]) => n);
      const total = parts.reduce((a, [, n]) => a + n, 0) || 1;
      return `<div class="tally">
        <div class="tally-bar" role="img" aria-label="${esc(parts.map(([k, n]) => `${n} ${k}`).join(', '))}">${parts.map(([k, n]) => `<span class="seg-${k}" style="flex:${n / total}"></span>`).join('')}</div>
        <div class="tally-legend">${parts.map(([k, n]) => `<span class="lg-${k}"><i aria-hidden="true"></i>${n} ${k}</span>`).join('')}</div>
      </div>`;
    })()}
    <p class="run-meta">Run ${esc(fmt(r.runAt))}. ${r.row ? `Sheet row ${esc(r.row.sheetRow)}: ${statePill(r.row.sheetState)}` : 'Sheet row left unchanged.'}</p>
    ${[...r.cases].sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9)).map(k => `
      <div class="result-row is-${esc(k.status)}">
        <div class="head">${icon({ passed: 'check', failed: 'cross', blocked: 'alert', flaky: 'alert' }[k.status] ?? 'info')}<span class="id">${esc(short(k.id))}</span><span class="pill ${CASE_CLS[k.status] ?? ''}">${esc(k.status === 'not-automated' ? 'manual' : k.status)}</span>${k.uncertain ? '<span class="pill warn">uncertain</span>' : ''}</div>
        <div style="margin-top:3px">${esc(k.title)}</div>
        ${k.status === 'failed' || k.status === 'blocked' ? `<div class="case-detail">${k.expected ? `<b>Expected</b> ${esc(k.expected)}<br>` : ''}${k.actual ? `<b>Actual</b> ${esc(k.actual)}` : ''}</div>` : ''}
        ${k.notes ? `<div class="case-detail">${esc(k.notes)}</div>` : ''}
        ${k.reportedAs ? `<div class="case-detail"><b>Reported</b> ${esc(k.reportedAs.type)} on ${esc(k.reportedAs.issue)}</div>` : ''}
      </div>`).join('')}`;
};

// The sheet table of a drafted report: cells marked "needs permission" become checkboxes.
const COLUMN = { 'Tester': 'I', 'Test result': 'J', 'Test date': 'K', 'Comment / bug key': 'L' };
const permissionCells = (md) => {
  const lines = md.split('\n'); const out = [];
  for (let i = 0; i < lines.length; i++) {
    if (!/^\| Tab \| Row \|/.test(lines[i])) continue;
    const head = lines[i].split('|').map(s => s.trim());
    for (let j = i + 2; j < lines.length && lines[j].startsWith('|'); j++) {
      const cells = lines[j].split('|').map(s => s.trim());
      const row = cells[head.indexOf('Row')];
      head.forEach((h, idx) => { if (COLUMN[h] && /needs permission/i.test(cells[idx] ?? '')) out.push({ cell: `${COLUMN[h]}${row}`, column: h, change: cells[idx].replace(/\(needs permission\)/i, '').trim() }); });
    }
  }
  return out;
};

const sideReport = (el) => {
  const text = story.report?.text;
  if (!text) { el.innerHTML = '<p class="muted">No report yet.</p>'; return; }
  const { posted, draft } = story.report;
  const busy = isRunning(story.key);
  const perms = posted || !draft ? [] : permissionCells(text);
  el.innerHTML = `
    ${posted ? '<p><span class="pill ok">Posted</span> <span class="small muted">Jira and the sheet are updated.</span></p>'
      : draft ? `<div class="alert alert-info">${icon('review')}<div>
          <b>Review the draft.</b> Nothing is posted until you approve; approving posts exactly this draft.
          ${perms.length ? `<div class="alert-sub">These cells already hold a value. Tick the ones that may be overwritten; unticked cells keep their value.</div>
            ${perms.map(p => `<label class="perm"><input type="checkbox" value="${esc(p.cell)}"><span><code>${esc(p.cell)}</code> ${esc(p.column)}: ${esc(p.change)}</span></label>`).join('')}` : ''}
          <div style="display:flex;gap:8px;margin-top:10px"><button class="primary" id="approve" ${busy ? 'disabled' : ''}>${icon('send')} Approve & post</button><button data-action="report-draft" ${busy ? 'disabled' : ''}>${icon('draft')} Redraft</button></div>
        </div></div>`
      : '<p class="small muted">A note, not a draft: nothing here would be posted.</p>'}
    <div class="md">${markdown(text)}</div>`;
  const approve = $('approve');
  if (approve) approve.onclick = () => {
    const permittedCells = [...el.querySelectorAll('.perm input:checked')].map(i => i.value);
    const msg = `Post the report for ${story.key} to Jira and the sheet now?${permittedCells.length ? `\n\nOverwrite allowed: ${permittedCells.join(', ')}` : ''}`;
    if (confirm(msg)) runAction('report-post', { permittedCells });
  };
  el.querySelectorAll('[data-action]').forEach(b => b.onclick = () => runAction(b.dataset.action));
};

const sideActivity = (el) => {
  const job = story.jobs.find(j => j.state === 'running') ?? story.jobs.at(-1);
  if (!job) { el.innerHTML = '<p class="muted">No runs from the UI yet for this story.</p>'; return; }
  el.innerHTML = `
    <div class="facts" style="margin-bottom:10px"><b style="color:var(--ink)">${esc(job.title)}</b>
      <span class="pill ${job.state === 'running' ? 'accent' : job.state === 'done' ? 'ok' : 'bad'}">${esc(job.state)}</span>
      <span>${esc(fmt(job.startedAt))}</span>
      ${job.state === 'running' ? `<button id="stop">${icon('stop')} Stop</button>` : ''}</div>
    <div class="log" id="log"></div>`;
  const log = $('log');
  const add = (e) => {
    const d = document.createElement('div');
    if (e.type === 'tool') { d.className = 'tool'; d.innerHTML = `${icon('tool')}<span>${esc(e.name)}${e.detail ? `: ${esc(e.detail)}` : ''}</span>`; }
    else if (e.type === 'result') { d.className = 'result'; d.innerHTML = `${icon('check')}<span>${esc(e.text)}</span>`; }
    else if (e.type === 'stderr') { d.className = 'err'; d.textContent = e.text; }
    else if (e.type === 'end') { d.className = e.state === 'done' ? 'result' : 'err'; d.innerHTML = `${icon(e.state === 'done' ? 'check' : 'cross')}<span>${e.state === 'done' ? 'Finished' : 'Stopped or failed'}</span>`; }
    else d.textContent = e.text ?? '';
    log.appendChild(d);
    const scroller = log.closest('.pane-scroll'); if (scroller) scroller.scrollTop = scroller.scrollHeight;
  };
  stream?.close();
  stream = new EventSource(`/api/jobs/${job.id}/events`);
  stream.onmessage = (m) => { const e = JSON.parse(m.data); add(e); if (e.type === 'end') { stream.close(); refresh(); } };
  stream.onerror = () => stream.close();
  const stop = $('stop');
  if (stop) stop.onclick = () => api(`/api/jobs/${job.id}/stop`, { method: 'POST' });
};

const runAction = async (action, body = {}) => {
  try {
    await api(`/api/stories/${story.key}/${action}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    sideTab = 'activity';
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

// --- Routing: #/ is the inbox, #/MAK-123 selects a story --------------------------------

const loadOverview = async () => { overview = await api('/api/overview'); renderNotice(); renderFooter(); };
const loadStory = async (key) => {
  if (!key) { story = null; return; }
  try { story = await api(`/api/stories/${key}`); } catch { story = null; }
};
const render = () => {
  document.body.classList.toggle('has-story', Boolean(story));
  renderInbox(); renderDetail(); renderSide();
};
const route = async () => {
  const key = location.hash.replace(/^#\/?/, '').split('/')[0] || null;
  if (key !== story?.key) { sideTab = null; detailEl.scrollTop = 0; }
  if (!overview) await loadOverview();
  await loadStory(key);
  render();
};
const refresh = async () => { await loadOverview(); await loadStory(story?.key); render(); };
window.addEventListener('hashchange', route);
// Keep the panes current while jobs run; leave a streaming activity log alone.
setInterval(async () => {
  if (document.hidden) return;
  const before = JSON.stringify(overview?.jobs);
  await loadOverview();
  if (JSON.stringify(overview.jobs) !== before && sideTab !== 'activity') { await loadStory(story?.key); render(); }
}, 5000);
route();
