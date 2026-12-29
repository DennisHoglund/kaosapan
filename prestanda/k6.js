// Motorn. Testfall, last och gränsvärden ligger i config.json – den här filen behöver sällan ändras.
//   k6 run -e TEST=bas -e MILJO=prod -e PROFIL=verifiera prestanda/k6.js
//   Går före config: BAS, DATA, TAKT, TID, VILA
import http from 'k6/http';
import exec from 'k6/execution';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const cfg = JSON.parse(open('./config.json'));
const sidor = JSON.parse(open('./sidor.json'));
const valj = (grupp, namn) => { if (!cfg[grupp][namn]) throw new Error(`Okänt val "${namn}" i ${grupp}. Finns: ${Object.keys(cfg[grupp]).join(', ')}`); return cfg[grupp][namn]; };

const miljo = valj('miljoer', __ENV.MILJO || 'prod');
const test = valj('tester', __ENV.TEST || 'bas');
const profil = valj('profiler', __ENV.PROFIL || 'verifiera');
const utanSlash = (u) => (u || '').replace(/\/$/, '');
const VARDAR = { bas: utanSlash(__ENV.BAS || miljo.bas), data: utanSlash(__ENV.DATA || miljo.data) };
const TAKT = Number(__ENV.TAKT || profil.takt);
const TID = __ENV.TID || test.tid || profil.tid;

// Skydd: prods tak gäller så fort någon adress pekar på prod, vilken miljö man än säger
const prod = cfg.miljoer.prod;
const motProd = Object.values(VARDAR).some((v) => v && [prod.bas, prod.data, prod.bas.replace('www.', '')].includes(v));
const tak = motProd ? prod.maxTakt : miljo.maxTakt;
if (TAKT > tak && __ENV.PROD_GODKAND !== 'ja') throw new Error(`TAKT=${TAKT} är över taket ${tak}. Avtalat fönster med drift? Sätt PROD_GODKAND=ja.`);

const svarstid = new Trend('svarstid', true);
const htmlKb = new Trend('svar_kb');
const bildKb = new Trend('tung_bild_kb');
const statuskoder = new Counter('statuskoder');
// Filer hämtas bara från de här värdarna. I testmiljön hoppas alltså länkar till prods bildserver över, om man inte själv lägger till dem.
const vard = (u) => (u.match(/^https?:\/\/([^/]+)/) || [])[1];
const RESURSVARDAR = __ENV.RESURSVARDAR ? __ENV.RESURSVARDAR.split(',') : miljo.resursvardar && !__ENV.BAS ? miljo.resursvardar : [vard(VARDAR.bas)];
const HUVUD = { 'Accept-Encoding': 'gzip, br', 'User-Agent': 'k6-prestandatest' };

const granser = { checks: [`rate>${cfg.gemensamt.godkandaKontroller}`], dropped_iterations: [`count<${cfg.gemensamt.overhoppade}`], 'statuskoder{kod:429}': ['count<1'] };
const somGranser = (g) => Object.entries(g || {}).map(([matt, ms]) => `${matt}<${ms}`);
const scenarios = {};
for (const [namn, s] of Object.entries(test.scenarier)) {
  if (!VARDAR[s.vard || 'bas']) throw new Error(`Adress saknas för ${namn}. Ange -e ${s.vard === 'data' ? 'DATA' : 'BAS'}=https://…`);
  const perMinut = Math.max(1, Math.round(TAKT * (s.andel || 1) * 60));
  const vu = Math.ceil(perMinut / 60) * 3 + 2;
  scenarios[namn] = { executor: 'constant-arrival-rate', exec: 'kor', rate: perMinut, timeUnit: '1m', duration: TID, preAllocatedVUs: vu, maxVUs: vu * 5 };
  granser[`svarstid{del:${namn}}`] = somGranser(s.granser);
  granser[`svar_kb{del:${namn}}`] = ['max>0'];
  if (s.faser) for (const fas of ['forsta30s', 'sedan']) granser[`svarstid{fas:${fas}}`] = ['max>=0'];
  if (s.resurser) {
    granser['svarstid{del:hela_besoket}'] = somGranser(s.resurser.helaBesoket.granser);
    for (const [id, d] of Object.entries(s.resurser.delar)) granser[`svarstid{del:${id}}`] = somGranser(d.granser);
  }
  if (s.forhamtningar) granser['svarstid{del:forhamtning}'] = somGranser(s.forhamtningar.granser);
}
// Taggarna följer med i rådatan, så att rapport.mjs vet vad som kördes
const tags = { test: __ENV.TEST || 'bas', miljo: motProd ? 'prod' : __ENV.MILJO || 'prod', takt: String(TAKT), tid: TID };
export const options = { tags, scenarios, thresholds: granser, setupTimeout: '10m', summaryTrendStats: ['min', 'med', 'p(95)', 'p(99)', 'max', 'count'] };

const listan = (s) => (Array.isArray(s.sidor) ? s.sidor : s.sidor === 'populara' ? cfg.popularaSidor : sidor[s.sidor.replace('typ:', '')]);
const slump = (a) => a[Math.floor(Math.random() * a.length)];
const fyll = (mall) => mall
  .replace('{unik}', () => `${Date.now().toString(36)}${exec.vu.idInTest}x${exec.scenario.iterationInTest}`)
  .replace('{ord}', () => encodeURIComponent(slump(cfg.sidtyper.sok.ord)))
  .replace(/\{tal:(\d+)-(\d+)\}/, (_, a, b) => Number(a) + Math.floor(Math.random() * (b - a + 1)));

export function setup() {
  if (test.vantaUtCache) {
    const s = Number(__ENV.VILA || cfg.cache.livslangdSekunder + cfg.cache.marginalSekunder);
    console.log(`Väntar ${s} s så att cachen går ut`); sleep(s);
  }
  if (test.varmUpp) for (const s of Object.values(test.scenarier)) {
    if (String(s.sidor).startsWith('typ:')) continue;
    for (let i = 0; i < 3; i++) listan(s).forEach((v) => http.get(VARDAR[s.vard || 'bas'] + fyll(v), { headers: HUVUD, tags: { name: 'uppvarmning' } }));
  }
}

export function kor() {
  const del = exec.scenario.name, s = test.scenarier[del], bas = VARDAR[s.vard || 'bas'];
  const lista = listan(s), sekund = Math.round((Date.now() - exec.scenario.startTime) / 1000);
  const vag = fyll(lista[exec.scenario.iterationInTest % lista.length] + (s.tillagg || ''));
  const vantad = s.status || 200, maste = s.maste || cfg.sida.maste;
  const taggar = s.faser ? { del, fas: sekund < 30 ? 'forsta30s' : 'sedan' } : { del };

  const borjan = Date.now();
  const r = http.get(bas + vag, { headers: HUVUD, tags: { ...taggar, name: del }, responseCallback: http.expectedStatuses(vantad) });
  const text = r.body || '', titel = (text.match(/<title[^>]*>([^<]*)/) || [])[1] || '';
  svarstid.add(r.timings.duration, taggar); htmlKb.add(text.length / 1024, taggar); statuskoder.add(1, { kod: String(r.status) });
  const ok = check(r, {
    'väntad statuskod': () => r.status === vantad,
    'rätt innehåll': () => text.includes(maste),
    'inte spärrsida': () => !titel.toLowerCase().includes(cfg.sida.sparrtitel),
  }, { del });
  if (!ok) console.warn(`${del}: ${r.status} ${vag} titel="${titel}"`);
  if (s.loggaOver && r.timings.duration > s.loggaOver) console.log(`TOPP vid ${sekund} s: ${Math.round(r.timings.duration)} ms`);
  if (s.forhamtningar) forhamta(bas, text);
  if (s.resurser) { hamtaResurser(bas, text, s.resurser); svarstid.add(Date.now() - borjan, { del: 'hela_besoket' }); }
}

// Gör som webbläsaren: hämtar data för huvudmenyns sidor. Meny och build-id läses ur sidan, så inget behöver uppdateras vid deploy.
function forhamta(bas, html) {
  const id = (html.match(/"buildId":"([^"]+)"/) || [])[1];
  const meny = [...new Set([...html.matchAll(/href="(?:https?:\/\/[^"/]+)?\/(sv\/[a-z-]+)\/"/g)].map((m) => m[1]))].slice(0, 10);
  if (!check(null, { 'meny och build-id hittade': () => !!id && meny.length > 0 })) return;
  const headers = { ...HUVUD, 'x-nextjs-data': '1', 'x-middleware-prefetch': '1', purpose: 'prefetch' };
  http.batch(meny.map((m) => ['GET', `${bas}/_next/data/${id}/${m}.json`, null, { headers, tags: { name: 'forhamtning' } }]))
    .forEach((x) => { svarstid.add(x.timings.duration, { del: 'forhamtning' }); check(x, { 'förhämtning 200': () => x.status === 200 }); });
}

// Motsvarar Gatlings inferHtmlResources: läser ut det som står i HTML-sidan och hämtar det parallellt (högst 6 per värd, som en webbläsare).
// Filer som JavaScript laddar senare, och bilder med loading="lazy", kommer inte med.
function hamtaResurser(bas, html, val) {
  const adresser = resurserI(html, val.skarmbredd).map((u) => (u.startsWith('//') ? `https:${u}` : u.startsWith('/') ? bas + u : u)).filter((u) => /^https?:/.test(u) && RESURSVARDAR.includes(vard(u)));
  const unika = [...new Set(adresser)];
  if (!check(unika, { 'sidan har resurser': (u) => u.length > 0 })) return;
  const delen = (u) => Object.keys(val.delar).find((id) => new RegExp(val.delar[id].monster).test(u));
  http.batch(unika.map((u) => ['GET', u, null, { headers: HUVUD, responseType: 'binary', tags: { name: delen(u) } }])).forEach((x, i) => {
    const del = delen(unika[i]);
    svarstid.add(x.timings.duration, { del });
    if (!check(x, { 'resurs 200': () => x.status === 200 })) console.warn(`resurs ${x.status} ${unika[i]}`);
    const kb = x.body ? x.body.byteLength / 1024 : 0;
    if (del !== 'fil' && kb > val.tungBildKb) bildKb.add(kb, { fil: unika[i], sida: (html.match(/<title[^>]*>([^<]*)/) || [])[1] || '' });
  });
}

function resurserI(html, bredd) {
  const attr = (tagg, namn) => ((tagg.match(new RegExp(`\\s${namn}="([^"]*)"`, 'i')) || [])[1] || '').replace(/&amp;/g, '&');
  const ut = [];
  for (const [t] of html.matchAll(/<script\b[^>]*>/gi)) if (attr(t, 'src') && !/\snomodule/i.test(t)) ut.push(attr(t, 'src'));
  for (const [t] of html.matchAll(/<link\b[^>]*>/gi)) if (/^(stylesheet|preload)$/i.test(attr(t, 'rel')) && !/^image$/i.test(attr(t, 'as'))) ut.push(attr(t, 'href'));
  for (const [t] of html.matchAll(/<img\b[^>]*>/gi)) if (!/loading="lazy"/i.test(t)) ut.push(valjBild(attr(t, 'src'), attr(t, 'srcset'), attr(t, 'sizes'), bredd));
  return ut.filter(Boolean);
}

// Väljer bildstorlek ur srcset ungefär som webbläsaren gör på en vanlig skärm (1x)
function valjBild(src, srcset, sizes, bredd) {
  const val = srcset.split(/,\s+/).map((v) => v.trim().split(/\s+/)).filter((v) => v[0]).map(([u, d]) => ({ u, d: d || '1x' }));
  if (!val.length) return src;
  if (!val[0].d.endsWith('w')) return (val.find((v) => v.d === '1x') || val[0]).u;
  let mal = bredd;
  for (const del of sizes.split(',')) {
    const min = del.match(/min-width:\s*(\d+)/), max = del.match(/max-width:\s*(\d+)/), m = del.match(/([\d.]+)(px|vw)\s*$/);
    if (m && (!min || bredd >= Number(min[1])) && (!max || bredd <= Number(max[1]))) { mal = m[2] === 'vw' ? (bredd * m[1]) / 100 : Number(m[1]); break; }
  }
  const sorterad = val.sort((a, b) => parseInt(a.d) - parseInt(b.d));
  return (sorterad.find((v) => parseInt(v.d) >= mal) || sorterad[sorterad.length - 1]).u;
}
