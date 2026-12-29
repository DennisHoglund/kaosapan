// Kartlägger vad riksdagen.se hämtar per sidtyp. En sidvisning + tre HTML-hämtningar per adress.
import { chromium } from '@playwright/test';
import { writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as vila } from 'node:timers/promises';

const BAS = process.env.BAS || 'https://www.riksdagen.se';
const SIDOR = {
  start: '/sv/',
  aktuellt: '/sv/aktuellt/',
  kalender: '/sv/aktuellt/kalendersida/?cmskategori=startsida',
  sokBet: '/sv/sok/?doktyp=bet&subtyp=bet',
  sokFritext: '/sv/sok/?q=skola',
  sokLedamot: '/sv/sok/?avd=ledamot',
  sokWebbtv: '/sv/sok/?avd=webbtv',
  ledamoter: '/sv/ledamoter-och-partier/ledamoterna/',
  betankande: '/sv/dokument-och-lagar/dokument/betankande/utgiftsomrade-24-naringsliv_he01nu1/',
  video: '/sv/webb-tv/video/interpellationsdebatt/en-kulturskola-i-hela-landet_he1016/',
  redaktionell: '/sv/sa-fungerar-riksdagen/demokrati/',
};
const CACHE = ['cache-control', 'age', 'x-cache', 'x-nextjs-cache', 'x-nextjs-prerender', 'etag', 'expires', 'last-modified', 'vary', 'server', 'x-powered-by', 'via'];
const valj = (h) => Object.fromEntries(CACHE.filter((k) => h[k]).map((k) => [k, h[k]]));
const ut = {};
const b = await chromium.launch();
for (const [typ, vag] of Object.entries(SIDOR)) {
  const ctx = await b.newContext({ locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
  const page = await ctx.newPage();
  const klara = [];
  page.on('requestfinished', (r) => klara.push(r));
  const svar = await page.goto(BAS + vag, { waitUntil: 'load', timeout: 60000 }).catch((e) => ({ fel: e.message }));
  await vila(4000);
  const anrop = [];
  for (const r of [...klara]) {
    const s = await r.response().catch(() => null); if (!s) continue;
    const z = await r.sizes().catch(() => ({}));
    const t = r.timing();
    anrop.push({ m: r.method(), typ: r.resourceType(), url: r.url(), status: s.status(), kb: Math.round((z.responseBodySize || 0) / 1024), ttfb: Math.round(t.responseStart - t.requestStart), cache: valj(s.headers()), body: r.postData()?.slice(0, 300) });
  }
  const info = await page.evaluate(() => {
    let nd = {}; try { nd = JSON.parse(document.getElementById('__NEXT_DATA__')?.textContent || '{}'); } catch {}
    return { titel: document.title, h1: document.querySelector('h1')?.textContent, next: { page: nd.page, buildId: nd.buildId, gsp: nd.gsp, gssp: nd.gssp, isFallback: nd.isFallback },
      lankar: [...new Set([...document.querySelectorAll('main a[href]')].map((a) => a.getAttribute('href')))].slice(0, 40) };
  }).catch((e) => ({ fel: e.message }));
  await ctx.close();
  const html = [];
  for (let i = 0; i < 3; i++) {
    const t0 = performance.now(); const r = await fetch(BAS + vag); const ttfb = Math.round(performance.now() - t0); const txt = await r.text();
    html.push({ status: r.status, ttfb, kb: Math.round(txt.length / 1024), cache: valj(Object.fromEntries(r.headers)) }); await vila(700);
  }
  ut[typ] = { vag, status: svar.status?.() ?? svar.fel, info, html, anrop };
  console.log(`\n### ${typ} ${vag} → ${ut[typ].status} | ${info.h1} | ${JSON.stringify(info.next)}`);
  html.forEach((h) => console.log('  html', JSON.stringify(h)));
  const per = {}; anrop.forEach((a) => { const h = new URL(a.url).host; per[h] ??= [0, 0]; per[h][0]++; per[h][1] += a.kb; });
  console.log('  värdar', JSON.stringify(per));
  anrop.filter((a) => ['fetch', 'xhr'].includes(a.typ) || a.url.includes('_next/image')).slice(0, 25).forEach((a) => console.log('  ', a.typ, a.m, a.status, a.ttfb + 'ms', a.kb + 'kB', a.url.slice(0, 260), a.body || '', JSON.stringify({ c: a.cache['cache-control'], age: a.cache.age, x: a.cache['x-nextjs-cache'] || a.cache['x-cache'] })));
  const nd = anrop.filter((a) => a.url.includes('_next/data'));
  console.log('  SUMMA', typ, JSON.stringify({ anrop: anrop.length, kB: anrop.reduce((x, a) => x + a.kb, 0), forhamtningar: nd.length, utanCache: nd.filter((a) => /no-store/.test(a.cache['cache-control'] || '')).length, htmlKomprimerad: anrop.find((a) => a.typ === 'document')?.kb }));
  await vila(1500);
}
await b.close();
mkdirSync('out', { recursive: true }); writeFileSync('out/karta.json', JSON.stringify(ut, null, 1));
