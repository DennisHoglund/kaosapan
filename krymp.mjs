// Krympapan – tar apans fynd, kör om stegen och skalar bort allt som inte behövs.
// Ut kommer en minimal sekvens + en färdig Playwright-spec att lägga i sviten.
//
//   node krymp.mjs                         # senaste körningen i docs/data
//   node krymp.mjs --run 2026-11-29T07-11-57 --max 2
//   node krymp.mjs --out test/out --config test/fixture.config.json
import { chromium, webkit, firefox, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const args = parseArgs(process.argv.slice(2));
const cfg = JSON.parse(fs.readFileSync(args.config || 'kaos.config.json', 'utf8'));
const outRoot = args.out || 'docs/data';
const MAX_FINDINGS = Number(args.max ?? 4);
const MAX_RUNS = Number(args['max-runs'] ?? 30); // omkörningar per fynd
const MAX_MS = Number(args['max-min'] ?? 5) * 60_000; // tid per fynd
const SKIP = new Set(['avbruten-hämtning', 'avbruten-uppspelning', 'emulator-helskärm', 'console-error', 'start-fel']);
const channel = process.env.KAOS_CHANNEL;
const executablePath = process.env.KAOS_CHROMIUM;
const DEBUG = !!process.env.KAOS_DEBUG;

const runId = args.run || JSON.parse(fs.readFileSync(path.join(outRoot, 'index.json'), 'utf8'))[0].runId;
const resultFile = path.join(outRoot, 'runs', runId, 'result.json');
const result = JSON.parse(fs.readFileSync(resultFile, 'utf8'));

// Välj unika fynd att krympa: hög före medel, ett per felnyckel
const seen = new Set();
const todo = [];
const only = args.finding ? String(args.finding) : null; // "<sessionId>:<index>"
for (const s of result.sessions) for (const [idx, f] of s.findings.entries()) {
  if (only) { if (`${s.id}:${idx}` !== only) continue; delete f.minimal; }
  else if (SKIP.has(f.type) || f.severity === 'låg' || f.minimal) continue;
  const key = findingKey(f);
  if (seen.has(key)) continue;
  seen.add(key);
  todo.push({ s, f, idx, key });
}
todo.sort((a, b) => rank(b.f.severity) - rank(a.f.severity));
console.log(`Krympapan: ${todo.length} unika fynd, krymper upp till ${MAX_FINDINGS}`);

const browsers = {};
for (const { s, f, idx, key } of todo.slice(0, MAX_FINDINGS)) {
  const t0 = Date.now();
  const device = devices[s.device];
  const browser = (browsers[device.defaultBrowserType] ||= await launch(device.defaultBrowserType));
  let runs = 0;
  let lastFallbacks = new Set();
  const reproduces = async (startUrl, actions, pause) => {
    runs++;
    const { keys, fallbacks } = await replay(browser, device, startUrl, actions, pause);
    if (keys.has(key)) lastFallbacks = fallbacks;
    if (DEBUG) console.log(`    [${runs}] ${pathOf(startUrl)} + ${actions.length} steg, paus ${pause} ms → ${keys.has(key) ? 'JA' : 'nej'}  (såg: ${[...keys].map((k) => k.slice(0, 70)).join(' | ') || 'inget'})`);
    return keys.has(key);
  };

  console.log(`\n» ${f.type} @ steg ${f.step} (${s.device}, ${s.page})\n  ${f.message.slice(0, 110)}`);
  if (DEBUG) console.log(`  nyckel: ${key}\n  segment: ${segments(s, f.step).slice(0, 3).map((g) => `${pathOf(g.startUrl)} (+${g.actions.length})`).join(', ')}`);
  let found = null;
  // Prova fönster bakåt: sedan senaste navigering, sedan navigeringen före, osv.
  // En trasig sida ska testas från sidan som länkar dit – inte genom att öppna den direkt
  const badPath = /^http-/.test(f.type) ? f.message.split(' ')[1] : null;
  const segs = segments(s, f.step).filter((g) => !badPath || pathOf(g.startUrl) !== badPath);
  // Pauser mellan stegen: 0 = som apan (hittar race conditions), 300 = lugnt som en människa
  for (const seg of segs.slice(0, 3)) {
    if (await reproduces(seg.startUrl, [], 0)) { found = { startUrl: seg.startUrl, actions: [], pause: 0 }; break; }
    for (const pause of seg.actions.length ? [0, 300] : []) {
      if (await reproduces(seg.startUrl, seg.actions, pause)) { found = { startUrl: seg.startUrl, actions: seg.actions, pause }; break; }
    }
    if (found || Date.now() - t0 > MAX_MS || runs >= MAX_RUNS) break;
  }

  if (!found) {
    f.minimal = { status: 'ej återskapat', runs, note: 'Felet kom inte tillbaka vid omkörning – troligen tidsberoende' };
    console.log(`  ✗ kunde inte återskapas (${runs} försök)`);
    continue;
  }

  const minimal = await ddmin(found.actions, (acts) => {
    if (Date.now() - t0 > MAX_MS || runs >= MAX_RUNS) return Promise.resolve(false);
    return reproduces(found.startUrl, acts, found.pause);
  });
  let ok = 0;
  for (let i = 0; i < 2; i++) if (await reproduces(found.startUrl, minimal, found.pause)) ok++;

  // Steg där locatorn inte gick att använda i den senast lyckade omkörningen blir koordinatsteg i testet
  minimal.forEach((a, i) => { if (lastFallbacks.has(i)) a.coords = true; });
  const otherBrowser = result.sessions.some((o) => o.browser !== s.browser && o.findings.some((x) => findingKey(x) === key));
  const file = `kaos-${idx}.spec.js`;
  const code = generateSpec({ s, f, startUrl: found.startUrl, actions: minimal, pause: found.pause, verified: `${ok}/2`, onlyBrowser: otherBrowser ? null : s.browser });
  fs.writeFileSync(path.join(outRoot, 'runs', runId, s.id, file), code);
  f.minimal = {
    status: ok ? 'krympt' : 'instabil',
    from: f.step, steps: minimal.length, startPath: pathOf(found.startUrl),
    verified: `${ok}/2`, pause: found.pause, runs, seconds: Math.round((Date.now() - t0) / 1000), file,
    actions: minimal.map(describeAction),
  };
  console.log(`  ✓ ${f.step} → ${minimal.length} steg, återskapat ${ok}/2, ${runs} omkörningar, ${f.minimal.seconds} s`);
}
for (const b of Object.values(browsers)) await b.close();
fs.writeFileSync(resultFile, JSON.stringify(result, null, 1));

// ---------------------------------------------------------------------------

function segments(s, step) {
  // Steg 1..step(+2), uppdelade på navigeringar. Senaste segmentet först, varje äldre segment tar med allt efter sig.
  // +2: gremlins loggar en handling efter att den körts, så felet kan ha kastats av nästa loggade steg.
  const steps = s.steps.slice(0, step + 2);
  while (steps.length > step && steps.at(-1).type === 'navigering') steps.pop();
  const starts = [{ at: 0, url: s.startUrl }];
  steps.forEach((st, i) => { if (st.type === 'navigering') starts.push({ at: i + 1, url: st.url }); });
  return starts.reverse().map((st) => ({ startUrl: st.url, actions: steps.slice(st.at).map(toAction).filter(Boolean) }));
}

function toAction(st) {
  const t = st.target?.interactive && st.target.role && st.target.name ? st.target : st.target?.id ? st.target : null;
  const at = { x: st.x, y: st.y, target: t };
  switch (st.type) {
    case 'clicker': return { kind: st.action === 'dblclick' ? 'dblclick' : 'click', ...at };
    case 'toucher': return { kind: st.action === 'doubletap' ? 'dblclick' : 'click', ...at };
    case 'typer': return st.key ? { kind: 'type', key: st.key } : null;
    case 'formFiller':
      if (['textbox', 'searchbox'].includes(st.target?.role) && st.value) return { kind: 'fill', value: st.value, ...at };
      return { kind: 'click', ...at };
    case 'scroller': return Number.isFinite(st.x) ? { kind: 'scroll', x: st.x, y: st.y } : null;
    case 'vandring': return st.note ? { kind: 'goto', url: st.note } : null;
    default: return null; // navigering/blockerad/tillbaka är följder, inte handlingar
  }
}

async function launch(type) {
  const bt = { chromium, webkit, firefox }[type] || chromium;
  return bt.launch(bt !== chromium ? {} : executablePath ? { executablePath } : channel ? { channel } : {});
}

async function replay(browser, device, startUrl, actions, pause = 0) {
  const ctx = await browser.newContext({ ...device, locale: 'sv-SE', timezoneId: 'Europe/Stockholm', acceptDownloads: false });
  const page = await ctx.newPage();
  const keys = new Set();
  const fallbacks = new Set();
  const allowed = (u) => { try { return cfg.allowedHosts.includes(new URL(u).hostname); } catch { return false; } };
  await ctx.route('**/*', (r) => {
    const q = r.request();
    if (q.isNavigationRequest() && q.frame() === page.mainFrame() && (!allowed(q.url()) || /\.(pdf|docx?|xlsx?|zip)(\?|$)/i.test(q.url()))) return r.abort();
    return r.continue();
  });
  page.on('pageerror', (e) => {
    const stack = e.stack || '';
    const hyd = /Minified React error #(418|423|425)|Hydration failed/.test(e.message);
    keys.add(findingKey({ type: hyd ? 'react-hydrering' : /due to access control checks/.test(e.message + stack) ? 'cors-misstänkt' : 'js-error', message: e.message }));
  });
  page.on('response', (r) => {
    if (r.status() >= 400 && allowed(r.url()) && ['document', 'xhr', 'fetch'].includes(r.request().resourceType())) {
      keys.add(findingKey({ type: `http-${r.status()}`, message: `${r.status()} ${pathOf(r.url())}` }));
    }
  });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  try {
    await page.goto(startUrl, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(500);
    for (const [i, a] of actions.entries()) {
      if ((await exec(page, a).catch(() => null)) === 'coords') fallbacks.add(i);
      if (pause) await page.waitForTimeout(pause);
    }
    await page.waitForTimeout(1500);
  } catch {}
  await ctx.close();
  return { keys, fallbacks };
}

async function exec(page, a) {
  if (a.kind === 'type') return page.keyboard.type(a.key);
  if (a.kind === 'scroll') return page.evaluate(([x, y]) => window.scrollTo(x, y), [a.x, a.y]);
  if (a.kind === 'goto') return page.goto(a.url, { waitUntil: 'load', timeout: 30000 });
  const loc = a.target ? locatorFor(page, a.target) : null;
  if (loc) {
    try {
      if (a.kind === 'fill') return await loc.fill(a.value, { timeout: 2000 });
      return await loc[a.kind]({ timeout: 2000 });
    } catch {
      // elementet gick inte att använda just nu – koordinater för den här omkörningen
    }
  }
  if (!Number.isFinite(a.x)) return;
  if (a.kind === 'dblclick') await page.mouse.dblclick(a.x, a.y);
  else await page.mouse.click(a.x, a.y);
  if (a.kind === 'fill') await page.keyboard.type(a.value);
  return loc ? 'coords' : undefined;
}

function locatorFor(page, t) {
  if (t.role && t.name) return page.getByRole(t.role, { name: t.name, exact: true }).first();
  if (t.id) return page.locator(`[id="${t.id}"]`).first();
  return null;
}

// Delta debugging: ta bort bitar så länge felet fortfarande kommer
async function ddmin(list, test) {
  let n = 2;
  while (list.length >= 2) {
    const size = Math.ceil(list.length / n);
    let reduced = false;
    for (let i = 0; i < n && !reduced; i++) {
      const rest = [...list.slice(0, i * size), ...list.slice((i + 1) * size)];
      if (rest.length && (await test(rest))) { list = rest; n = Math.max(n - 1, 2); reduced = true; }
    }
    if (!reduced) {
      if (n >= list.length) break;
      n = Math.min(n * 2, list.length);
    }
  }
  if (list.length === 1 && (await test([]))) list = [];
  return list;
}

function generateSpec({ s, f, startUrl, actions, pause, verified, onlyBrowser }) {
  const q = (v) => JSON.stringify(v);
  const lines = actions.map((a) => {
    if (a.kind === 'type') return `  await page.keyboard.type(${q(a.key)});`;
    if (a.kind === 'scroll') return `  await page.evaluate(() => window.scrollTo(${a.x}, ${a.y}));`;
    if (a.kind === 'goto') return `  await page.goto(${q(pathOf(a.url))});`;
    if (a.target && !a.coords) {
      const loc = a.target.role && a.target.name
        ? `page.getByRole(${q(a.target.role)}, { name: ${q(a.target.name)}, exact: true }).first()`
        : `page.locator(${q(`[id="${a.target.id}"]`)}).first()`;
      return a.kind === 'fill' ? `  await ${loc}.fill(${q(a.value)});` : `  await ${loc}.${a.kind}();`;
    }
    const m = a.kind === 'dblclick' ? 'dblclick' : 'click';
    const extra = a.kind === 'fill' ? `\n  await page.keyboard.type(${q(a.value)});` : '';
    return `  await page.mouse.${m}(${a.x}, ${a.y}); // inget namngivet element på den här punkten${extra}`;
  });

  const http = /^http-(\d+)$/.exec(f.type);
  const needle = stableNeedle(f.message);
  const [listen, assertion] = http
    ? [
        `  const svar = [];\n  page.on('response', (r) => {\n    // _next/data/<build-id> byts vid varje deploy – jämför utan det\n    const p = new URL(r.url()).pathname.replace(/^\\/_next\\/data\\/[^/]+/, '/_next/data');\n    if (r.status() === ${http[1]} && p === ${q(new URL(f.message.split(' ')[1] || '/', 'http://x').pathname.replace(/^\/_next\/data\/[^/]+/, '/_next/data'))}) svar.push(r.url());\n  });`,
        `  expect(svar, 'Inga ${http[1]}-svar').toEqual([]);`,
      ]
    : [
        `  const fel = [];\n  page.on('pageerror', (e) => fel.push(e.message));`,
        `  expect(fel.filter((m) => m.includes(${q(needle)}))).toEqual([]);`,
      ];
  const title = `kaosapan: ${f.type} på ${pathOf(startUrl)}`;
  return `// Kaosapan – minimal reproduktion
// Fynd:     ${f.type} – ${f.message.split('\n')[0].slice(0, 110)}
// Hittades: ${s.device} (${s.browser}), seed ${s.seed}, ${new Date().toISOString().slice(0, 10)}
// Krympt:   ${f.step} → ${actions.length} steg, återskapat ${verified}${actions.length > 1 && !pause ? '\n// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).' : ''}
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test(${q(title)}, { tag: '@kaosapan' }, async ({ page${onlyBrowser ? ', browserName' : ''} }) => {
${onlyBrowser ? `  test.skip(browserName !== ${q(onlyBrowser)}, 'Felet hittades bara i ${onlyBrowser}');\n` : ''}  test.fail(true, 'Känd bugg hittad av Kaosapan');
${listen}

  await page.goto(${q(pathOf(startUrl))});
${(pause ? lines.map((l) => `${l}\n  await page.waitForTimeout(${pause});`) : lines).join('\n')}${lines.length ? '\n' : ''}  await page.waitForTimeout(1500);

${assertion}
});
`;
}

function describeAction(a) {
  const t = a.target && !a.coords ? (a.target.name ? `${a.target.role} "${a.target.name}"` : `#${a.target.id}`) : `${a.x},${a.y}`;
  if (a.kind === 'goto') return `gå till ${pathOf(a.url)}`;
  return { type: 'tangent', scroll: 'scroll' }[a.kind] ? `${a.kind} ${a.key ?? `${a.x},${a.y}`}` : `${a.kind} ${t}${a.kind === 'fill' ? ` = "${a.value}"` : ''}`;
}

// Felnyckel som tål olika id:n, tidsstämplar och sessioner mellan körningar
function findingKey(f) {
  return `${f.type}|${normalize(f.message)}`;
}
function normalize(m) {
  return String(m).split('\n')[0]
    .replace(/https?:\/\/[^\s)]+/g, (u) => pathOf(u).split('?')[0])
    .replace(/\?[^\s]*/g, '')
    .replace(/[0-9a-f]{8,}|\d{3,}/gi, '#')
    .slice(0, 140);
}
// Den stabila delen av ett felmeddelande: före query-strängar, id:n och långa tal
function stableNeedle(m) {
  const first = String(m).split('\n')[0].replace(/^https?:\/\//, '');
  const cut = first.search(/[?]|https?:\/\/|\d{4,}|[0-9a-f]{12,}/i);
  return (cut > 15 ? first.slice(0, cut) : first).slice(0, 70).trim();
}
function rank(s) { return { hög: 3, medel: 2, låg: 1 }[s] || 0; }
function pathOf(u) { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } }
function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  return o;
}
