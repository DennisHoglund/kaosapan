const $ = (s) => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const state = { runs: [], run: null, filter: 'fynd', session: null, step: 0, timer: null };

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((r) => r.update()).catch(() => {});
  // Ny version tog över → ladda om en gång så att den syns direkt
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}
setInterval(() => ($('#clock').textContent = new Date().toLocaleTimeString('sv-SE')), 1000);

const muteBtn = $('#mute');
const paintMute = () => (muteBtn.textContent = window.KaosSound?.muted() ? '🔇' : '🔊');
muteBtn.onclick = () => {
  KaosSound.setMuted(!KaosSound.muted());
  paintMute();
  if (!KaosSound.muted()) KaosSound.intro(); // slå på = provspela jingeln
};
paintMute();

init();

async function init() {
  try {
    state.runs = await (await fetch('data/index.json', { cache: 'no-store' })).json();
  } catch { state.runs = []; }
  if (!state.runs.length) {
    $('#summary').textContent = 'inga körningar än – apan sover';
    $('#sessions').innerHTML = '<li class="empty">Kör workflowet "Kaosapan" i GitHub Actions.</li>';
    return;
  }
  $('#runSel').innerHTML = state.runs
    .map((r) => `<option value="${r.runId}">${fmtDate(r.date)} · ${r.findings} fynd</option>`)
    .join('');
  $('#runSel').onchange = (e) => loadRun(e.target.value);
  document.querySelectorAll('.tabs button').forEach((b) => (b.onclick = () => {
    state.filter = b.dataset.f;
    document.querySelectorAll('.tabs button').forEach((x) => x.classList.toggle('on', x === b));
    renderList();
  }));
  $('#back').onclick = () => location.hash = '';
  window.onhashchange = route;
  await loadRun(state.runs[0].runId);
}

async function loadRun(runId) {
  state.run = await (await fetch(`data/runs/${runId}/result.json`)).json();
  state.run.dir = `data/runs/${runId}`;
  const r = state.run;
  const sev = r.bySeverity || {};
  $('#summary').innerHTML = `${r.sessions.length} sessioner · ${r.sessions.reduce((a, s) => a + s.steps.length, 0)} handlingar · `
    + `<span class="hög">${sev['hög'] || 0} hög</span> <span class="medel">${sev.medel || 0} medel</span> <span class="låg">${sev['låg'] || 0} låg</span>`;
  renderReadyTests();
  renderList();
  renderStats();
  route();
}

function renderList() {
  const list = state.run.sessions.filter((s) => state.filter === 'alla' || s.findings.length);
  $('#sessions').innerHTML = list.length ? list.map((s) => {
    const worst = worstSev(s.findings);
    return `<li data-id="${s.id}">
      <div class="s-top"><span class="s-page">${s.kind === 'slump' ? '🎲 ' : ''}${esc(s.page)}</span><span class="badge ${worst}">${s.findings.length ? '● ' + s.findings.length + ' fynd' : '○ ok'}</span></div>
      <div class="dim">${s.device} · ${s.browser} · seed ${s.seed} · ${s.steps.length} steg</div>
      ${s.findings[0] ? `<div class="${s.findings[0].severity}">${esc(s.findings[0].message.slice(0, 90))}</div>` : ''}
    </li>`;
  }).join('') : '<li class="empty">Inga fynd i den här körningen. Apan är besviken.</li>';
  document.querySelectorAll('#sessions li[data-id]').forEach((li) => (li.onclick = () => (location.hash = li.dataset.id)));
}

// Alla färdiga tester i körningen överst – det är dem man flyttar till sviten
function renderReadyTests() {
  const items = state.run.sessions.flatMap((s) => s.findings.filter((f) => f.minimal?.file).map((f) => ({ s, f })));
  $('#readyTests').innerHTML = items.length
    ? `<h2>&gt; färdiga tester till sviten (${items.length})</h2><ul class="ready">${items.map(({ s, f }) =>
        `<li data-id="${s.id}"><span class="${f.severity}">✂ ${f.type}</span> ${esc(f.minimal.startPath || s.page)}
         <div class="dim">${s.device} · ${f.minimal.from} → ${f.minimal.steps} steg · återskapat ${f.minimal.verified}</div></li>`).join('')}</ul>`
    : '';
  document.querySelectorAll('.ready li').forEach((li) => (li.onclick = () => {
    location.hash = li.dataset.id;
    setTimeout(() => $('#tests')?.scrollIntoView({ behavior: 'smooth' }), 400);
  }));
}

function renderStats() {
  const count = {};
  const worst = {};
  for (const s of state.run.sessions) for (const f of s.findings) {
    const p = safePath(f.url);
    count[p] = (count[p] || 0) + 1;
    if (sevRank(f.severity) > sevRank(worst[p])) worst[p] = f.severity;
  }
  const rows = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const max = rows[0]?.[1] || 1;
  const ext = {};
  for (const s of state.run.sessions) for (const st of s.steps) {
    if (st.type !== 'blockerad') continue;
    const u = parseUrl(st.note);
    if (!u || u.hostname.endsWith('www.riksdagen.se')) continue;
    (ext[u.hostname] ||= new Set()).add(s.page);
  }
  const extRows = Object.entries(ext).sort((a, b) => b[1].size - a[1].size);
  $('#external').innerHTML = extRows.length
    ? extRows.map(([h, pages]) => `<li><span class="s-page">${esc(h)}</span><span class="dim">från ${pages.size} sid${pages.size === 1 ? 'a' : 'or'}</span></li>`).join('')
    : '<li class="dim">apan hittade inga externa länkar</li>';
  $('#stats').innerHTML = rows.length
    ? rows.map(([p, n]) => `<li><span class="s-page">${esc(p)}</span><span class="nowrap"><span class="bar ${worst[p]}">${'▮'.repeat(Math.ceil((n / max) * 8))}</span> ${n}</span></li>`).join('')
    : '<li class="dim">inget att visa</li>';
}

function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const s = state.run?.sessions.find((x) => x.id === id);
  stop();
  $('#listView').hidden = !!s;
  $('#detailView').hidden = !s;
  if (s) openSession(s);
  window.scrollTo(0, 0);
}

function openSession(s) {
  state.session = s;
  const end = s.findings.length ? Math.max(...s.findings.map((f) => f.step)) : s.steps.length;
  $('#dHead').innerHTML = `<div class="s-page">${esc(s.page)}</div>
    <div class="dim">${s.device} · ${s.browser} · seed ${s.seed} · ${s.steps.length} steg · ${(s.durationMs / 1000).toFixed(1)} s</div>`;
  $('#overlay').setAttribute('viewBox', `0 0 ${s.viewport.width} ${s.viewport.height}`);
  $('#scrub').max = s.steps.length;
  $('#scrub').oninput = (e) => { stop(); show(Number(e.target.value)); };
  $('#play').onclick = () => (state.timer ? stop() : play());
  // fynd flätas in i loggen direkt efter steget där de inträffade – bara de färgas rött/gult
  const byStep = {};
  for (const f of s.findings) (byStep[f.step] ||= []).push(f);
  const findLine = (f) => `<span class="f-${f.severity}">    !! ${f.type}: ${esc(f.message.slice(0, 120))}</span>`;
  $('#log').innerHTML = [
    ...(byStep[0] || []).map(findLine),
    ...s.steps.flatMap((st) => [
      `<span data-i="${st.i}" class="${stepClass(st)}">${esc(fmtStep(st))}</span>`,
      ...(byStep[st.i] || []).map(findLine),
    ]),
  ].join('\n');
  $('#findings').innerHTML = s.findings.length ? s.findings.map((f, i) => `<li class="${f.severity}" data-i="${i}">
      <span class="${f.severity}">● ${f.type}</span> ${esc(f.message.slice(0, 200))}
      ${f.note ? `<small>${esc(f.note)}</small>` : ''}
      ${f.minimal ? `<small class="krymp">${f.minimal.file ? `✂ krympt ${f.minimal.from} → ${f.minimal.steps} steg · återskapat ${f.minimal.verified}` : `✂ ${esc(f.minimal.status)}`}</small>` : ''}
      <small>steg ${f.step} · ${esc(safePath(f.url))}${f.stack ? '\n' + esc(f.stack.split('\n').slice(1, 3).join(' ')) : ''}</small></li>`).join('')
    : '<li class="dim">inga fynd</li>';
  document.querySelectorAll('#findings li[data-i]').forEach((li) => (li.onclick = () => {
    stop();
    show(s.findings[li.dataset.i].step);
    $('#screen').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }));
  renderTests(s);
  $('#videoBox').innerHTML = s.videoRemoved ? '<h2>&gt; video</h2><div class="dim">Videon är sopad (sparas i 3 dagar). Steg, bilder och test finns kvar.</div>' : s.video ? `<h2>&gt; video</h2><video src="${state.run.dir}/${s.id}/${s.video}" controls playsinline muted preload="metadata"></video>${s.video.endsWith('.webm') ? '<div class="dim">(äldre körning: WebM spelas inte på iPhone)</div>' : ''}` : '';
  $('#cmd').textContent = s.replay;
  $('#copy').onclick = () => navigator.clipboard?.writeText(s.replay).then(() => ($('#copy').textContent = 'kopierat ✓'));
  show(end);
}

function show(k) {
  const s = state.session;
  state.step = k;
  $('#scrub').value = k;
  $('#stepNo').textContent = `${k}/${s.steps.length}`;

  const curUrl = (s.steps[k - 1] || {}).url || s.startUrl;
  const shot = [...s.shots].reverse().find((x) => x.step <= k && x.url === curUrl)
    || [...s.shots].reverse().find((x) => x.step <= k) || s.shots[0];
  if (shot) $('#shot').src = `${state.run.dir}/${s.id}/${shot.file}`;

  // rita prickar för stegen på aktuell sida (sedan senaste navigering)
  const svg = $('#overlay');
  svg.innerHTML = '';
  let from = 0;
  for (let i = k - 1; i >= 0; i--) if (s.steps[i].type === 'navigering') { from = i + 1; break; }
  const pts = s.steps.slice(from, k).filter((st) => Number.isFinite(st.x) && st.type !== 'scroller' && st.url === curUrl).slice(-30);
  const r = s.viewport.width / 60;
  pts.forEach((p, idx) => {
    const last = idx === pts.length - 1;
    if (idx > 0) line(svg, pts[idx - 1], p, r);
    const c = el(svg, 'circle', { cx: p.x, cy: p.y, r: last ? r * 1.4 : r, fill: last ? '#ffc23d' : '#39ff7a', opacity: last ? 1 : 0.75 });
    if (p.type === 'typer') c.setAttribute('fill', '#6fd0ff');
    if (pts.length - idx <= 12) {
      const t = el(svg, 'text', { x: p.x + r * 1.6, y: p.y - r, fill: '#ffc23d', 'font-size': r * 2.2, 'font-family': 'monospace' });
      t.textContent = p.i;
    }
  });

  const hit = s.findings.filter((f) => f.step <= k && f.step > k - 3).sort((a, b) => sevRank(b.severity) - sevRank(a.severity))[0];
  $('#boom').hidden = !hit;
  if (hit) $('#boom').innerHTML = `${hit.severity === 'hög' ? 'KRASCH' : 'FEL'} · ${hit.type}<br><small>${esc(hit.message.slice(0, 80))}</small>`;

  document.querySelectorAll('#log .cur').forEach((x) => x.classList.remove('cur'));
  const cur = document.querySelector(`#log [data-i="${k}"]`);
  if (cur) { cur.classList.add('cur'); cur.scrollIntoView({ block: 'nearest' }); }
}

async function renderTests(s) {
  const withTest = s.findings.filter((f) => f.minimal?.file);
  const box = $('#tests');
  box.innerHTML = withTest.length ? '<h2>&gt; krympapans tester</h2>' : '';
  for (const f of withTest) {
    const url = `${state.run.dir}/${s.id}/${f.minimal.file}`;
    const code = await fetch(url).then((r) => r.text()).catch(() => '// kunde inte ladda testet');
    const div = document.createElement('div');
    div.className = 'testcard';
    div.innerHTML = `<div class="${f.severity}">● ${f.type} · ${f.minimal.from} → ${f.minimal.steps} steg · ${f.minimal.verified}</div>
      <ol class="mini">${f.minimal.actions.map((a) => `<li>${esc(a)}</li>`).join('') || '<li>bara att öppna sidan räcker</li>'}</ol>
      <pre class="code"></pre>
      <div class="row-btn"><button class="cp">kopiera test</button><a class="dl" download="${esc(s.page.replace(/\W+/g, '-').replace(/^-|-$/g, '') || 'start')}-${f.type}.kaos.spec.js" href="${url}">ladda ner .spec.js</a></div>`;
    div.querySelector('.code').textContent = code;
    div.querySelector('.cp').onclick = (e) => navigator.clipboard?.writeText(code).then(() => (e.target.textContent = 'kopierat ✓'));
    box.appendChild(div);
  }
}

function play() {
  const s = state.session;
  if (state.step >= s.steps.length) state.step = 0;
  $('#play').textContent = '❚❚ paus';
  state.timer = setInterval(() => {
    if (state.step >= s.steps.length) return stop();
    show(state.step + 1);
    if (s.findings.some((f) => f.step === state.step && f.severity === 'hög')) stop();
  }, 140);
}
function stop() {
  clearInterval(state.timer);
  state.timer = null;
  $('#play').textContent = '▶ spela upp';
}

function line(svg, a, b, r) { el(svg, 'line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: '#ffc23d', 'stroke-width': r / 3, opacity: 0.45 }); }
function el(p, t, a) { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }
function fmtStep(st) {
  const n = String(st.i).padStart(3, '0');
  if (st.type === 'navigering') return `${n} → ${safePath(st.url)}`;
  if (st.type === 'vandring') return `${n} 🎲 vandrar vidare`;
  if (st.type === 'blockerad') {
    const u = parseUrl(st.note);
    const internal = u && /(^|\.)riksdagen\.se$/.test(u.hostname) && !u.hostname.includes('primo');
    return internal
      ? `${n} ↗ fil: ${decodeURIComponent(u.pathname.split('/').pop())} (öppnades inte)`
      : `${n} ↗ extern länk: ${u ? u.hostname : st.note} (stannade kvar)`;
  }
  if (st.type === 'tillbaka') return `${n} ← tillbaka (lämnade sajten)`;
  const where = Number.isFinite(st.x) && st.type !== 'scroller' ? ` @ ${st.x},${st.y}` : '';
  return `${n} ${st.type} ${st.action || ''}${where}`;
}
function stepClass(st) { return st.type === 'navigering' || st.type === 'vandring' ? 'nav' : st.type === 'blockerad' || st.type === 'tillbaka' ? 'ext' : ''; }
function parseUrl(u) { try { return new URL(u); } catch { return null; } }
function sevRank(s) { return { hög: 3, medel: 2, låg: 1 }[s] || 0; }
function worstSev(f) { return f.reduce((w, x) => (sevRank(x.severity) > sevRank(w) ? x.severity : w), 'låg'); }
function safePath(u) { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } }
function fmtDate(d) { return new Date(d).toLocaleString('sv-SE', { dateStyle: 'short', timeStyle: 'short' }); }
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
