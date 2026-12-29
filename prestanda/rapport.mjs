// Gör rapport.html av rådatan från k6.   node prestanda/rapport.mjs [mapp]
//   k6 run --out json=resultat/bas.json.gz …   lägger rådatan i mappen (standard: resultat)
//   historik.json i samma mapp fylls på vid varje körning. Spara den mellan körningarna för att få trenden.
import { createReadStream, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createGunzip } from 'node:zlib';
import { createInterface } from 'node:readline';
import { join } from 'node:path';

const mapp = process.argv[2] || 'resultat';
const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url)));
const filer = readdirSync(mapp).filter((f) => /\.json\.gz$/.test(f));
if (!filer.length) { console.error(`Inga *.json.gz i ${mapp}. Kör k6 med --out json=${mapp}/<test>.json.gz`); process.exit(1); }

// ---------- Läs rådatan ----------
async function las(fil) {
  const k = { delar: {}, kontroller: {}, koder: {}, tunga: {}, anrop: 0, overhoppade: 0, start: Infinity, slut: 0 };
  for await (const rad of createInterface({ input: createReadStream(join(mapp, fil)).pipe(createGunzip()), crlfDelay: Infinity })) {
    if (!rad.includes('"Point"')) continue;
    const { metric, data } = JSON.parse(rad), tag = data.tags || {}, tid = Date.parse(data.time);
    k.test ||= tag.test; k.miljo ||= tag.miljo; k.takt ||= tag.takt; k.tid ||= tag.tid;
    if (metric === 'svarstid') { (k.delar[tag.del] ||= []).push([tid, data.value]); k.start = Math.min(k.start, tid); k.slut = Math.max(k.slut, tid); }
    else if (metric === 'checks') { const c = (k.kontroller[tag.check] ||= [0, 0]); c[data.value ? 0 : 1]++; }
    else if (metric === 'http_reqs') { k.anrop += data.value; k.koder[tag.status] = (k.koder[tag.status] || 0) + data.value; }
    else if (metric === 'tung_bild_kb') k.tunga[tag.fil] = { kb: data.value, sida: tag.sida };
    else if (metric === 'dropped_iterations') k.overhoppade += data.value;
  }
  return k;
}
const percentil = (sorterad, p) => { const i = (sorterad.length - 1) * p, g = Math.floor(i); return sorterad[g] + ((sorterad[g + 1] ?? sorterad[g]) - sorterad[g]) * (i - g); };
const matt = (s, namn) => (namn === 'med' ? percentil(s, 0.5) : namn === 'max' ? s.at(-1) : percentil(s, Number(namn.match(/[\d.]+/)[0]) / 100));

const ordning = Object.keys(cfg.tester), korningar = [];
for (const f of filer) {
  const k = await las(f), def = cfg.tester[k.test];
  if (!def) { console.warn(`Hoppar över ${f}: testet "${k.test}" finns inte i config.json`); continue; }
  const beskrivning = {};
  for (const [id, s] of Object.entries(def.scenarier)) { beskrivning[id] = s; if (s.forhamtningar) beskrivning.forhamtning = s.forhamtningar; if (s.resurser) Object.assign(beskrivning, { hela_besoket: s.resurser.helaBesoket }, s.resurser.delar); }
  k.def = def;
  k.rader = Object.entries(beskrivning).filter(([id]) => k.delar[id]?.length).map(([id, s]) => {
    const varden = k.delar[id].map((p) => p[1]).sort((a, b) => a - b);
    const granser = Object.entries(s.granser || {}).map(([m, grans]) => ({ m, grans, varde: matt(varden, m), ok: matt(varden, m) < grans }));
    return { id, namn: s.namn || id, antal: varden.length, med: matt(varden, 'med'), p95: matt(varden, 'p(95)'), max: varden.at(-1), granser, punkter: k.delar[id].map(([t, v]) => [(t - k.start) / 1000, v]).sort((a, b) => a[0] - b[0]) };
  });
  const [ja, nej] = Object.values(k.kontroller).reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);
  k.fel = [];
  if (ja + nej && ja / (ja + nej) <= cfg.gemensamt.godkandaKontroller) k.fel.push('För många svar var fel');
  if (k.overhoppade >= cfg.gemensamt.overhoppade) k.fel.push(`Testmaskinen hann inte med ${k.overhoppade} anrop, så tiderna går inte att lita på`);
  if (k.koder['429']) k.fel.push(`${k.koder['429']} anrop stoppades av rate limit (429)`);
  k.missar = Object.entries(k.kontroller).filter(([, c]) => c[1]).map(([namn, c]) => `${namn}: ${c[1]} av ${c[0] + c[1]} underkända`);
  k.ok = !k.fel.length && k.rader.every((r) => r.granser.every((g) => g.ok));
  korningar.push(k);
}
if (!korningar.length) { console.error('Ingen körning gick att läsa'); process.exit(1); }
korningar.sort((a, b) => a.ok - b.ok || ordning.indexOf(a.test) - ordning.indexOf(b.test));

// ---------- Historik ----------
const histFil = join(mapp, 'historik.json');
const historik = existsSync(histFil) ? JSON.parse(readFileSync(histFil)) : [];
const jamforbar = (k, r) => historik.filter((h) => h.test === k.test && h.miljo === k.miljo && h.takt === k.takt && h.del === r.id && h.start < k.start).sort((a, b) => a.start - b.start);
for (const k of korningar) for (const r of k.rader) { r.tidigare = jamforbar(k, r); }
for (const k of korningar) for (const r of k.rader) if (!historik.some((h) => h.test === k.test && h.del === r.id && h.start === k.start)) historik.push({ test: k.test, miljo: k.miljo, takt: k.takt, del: r.id, start: k.start, med: Math.round(r.med), p95: Math.round(r.p95) });
writeFileSync(histFil, JSON.stringify(historik.slice(-5000)));

// ---------- Rita ----------
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const ms = (v) => (v < 1000 ? `${Math.round(v)} ms` : `${(v / 1000).toLocaleString('sv-SE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s`);
const tal = (n) => n.toLocaleString('sv-SE');
const mattnamn = { med: 'median', 'p(95)': '95 av 100', 'p(99)': '99 av 100', max: 'långsammast' };
const klocka = (t, val) => new Date(t).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', ...val });
const IKON = { ok: '<svg class="ikon" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>', fel: '<svg class="ikon" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg>' };
const status = (ok, text) => `<span class="status ${ok ? 'ok' : 'fel'}">${ok ? IKON.ok : IKON.fel}${text}</span>`;

const URVAL = 500;
function urval(p, grans) { // alla långsamma behålls så långt det går, resten glesas ut jämnt
  if (p.length <= URVAL) return p;
  const lang = p.filter((x) => x[1] >= grans).sort((a, b) => b[1] - a[1]).slice(0, URVAL / 2), med = new Set(lang), ovr = p.filter((x) => !med.has(x)), steg = ovr.length / (URVAL / 2);
  return [...lang, ...Array.from({ length: URVAL / 2 }, (_, i) => ovr[Math.floor(i * steg)])].sort((a, b) => a[0] - b[0]);
}
function diagram(r, langd) {
  const B = 640, H = 190, v = 52, h = 24, o = 14, n = 26, grans = r.granser.at(-1)?.grans;
  const hojd = Math.max(r.max, grans || 0) * 1.08, steg = [50, 100, 200, 250, 500, 1000, 2000, 5000, 10000, 20000].find((s) => hojd / s <= 4) || hojd;
  const x = (s) => v + (s / langd) * (B - v - h), y = (m) => H - n - (m / hojd) * (H - n - o);
  const linjer = []; for (let m = 0; m <= hojd; m += steg) linjer.push(`<line class="rut" x1="${v}" x2="${B - h}" y1="${y(m)}" y2="${y(m)}"/><text class="ax" x="${v - 7}" y="${y(m) + 4}" text-anchor="end">${m ? ms(m) : 0}</text>`);
  const tsteg = [5, 10, 15, 30, 60, 120, 300, 600, 1800].find((s) => langd / s <= 6) || langd, tid = [];
  for (let s = 0; s <= langd; s += tsteg) tid.push(`<text class="ax" x="${x(s)}" y="${H - 7}" text-anchor="middle">${langd > 180 ? `${(s / 60).toLocaleString('sv-SE')} min` : `${s} s`}</text>`);
  const p = urval(r.punkter, grans || Infinity);
  return `<figure><figcaption>${esc(r.namn)}: svarstid under körningen${p.length < r.punkter.length ? ` (${tal(p.length)} av ${tal(r.punkter.length)} anrop visas, de långsammaste är med)` : ''}</figcaption>
<svg class="dia${p.length > 200 ? ' tat' : ''}" viewBox="0 0 ${B} ${H}" role="img" aria-label="${esc(r.namn)}: median ${ms(r.med)}, långsammast ${ms(r.max)}">${linjer.join('')}${tid.join('')}
${p.map(([s, m]) => `<circle${grans && m >= grans ? ' class="over"' : ''} cx="${x(s).toFixed(1)}" cy="${y(m).toFixed(1)}" r="${p.length > 200 ? 3 : 4}" data-t="${ms(m)} efter ${Math.round(s)} s"/>`).join('')}
${grans ? `<line class="grans" x1="${v}" x2="${B - h}" y1="${y(grans)}" y2="${y(grans)}"/><text class="granstext" x="${B - h}" y="${y(grans) - 5}" text-anchor="end">gräns ${ms(grans)}</text>` : ''}</svg></figure>`;
}
function trend(r) {
  const p = [...r.tidigare.map((h) => h.p95), r.p95].slice(-20);
  if (p.length < 2) return '<span class="dov">första körningen</span>';
  const forra = p.at(-2), andring = Math.round((r.p95 / forra - 1) * 100), text = Math.abs(andring) < 10 ? 'ungefär som förra' : `${andring > 0 ? '+' : '−'}${Math.abs(andring)} % mot förra`;
  if (p.length < 3) return text;
  const topp = Math.max(...p), xy = p.map((m, i) => `${(2 + (i / (p.length - 1)) * 76).toFixed(1)},${(20 - (m / topp) * 17).toFixed(1)}`);
  return `<svg class="spark" viewBox="0 0 82 22" role="img" aria-label="Trend för 95 av 100, ${p.length} körningar"><polyline points="${xy.join(' ')}"/><circle cx="${xy.at(-1).split(',')[0]}" cy="${xy.at(-1).split(',')[1]}" r="2.5"/></svg>${text}`;
}
const tungaBilder = (k) => {
  const t = Object.entries(k.tunga).sort((a, b) => b[1].kb - a[1].kb).slice(0, 10);
  return t.length ? `<h3>Tunga bilder</h3><div class="rull"><table><thead><tr><th class="n">Storlek</th><th>Sida</th><th>Bild</th></tr></thead><tbody>${t.map(([u, b]) => `<tr><td class="n">${tal(Math.round(b.kb))} kB</td><td class="brett">${esc(b.sida)}</td><td class="adress"><a href="${esc(u)}">${esc(u.replace(/^https?:\/\//, ''))}</a></td></tr>`).join('')}</tbody></table></div>` : '';
};
const kort = (k) => {
  const langd = Math.max(1, (k.slut - k.start) / 1000), roda = k.rader.filter((r) => r.granser.some((g) => !g.ok));
  const visa = roda.length ? roda : [k.rader[0]], ovriga = k.rader.filter((r) => !visa.includes(r));
  return `<section class="test" id="${k.test}"><header><h2>${esc(k.def.namn || k.test)}</h2>${status(k.ok, k.ok ? 'Klarar gränserna' : 'Klarar inte gränserna')}</header>
<p class="syfte">${esc(k.def.syfte)}${/[.?!]$/.test(k.def.syfte) ? '' : '.'} ${tal(k.anrop)} anrop, start ${klocka(k.start, { hour: '2-digit', minute: '2-digit' })}.</p>
${[...k.fel, ...k.missar].map((f) => `<p class="obs">${esc(f)}</p>`).join('')}
<div class="rull"><table><thead><tr><th>Del</th><th class="n">Anrop</th><th class="n">Median</th><th class="n">95 av 100</th><th class="n">Långsammast</th><th>Gräns</th><th>Trend (95 av 100)</th></tr></thead><tbody>
${k.rader.map((r) => `<tr><th scope="row">${esc(r.namn)}</th><td class="n">${tal(r.antal)}</td><td class="n">${ms(r.med)}</td><td class="n">${ms(r.p95)}</td><td class="n">${ms(r.max)}</td><td>${r.granser.map((g) => `<div>${status(g.ok, `${mattnamn[g.m] || g.m} under ${ms(g.grans)}${g.ok ? '' : `, blev ${ms(g.varde)}`}`)}</div>`).join('')}</td><td>${trend(r)}</td></tr>`).join('')}
</tbody></table></div>
<div class="dior">${visa.map((r) => diagram(r, langd)).join('')}</div>
${ovriga.length ? `<details><summary>Visa diagram för ${ovriga.length} ${ovriga.length === 1 ? 'del' : 'delar'} till</summary><div class="dior">${ovriga.map((r) => diagram(r, langd)).join('')}</div></details>` : ''}
${tungaBilder(k)}
${k.ok || !k.def.omRod ? '' : `<p class="tips"><strong>Att undersöka:</strong> ${esc(k.def.omRod)}</p>`}</section>`;
};

const roda = korningar.filter((k) => !k.ok).length, alla = korningar.length, start = Math.min(...korningar.map((k) => k.start));
const miljoer = [...new Set(korningar.map((k) => k.miljo))], takter = [...new Set(korningar.map((k) => k.takt))];
const ejKorda = ordning.filter((t) => !korningar.some((k) => k.test === t));
const lagt = korningar.every((k) => Number(k.takt) <= cfg.miljoer.prod.maxTakt);
const html = `<!DOCTYPE html><html lang="sv"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Prestandarapport ${klocka(start, { dateStyle: 'short' })}</title><style>
:root{--yta:#fff;--sida:#f3f5f7;--text:#14202b;--dov:#566370;--linje:#dbe1e6;--data:#2a78d6;--fel:#b3261e;--felyta:#fdeeec;--ok:#0b6b3a;--okyta:#e8f5ed;--topp:#12324f}
@media(prefers-color-scheme:dark){:root{--yta:#18212a;--sida:#0f161d;--text:#e8edf1;--dov:#a3b0bb;--linje:#303c47;--data:#5b9ff0;--fel:#ff9a90;--felyta:#3a1d1b;--ok:#7bd3a0;--okyta:#16321f;--topp:#0b2338}}
*{box-sizing:border-box}body{margin:0;background:var(--sida);color:var(--text);font:16px/1.5 "Segoe UI",system-ui,-apple-system,sans-serif}
.topp{background:var(--topp);color:#fff;padding:28px 0 30px}.bredd{max-width:1040px;margin:0 auto;padding:0 20px}h1{font-size:clamp(26px,4.4vw,38px);line-height:1.15;margin:0 0 10px;text-wrap:balance;max-width:22ch}.topp p{margin:0;color:#d5e0ea;max-width:68ch}
main{padding:24px 20px 48px!important}.test,.oversikt,.las{background:var(--yta);border:1px solid var(--linje);border-radius:6px;padding:20px;margin:0 0 20px}
h2{font-size:21px;line-height:1.25;margin:0}.test header{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between}.syfte{color:var(--dov);margin:6px 0 14px;max-width:72ch}
.status{display:inline-flex;align-items:center;gap:6px;color:var(--ok)}.status.fel{color:var(--fel)}.test header .status{padding:3px 11px 3px 8px;border-radius:4px;background:var(--okyta);font-weight:600}.test header .status.fel{background:var(--felyta)}
.ikon{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.rull{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;padding:8px 14px 8px 0;border-top:1px solid var(--linje);vertical-align:top}thead th{border-top:0;color:var(--dov);font-weight:500;font-size:14px;white-space:nowrap}tbody th{font-weight:500;min-width:130px}.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td{white-space:nowrap}td.brett{white-space:normal}
.test h3{font-size:16px;margin:20px 0 6px}.adress{white-space:normal;overflow-wrap:anywhere;min-width:180px}.adress a{color:var(--data)}.oversikt a{color:inherit}.oversikt h2{margin-bottom:8px}.obs{background:var(--felyta);color:var(--fel);padding:8px 12px;border-radius:4px;margin:0 0 10px}.tips{margin:14px 0 0;max-width:72ch}
.dior{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr));gap:16px 24px;margin-top:18px}figure{margin:0;min-width:0}figcaption{font-size:14px;color:var(--dov);margin-bottom:4px}.dia{width:100%;height:auto;display:block;touch-action:pan-y}
.rut{stroke:var(--linje)}.ax{fill:var(--dov);font-size:12px}.dia circle{fill:var(--data);stroke:var(--yta);stroke-width:1}.dia circle.over{fill:var(--fel)}.dia circle.vald{stroke:var(--text);stroke-width:2}.grans{stroke:var(--text);stroke-dasharray:5 4;stroke-width:1.3}.granstext{fill:var(--text);font-size:12px;font-weight:600;paint-order:stroke;stroke:var(--yta);stroke-width:4px}
.spark{width:82px;height:22px;vertical-align:-5px;margin-right:8px}.spark polyline{fill:none;stroke:var(--data);stroke-width:2}.spark circle{fill:var(--data)}.dov{color:var(--dov)}
details{margin-top:14px}summary{cursor:pointer;color:var(--data)}.las dl{margin:10px 0 0;display:grid;gap:10px;max-width:72ch}.las dt{font-weight:600}.las dd{margin:0}
#tips{position:fixed;pointer-events:none;background:var(--text);color:var(--yta);font-size:13px;padding:4px 8px;border-radius:4px;opacity:0;white-space:nowrap}
@media print{body{background:#fff}.test{break-inside:avoid}.topp{print-color-adjust:exact;-webkit-print-color-adjust:exact}details{display:none}}
.dia.tat circle{stroke-width:.3}.oversikt .rull{overflow:visible}.oversikt td.brett{padding-right:0}
@media(max-width:560px){.test,.oversikt,.las{padding:16px}.oversikt thead{display:none}.oversikt tr{display:grid;grid-template-columns:1fr auto;border-top:1px solid var(--linje);padding:9px 0}.oversikt th,.oversikt td{border:0;padding:0}.oversikt td.brett{grid-column:1/-1;color:var(--dov);font-size:14px}}
</style></head><body><div class="topp"><div class="bredd"><h1>${roda ? `${roda} av ${alla} prestandatest klarar inte sina gränser` : `Alla ${alla} prestandatest klarar sina gränser`}</h1>
<p>riksdagen.se, miljö: ${miljoer.map(esc).join(', ')}. ${klocka(start, { dateStyle: 'long' })}, ${takter.map(esc).join(' och ')} anrop per sekund och testdel, ${tal(korningar.reduce((s, k) => s + k.anrop, 0))} anrop totalt.${lagt ? ' Lasten var låg: rapporten visar svarstider, inte hur många besökare webbplatsen klarar.' : ''}</p></div></div>
<main class="bredd"><section class="oversikt"><h2>Översikt</h2><div class="rull"><table><thead><tr><th>Test</th><th>Resultat</th><th>Vad det visar</th></tr></thead><tbody>
${korningar.map((k) => `<tr><th scope="row"><a href="#${k.test}">${esc(k.def.namn || k.test)}</a></th><td>${status(k.ok, k.ok ? 'Klarar' : 'Klarar inte')}</td><td class="brett">${esc(k.def.syfte)}</td></tr>`).join('')}
${ejKorda.map((t) => `<tr><th scope="row">${esc(cfg.tester[t].namn || t)}</th><td class="dov">Inte kört</td><td class="brett">${esc(cfg.tester[t].syfte)}</td></tr>`).join('')}</tbody></table></div></section>
${korningar.map(kort).join('\n')}
<section class="las"><h2>Så läser du rapporten</h2><dl><dt>Median</dt><dd>Hälften av anropen gick snabbare än så här. Det är vad en vanlig besökare märker.</dd><dt>95 av 100</dt><dd>95 av 100 anrop gick snabbare än så här. Kallas ofta p95 och visar hur det är för dem som har otur.</dd><dt>Cache</dt><dd>En färdig kopia av sidan som går snabbt att skicka. Efter en stund måste sidan byggas om, och då kan det ta längre tid.</dd><dt>Ny varje gång</dt><dd>Testet hämtar en ny adress vid varje anrop, så att servern måste arbeta på riktigt.</dd><dt>Gräns</dt><dd>Gränserna är satta av testteamet i config.json. De är inte ett krav från leverantören eller i lag.</dd></dl></section></main><div id="tips" role="status"></div>
<script>const T=document.getElementById('tips');document.querySelectorAll('.dia').forEach(s=>{const c=[...s.querySelectorAll('circle')];let v;const av=()=>{v&&v.classList.remove('vald');v=null;T.style.opacity=0};
const pa=e=>{let b=1e9,n;for(const p of c){const r=p.getBoundingClientRect(),d=Math.hypot(r.x+r.width/2-e.clientX,r.y+r.height/2-e.clientY);if(d<b){b=d;n=p}}if(b>40)return av();if(v!==n){av();v=n;n.classList.add('vald')}const r=n.getBoundingClientRect();T.textContent=n.dataset.t;T.style.opacity=1;T.style.left=Math.max(6,Math.min(innerWidth-T.offsetWidth-6,r.x-T.offsetWidth/2+4))+'px';T.style.top=(r.y-32)+'px'};
s.addEventListener('pointermove',pa);s.addEventListener('pointerdown',pa);s.addEventListener('pointerleave',av)});addEventListener('scroll',()=>T.style.opacity=0,{passive:true})</script></body></html>`;
writeFileSync(join(mapp, 'rapport.html'), html);
console.log(`${join(mapp, 'rapport.html')}: ${alla - roda} av ${alla} test klarar gränserna (${Math.round(html.length / 1024)} kB)`);
