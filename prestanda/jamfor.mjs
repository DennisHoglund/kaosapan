// Kontrollerar att k6 väljer samma bilder som Chrome, för varje sida och skärm.   node prestanda/jamfor.mjs [miljö]
// Kör den när sajtens HTML har ändrats. Slutkod 1 om valen skiljer sig.
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { bilderI } from './resurser.js';

const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url)));
const miljo = cfg.miljoer[process.argv[2] || 'prod'], bas = (process.env.BAS || miljo.bas).replace(/\/$/, '');
const jobb = new Set();
for (const t of Object.values(cfg.tester)) for (const s of Object.values(t.scenarier)) if (s.resurser) for (const v of s.sidor) jobb.add(`${s.resurser.skarm} ${v}`);

const b = await chromium.launch(); let fel = 0;
for (const j of jobb) {
  const [namn, vag] = j.split(' '), skarm = cfg.skarmar[namn];
  const ctx = await b.newContext({ locale: 'sv-SE', viewport: { width: skarm.bredd, height: skarm.hojd }, deviceScaleFactor: skarm.tathet, isMobile: !!skarm.mobil, hasTouch: !!skarm.mobil });
  const p = await ctx.newPage(), storlek = new Map();
  p.on('requestfinished', async (r) => { if (r.resourceType() === 'image') storlek.set(r.url(), Math.round(((await r.sizes().catch(() => ({}))).responseBodySize || 0) / 1024)); });
  const svar = await p.goto(bas + vag, { waitUntil: 'load' }); const html = await svar.text(); await p.waitForTimeout(2500);
  const utanScroll = new Set(storlek.keys());
  for (let y = 0; y < 12; y++) { await p.mouse.wheel(0, 900); await p.waitForTimeout(150); }
  if (skarm.mobil) await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
  await p.waitForTimeout(1500);
  const k6 = new Set(bilderI(html, skarm).map((u) => new URL(u, bas).href)), chrome = new Set(storlek.keys());
  const saknas = [...chrome].filter((u) => !k6.has(u)), extra = [...k6].filter((u) => !chrome.has(u));
  fel += saknas.length + extra.length;
  const kb = (l) => [...l].reduce((s, u) => s + (storlek.get(u) || 0), 0);
  console.log(`${saknas.length || extra.length ? 'SKILJER' : 'LIKA'} ${namn} ${vag}: k6 ${k6.size}, Chrome ${chrome.size} (${utanScroll.size} utan att scrolla), ${kb(chrome)} kB`);
  saknas.forEach((u) => console.log(`   bara Chrome: ${u}`)); extra.forEach((u) => console.log(`   bara k6:     ${u}`));
  // Visa märkningen bakom skillnaden, så att det går att se varför
  if (extra.length) { const t = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]).find((x) => extra.some((u) => x.includes(u.replace(bas, '').replace(/&/g, '&amp;')))) || ''; console.log(`   sizes="${(t.match(/sizes="([^"]*)"/i) || [])[1]}" bredder: ${[...((t.match(/srcset="([^"]*)"/i) || [])[1] || '').matchAll(/\s([\d.]+[wx])/g)].map((m) => m[1]).join(' ')}`); }
  for (const u of saknas.filter((x) => !x.includes('/_next/image'))) { const n = html.indexOf(u.split('/').pop()); console.log(`   var i HTML (${u.slice(-14)}): ${n < 0 ? 'finns inte' : html.slice(Math.max(0, n - 130), n + 60).replace(/\s+/g, ' ')}`); }
  await ctx.close();
}
await b.close();
process.exit(fel ? 1 : 0);
