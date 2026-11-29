// Kaosapan – släpper gremlins.js lös på sidor och sparar allt som går sönder.
// Användning:
//   node kaos.mjs                              # hela configen, seed från datum
//   node kaos.mjs --seed 4711 --page /sv/ --device "iPhone 14" --actions 200
//   node kaos.mjs --config test/fixture.config.json --out test/out
import { chromium, webkit, firefox, devices } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const GREMLINS = require.resolve('gremlins.js/dist/gremlins.min.js');

const args = parseArgs(process.argv.slice(2));
const cfg = JSON.parse(fs.readFileSync(args.config || 'kaos.config.json', 'utf8'));
const outRoot = args.out || 'docs/data';
const traceRoot = args.traces || 'out/traces';
const baseSeed = Number(args.seed ?? todaySeed());
const pages = args.page ? [args.page] : cfg.pages;
const deviceNames = args.device ? [args.device] : cfg.devices;
const actions = Number(args.actions ?? cfg.actionsPerSession);
const channel = process.env.KAOS_CHANNEL; // t.ex. "chrome" lokalt
const executablePath = process.env.KAOS_CHROMIUM; // valfri sökväg till egen Chromium

const runId = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
const runDir = path.join(outRoot, 'runs', runId);
fs.mkdirSync(runDir, { recursive: true });

// Plan: fasta sidor × alla devices (baslinje) + slumpade sidor från sitemap (en device var, växlande)
const plan = [];
for (const pagePath of pages) for (const deviceName of deviceNames) plan.push({ pagePath, deviceName, kind: 'fast' });
if (!args.page && (cfg.randomPages ?? 0) > 0) {
  const extra = await pickFromSitemap(cfg.randomPages, baseSeed, new Set(pages));
  extra.forEach((pagePath, i) => plan.push({ pagePath, deviceName: deviceNames[i % deviceNames.length], kind: 'slump' }));
  console.log(`Sitemap: ${extra.length} slumpade sidor – ${extra.join(', ')}`);
}

const sessions = [];
let n = 0;
for (const { pagePath, deviceName, kind } of plan) {
  const seed = baseSeed + n++;
  const s = await runSession({ pagePath, deviceName, seed });
  s.kind = kind;
  sessions.push(s);
  const f = s.findings.length;
  const pages = new Set([s.startUrl, ...s.steps.filter((x) => x.type === 'navigering').map((x) => x.url.split('?')[0])]).size;
  console.log(`${f ? '!!' : 'ok'} ${kind === 'slump' ? '🎲' : '  '} ${deviceName.padEnd(10)} ${pagePath.slice(0, 40).padEnd(40)} seed ${seed}  ${s.steps.length} steg  ${pages} sidor  ${f} fynd`);
}

const summary = {
  runId,
  date: new Date().toISOString(),
  baseUrl: cfg.baseUrl,
  baseSeed,
  sessions: sessions.length,
  findings: sessions.reduce((a, s) => a + s.findings.length, 0),
  bySeverity: countBy(sessions.flatMap((s) => s.findings), 'severity'),
};
fs.writeFileSync(path.join(runDir, 'result.json'), JSON.stringify({ ...summary, sessions }, null, 1));
updateIndex(summary);
pruneVideos();
console.log(`\nKörning ${runId}: ${summary.findings} fynd i ${summary.sessions} sessioner → ${runDir}`);
if (args['fail-on-findings'] && summary.findings > 0) process.exitCode = 1;

// ---------------------------------------------------------------------------

async function runSession({ pagePath, deviceName, seed }) {
  const device = devices[deviceName];
  if (!device) throw new Error(`Okänd device: ${deviceName}`);
  const id = `${slug(pagePath)}__${slug(deviceName)}__${seed}`;
  const dir = path.join(runDir, id);
  const tmpVideo = path.join('out', 'video-tmp', id);
  fs.mkdirSync(dir, { recursive: true });

  const browserType = { chromium, webkit, firefox }[device.defaultBrowserType] || chromium;
  const launchOpts = browserType !== chromium ? {} : executablePath ? { executablePath } : channel ? { channel } : {};
  const browser = await browserType.launch(launchOpts);
  const context = await browser.newContext({
    ...device,
    locale: 'sv-SE',
    timezoneId: 'Europe/Stockholm',
    acceptDownloads: false,
    recordVideo: { dir: tmpVideo, size: device.viewport },
  });
  await context.tracing.start({ screenshots: true, snapshots: true });
  await context.addInitScript({ path: GREMLINS });

  const startUrl = cfg.baseUrl + pagePath;
  const t0 = Date.now();
  const steps = [];
  const findings = [];
  const shots = [];
  const seenFindings = new Set();
  const page = await context.newPage();

  const allowed = (u) => {
    try { return cfg.allowedHosts.includes(new URL(u).hostname); } catch { return false; }
  };
  const addFinding = (type, severity, message, extra = {}) => {
    const key = `${type}|${message}|${pathOf(page.url())}`;
    if (seenFindings.has(key)) return null;
    seenFindings.add(key);
    const f = { type, severity, message: String(message).slice(0, 500), step: steps.length, url: page.url(), t: Date.now() - t0, ...extra };
    findings.push(f);
    return f;
  };

  await page.exposeBinding('__kaosLog', (_src, e) => {
    steps.push({ i: steps.length + 1, t: Date.now() - t0, url: page.url(), ...e });
  });
  await context.route('**/*', (route) => {
    const req = route.request();
    if (req.isNavigationRequest() && req.frame() === page.mainFrame()) {
      const u = req.url();
      if (!allowed(u) || /\.(pdf|docx?|xlsx?|zip)(\?|$)/i.test(u)) {
        steps.push({ i: steps.length + 1, t: Date.now() - t0, url: page.url(), type: 'blockerad', note: u });
        return route.abort();
      }
    }
    return route.continue();
  });

  const checks = [];
  page.on('pageerror', (e) => {
    const stack = (e.stack || '').slice(0, 1500);
    if (/Minified React error #(418|423|425)|Hydration failed/.test(e.message)) {
      return addFinding('react-hydrering', 'medel', e.message, { stack });
    }
    // Playwrights WebKit (Linux) saknar helskärm för <video> – webkitEnterFullscreen kastar alltid. Inte sajtens fel.
    if (/InvalidStateError/.test(e.message) && /webkitEnterFullScreen|requestFullscreen/.test(stack)) {
      return addFinding('emulator-helskärm', 'låg', e.message, { stack, note: 'Helskärm stöds inte i testmotorn (WebKit på Linux) – verifiera på riktig iPhone' });
    }
    // play() som avbryts av navigering/ny källa – ofarligt, men ofångat
    if (/^AbortError: The operation was aborted/.test(e.message) && !stack.includes(' at ')) {
      return addFinding('avbruten-uppspelning', 'låg', e.message, { stack, note: 'Uppspelning avbröts (troligen play() som avbröts av navigering eller byte av video)' });
    }
    // WebKit kallar avbrutna XHR "access control checks". Verifiera CORS själv innan vi larmar.
    const cors = /cannot load (\S+) due to access control checks/.exec(stack + ' ' + e.message);
    if (cors) {
      const f = addFinding('cors-misstänkt', 'hög', e.message, { stack });
      if (f) checks.push(verifyCors(cors[1], new URL(cfg.baseUrl).origin).then((ok) => {
        if (ok) Object.assign(f, { type: 'avbruten-hämtning', severity: 'låg', note: `CORS ok (${ok}) – hämtningen avbröts, troligen vid navigering` });
        else if (ok === undefined) f.note = 'Kunde inte verifiera CORS (inget svar från servern)';
        else f.note = 'Servern svarade utan Access-Control-Allow-Origin – riktigt CORS-fel';
      }));
      return;
    }
    addFinding('js-error', 'hög', e.message, { stack });
  });
  page.on('crash', () => addFinding('crash', 'hög', 'Sidan kraschade'));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    if (cfg.ignoreConsole?.some((s) => text.includes(s) || (m.location().url || '').includes(s))) return;
    if (/net::ERR_FAILED|ERR_BLOCKED|Failed to load resource/.test(text)) return; // blockeringar + http-fel fångas redan via response
    addFinding('console-error', 'låg', text, { source: m.location().url });
  });
  page.on('response', (r) => {
    const rt = r.request().resourceType();
    if (r.status() < 400 || !allowed(r.url()) || !['document', 'xhr', 'fetch'].includes(rt)) return;
    addFinding(`http-${r.status()}`, r.status() >= 500 ? 'hög' : 'medel', `${r.status()} ${pathOf(r.url())}`, { resource: rt });
  });
  page.on('dialog', (d) => d.dismiss().catch(() => {}));
  let needSnap = true;
  page.on('framenavigated', (f) => {
    if (f !== page.mainFrame()) return;
    if (steps.length) steps.push({ i: steps.length + 1, t: Date.now() - t0, url: f.url(), type: 'navigering' });
    needSnap = true;
  });

  const snap = async (reason) => {
    const file = `shot-${shots.length}.jpg`;
    try {
      await page.screenshot({ path: path.join(dir, file), type: 'jpeg', quality: 55 });
      shots.push({ file, step: steps.length, url: page.url(), reason });
    } catch {}
  };

  try {
    await page.goto(startUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
  } catch (e) {
    addFinding('start-fel', 'hög', `Kunde inte öppna ${startUrl}: ${e.message.split('\n')[0]}`);
  }

  let batch = 0;
  let stuck = 0;
  let lastWander = 0;
  while (steps.length < actions && stuck < 8 && findings.every((f) => f.type !== 'crash')) {
    if (!allowed(page.url())) {
      steps.push({ i: steps.length + 1, t: Date.now() - t0, url: page.url(), type: 'tillbaka' });
      await page.goBack().catch(() => page.goto(startUrl).catch(() => {}));
    }
    if (needSnap) {
      needSnap = false;
      if (shots.length < 15) await snap('ny sida');
    }
    const before = steps.length;
    try {
      if (!(await page.evaluate(() => !!window.gremlins).catch(() => false))) await page.addScriptTag({ path: GREMLINS }).catch(() => {});
      await page.evaluate(unleash, { seed: seed * 1000 + batch, nb: Math.min(cfg.batchSize, actions - steps.length), delay: cfg.delayMs });
    } catch (e) {
      if (process.env.KAOS_DEBUG) console.warn('  batch-fel:', e.message.split('\n')[0]);
      // navigering mitt i en batch förstör kontexten – vänta in nya sidan och fortsätt
      await page.waitForLoadState('domcontentloaded', { timeout: 15000 }).catch(() => {});
    }
    stuck = steps.length === before ? stuck + 1 : 0;
    batch++;
    // Vandring: efter wanderEvery handlingar på samma sida hoppar apan vidare via en slumpad intern länk
    if (cfg.wanderEvery && steps.length - lastWander >= cfg.wanderEvery && steps.length < actions) {
      lastWander = steps.length;
      const links = await page.evaluate(() => [...document.querySelectorAll('a[href]')]
        .map((a) => a.href).filter((h) => h.startsWith(location.origin) && !h.includes('#') && h.split('?')[0] !== location.href.split('?')[0])).catch(() => []);
      const ok = [...new Set(links)].filter((h) => allowed(h) && !/\.(pdf|docx?|xlsx?|zip)(\?|$)/i.test(h));
      if (ok.length) {
        const to = ok[Math.floor(rng(seed * 31 + batch)() * ok.length)];
        steps.push({ i: steps.length + 1, t: Date.now() - t0, url: page.url(), type: 'vandring', note: to });
        await page.goto(to, { waitUntil: 'domcontentloaded', timeout: 30000 }).catch(() => {});
        await page.waitForLoadState('load', { timeout: 15000 }).catch(() => {});
      }
    }
    if (findings.some((f) => !f.shot)) {
      await snap('fynd');
      for (const f of findings) if (!f.shot) f.shot = shots.at(-1)?.file;
    }
  }

  await Promise.all(checks);
  const hasFindings = findings.length > 0;
  const tracePath = path.join(traceRoot, `${id}.zip`);
  if (hasFindings) fs.mkdirSync(traceRoot, { recursive: true });
  await context.tracing.stop(hasFindings ? { path: tracePath } : {});
  const video = page.video();
  await page.close().catch(() => {});
  let videoFile = null;
  if (video) {
    if (hasFindings) {
      try {
        await video.saveAs(path.join(dir, 'video.webm'));
        videoFile = 'video.webm';
        // iPhone/Safari spelar inte WebM – gör en MP4 om ffmpeg finns
        const mp4 = await toMp4(path.join(dir, 'video.webm'), path.join(dir, 'video.mp4'));
        if (mp4) { fs.rmSync(path.join(dir, 'video.webm')); videoFile = 'video.mp4'; }
      } catch (e) {
        console.warn(`  (ingen video: ${e.message.split('\n')[0]})`);
      }
    }
  }
  await context.close();
  await browser.close();
  fs.rmSync(tmpVideo, { recursive: true, force: true });
  if (!hasFindings) {
    // inga fynd: behåll bara första skärmdumpen som bakgrund
    for (const s of shots.slice(1)) fs.rmSync(path.join(dir, s.file), { force: true });
    shots.splice(1);
  }

  return {
    id, page: pagePath, startUrl, device: deviceName, browser: device.defaultBrowserType,
    viewport: device.viewport, seed, durationMs: Date.now() - t0,
    steps, findings, shots, video: videoFile, trace: hasFindings ? path.basename(tracePath) : null,
    replay: `node kaos.mjs --page "${pagePath}" --device "${deviceName}" --seed ${seed} --actions ${actions}`,
  };
}

// Körs i webbläsaren
async function unleash({ seed, nb, delay }) {
  const g = window.gremlins;
  const log = (...a) => {
    if (a[0] !== 'gremlin') return;
    const at = a.indexOf('at');
    const nums = a.filter((v) => typeof v === 'number');
    const kind = String(a[1]).trim().replace(' type', '');
    const e = { type: kind };
    if (kind === 'clicker' || kind === 'toucher') e.action = a[2];
    if (kind === 'typer') e.action = `tangent "${a[2]}"`;
    if (kind === 'typer') e.key = String(a[2]);
    if (kind === 'formFiller') {
      e.action = a.slice(2).filter((v) => typeof v === 'string').join(' ').slice(0, 60);
      e.value = String(a[3] ?? '').slice(0, 200);
      const el = a.find((v) => v && v.nodeType === 1);
      if (el) { e.target = describe(el); const r = el.getBoundingClientRect(); e.x = Math.round(r.x + r.width / 2); e.y = Math.round(r.y + r.height / 2); }
    }
    if (kind === 'scroller') e.action = 'scroll';
    const xy = at > -1 ? a.slice(at + 1).filter((v) => typeof v === 'number') : nums;
    if (xy.length >= 2 && e.x === undefined) { e.x = Math.round(xy[0]); e.y = Math.round(xy[1]); }
    if ((kind === 'clicker' || kind === 'toucher' || kind === 'typer') && Number.isFinite(e.x)) e.target = describe(document.elementFromPoint(e.x, e.y));
    window.__kaosLog(e);
  };
  // Beskriv elementet så att ett test kan hitta det med getByRole/locator i stället för koordinater
  function describe(el) {
    if (!el || el.nodeType !== 1) return null;
    const t = el.closest('a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=tab],[role=menuitem],[role=checkbox],[role=switch],label') || el;
    const tag = t.tagName.toLowerCase();
    const inputRoles = { checkbox: 'checkbox', radio: 'radio', submit: 'button', button: 'button', reset: 'button', search: 'searchbox', range: 'slider' };
    const role = t.getAttribute('role')
      || { a: 'link', button: 'button', select: 'combobox', textarea: 'textbox', summary: 'button' }[tag]
      || (tag === 'input' ? inputRoles[t.type] || 'textbox' : null);
    const name = (t.getAttribute('aria-label') || t.labels?.[0]?.innerText || t.getAttribute('placeholder')
      || t.innerText || t.getAttribute('title') || t.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 80);
    return { tag, role, name, id: t.id || null, href: tag === 'a' ? t.getAttribute('href') : null, interactive: t !== el || !!role };
  }
  const noop = () => {};
  await g.createHorde({
    species: [
      g.species.clicker({ clickTypes: ['click', 'click', 'click', 'dblclick'], showAction: () => {}, log: true }),
      g.species.toucher({ touchTypes: ['tap', 'tap', 'doubletap', 'gesture'], showAction: () => {}, log: true }),
      g.species.formFiller({ showAction: () => {}, log: true }),
      g.species.scroller({ log: true }),
      g.species.typer({ log: true }),
    ],
    mogwais: [g.mogwais.alert(), g.mogwais.gizmo({ maxErrors: 1000 })],
    strategies: [g.strategies.distribution({ distribution: [0.3, 0.25, 0.15, 0.2, 0.1], delay, nb })],
    randomizer: new g.Chance(seed),
    logger: { log, info: noop, warn: noop, error: noop },
  }).unleash();
}

// Videor tar mest plats – sopa dem efter keepVideoDays, resten av körningen (steg, bilder, tester) sparas
function pruneVideos() {
  const days = cfg.keepVideoDays ?? 3;
  const limit = Date.now() - days * 86400000;
  let removed = 0;
  for (const run of fs.readdirSync(path.join(outRoot, 'runs'))) {
    const file = path.join(outRoot, 'runs', run, 'result.json');
    if (!fs.existsSync(file)) continue;
    const res = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (new Date(res.date).getTime() > limit) continue;
    let changed = false;
    for (const s of res.sessions) {
      if (!s.video) continue;
      fs.rmSync(path.join(outRoot, 'runs', run, s.id, s.video), { force: true });
      s.video = null;
      s.videoRemoved = true;
      changed = true;
      removed++;
    }
    if (changed) fs.writeFileSync(file, JSON.stringify(res, null, 1));
  }
  if (removed) console.log(`Sopade ${removed} videor äldre än ${days} dagar`);
}

function updateIndex(summary) {
  const file = path.join(outRoot, 'index.json');
  let idx = [];
  try { idx = JSON.parse(fs.readFileSync(file, 'utf8')); } catch {}
  idx = [summary, ...idx.filter((r) => r.runId !== summary.runId)];
  for (const old of idx.slice(cfg.keepRuns)) fs.rmSync(path.join(outRoot, 'runs', old.runId), { recursive: true, force: true });
  fs.writeFileSync(file, JSON.stringify(idx.slice(0, cfg.keepRuns), null, 1));
}

function parseArgs(a) {
  const o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2);
    o[k] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
  }
  return o;
}
function todaySeed() { const d = new Date(); return Number(`${d.getUTCFullYear() % 100}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`) * 100; }
function slug(s) { return s.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'start'; }
function pathOf(u) { try { const x = new URL(u); return x.pathname + x.search; } catch { return u; } }
function countBy(arr, k) { return arr.reduce((o, x) => ((o[x[k]] = (o[x[k]] || 0) + 1), o), {}); }

// curl i stället för fetch: Node-fetch skickar inte alltid Origin, och socket.riksdagen.se speglar bara godkända origins.
async function verifyCors(url, origin) {
  const { execFile } = await import('node:child_process');
  return new Promise((resolve) => {
    execFile('curl', ['-s', '-o', '/dev/null', '-D', '-', '-m', '8', '-H', `Origin: ${origin}`, url], (err, out) => {
      if (err && !out) return resolve(undefined); // gick inte att verifiera
      const m = /^access-control-allow-origin:\s*(.+)$/im.exec(out || '');
      resolve(m ? m[1].trim() : null);
    });
  });
}

async function toMp4(src, dest) {
  const { execFile } = await import('node:child_process');
  return new Promise((resolve) => {
    execFile('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '30',
      '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-movflags', '+faststart', dest],
    (err) => resolve(!err && fs.existsSync(dest)));
  });
}

// Seedad slump (mulberry32) – samma seed ger samma sidval och vandringar
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function pickFromSitemap(count, seed, exclude) {
  const r = rng(seed);
  const locs = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  const { gunzipSync } = await import('node:zlib');
  // Hämta text, packa upp gzip (riksdagen.se använder .xml.gz)
  const get = async (u) => {
    const x = await fetch(u, { signal: AbortSignal.timeout(30000) });
    if (!x.ok) return '';
    const buf = Buffer.from(await x.arrayBuffer());
    return (buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf) : buf).toString('utf8');
  };
  try {
    // Sitemapens adress står i robots.txt
    const robots = await get(`${cfg.baseUrl}/robots.txt`).catch(() => '');
    const fromRobots = [...robots.matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1]);
    let xml = await get(cfg.sitemapUrl || fromRobots[0] || `${cfg.baseUrl}/sitemap.xml`);
    let urls = locs(xml);
    if (/<sitemapindex/i.test(xml)) {
      // index med flera sitemaps – hämta några slumpade
      // alla delsitemaps – dokumenten dominerar, så vi blandar per sektion nedan
      urls = (await Promise.all(urls.map((u) => get(u).then(locs).catch(() => [])))).flat();
    }
    const cands = [...new Set(urls)]
      .filter((u) => { try { const x = new URL(u); return cfg.allowedHosts.includes(x.hostname) && x.pathname.startsWith('/sv/') && !/\.(pdf|docx?|xlsx?|zip)$/i.test(x.pathname); } catch { return false; } })
      .map((u) => { const x = new URL(u); return x.pathname + x.search; })
      .filter((p) => !exclude.has(p));
    // Gruppera per sektion och plocka runt-runt, så att inte bara dokument väljs (högst var tredje)
    const section = (p) => (p.includes('/dokument/') ? 'dokument' : p.split('/')[2] || 'start');
    const groups = {};
    for (const p of cands) (groups[section(p)] ||= []).push(p);
    const maxDocs = Math.max(1, Math.floor(count / 3));
    const order = Object.keys(groups).sort(() => r() - 0.5);
    const out = [];
    let docs = 0;
    for (let round = 0; out.length < count && round < 50; round++) {
      for (const g of order) {
        if (out.length >= count || !groups[g].length) continue;
        if (g === 'dokument' && docs >= maxDocs) continue;
        out.push(groups[g].splice(Math.floor(r() * groups[g].length), 1)[0]);
        if (g === 'dokument') docs++;
      }
    }
    console.log(`Sitemap: ${cands.length} sidor i ${order.length} sektioner (${order.map((g) => `${g} ${groups[g].length}`).slice(0, 8).join(', ')}…)`);
    return out;
  } catch (e) {
    console.warn(`Sitemap gick inte att läsa (${e.message}) – kör bara fasta sidor`);
    return [];
  }
}
