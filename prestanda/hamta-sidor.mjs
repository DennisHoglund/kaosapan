// Skapar sidor.json ur sajtkartan, enligt sidtyperna i config.json. Stoppar om en sidtyp nästan saknar adresser.
//   node prestanda/hamta-sidor.mjs [miljö]      BAS=https://… går före adressen i config.json
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';

const cfg = JSON.parse(readFileSync(new URL('./config.json', import.meta.url)));
const miljo = process.argv[2] || 'prod';
const bas = (process.env.BAS || cfg.miljoer[miljo]?.bas || '').replace(/\/$/, '');
if (!bas) { console.error(`Ingen adress för miljön "${miljo}". Ange BAS=https://…`); process.exit(1); }

const hamta = async (u) => {
  const r = await fetch(u, { signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`${r.status} från ${u}`);
  const b = Buffer.from(await r.arrayBuffer());
  return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8');
};
const adresser = (xml) => [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
// Sajtkartan kan ange en annan värd än miljön vi testar: behåll sökvägen, byt värd
const iMiljon = (u) => { const x = new URL(u, bas); return bas + x.pathname + x.search; };

const karta = (await hamta(`${bas}/robots.txt`)).match(/^sitemap:\s*(\S+)/im)?.[1] || `${bas}/sitemap.xml`;
const xml = await hamta(iMiljon(karta));
let alla = adresser(xml);
if (/<sitemapindex/i.test(xml)) {
  const delar = []; let fel = 0;
  for (const u of alla) { try { for (const a of adresser(await hamta(iMiljon(u)))) delar.push(a); } catch (e) { fel++; console.warn('Hoppar över', e.message); } }
  if (fel === alla.length) throw new Error('Ingen del av sajtkartan gick att läsa');
  alla = delar;
}
const kvar = new Set(alla.map((u) => new URL(u).pathname).filter((v) => !/\.(pdf|docx?|xlsx?|zip)$/i.test(v)));

const slumpa = (lista, n) => { const a = [...lista]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a.slice(0, n); };
const ut = {}; const brister = [];
for (const [namn, typ] of Object.entries(cfg.sidtyper)) {
  let lista;
  if (typ.mall) {
    lista = [typ.mall];
    for (const [, falt] of typ.mall.matchAll(/\{(\w+)\}/g)) lista = lista.flatMap((m) => typ[falt].map((v) => m.replace(`{${falt}}`, encodeURIComponent(v))));
  } else {
    const re = new RegExp(typ.monster);
    lista = [...kvar].filter((v) => re.test(v)); lista.forEach((v) => kvar.delete(v)); // första mönstret som passar gäller
  }
  ut[namn] = slumpa(lista, typ.antal);
  console.log(`${namn}: ${ut[namn].length} av ${lista.length}`);
  if (lista.length < typ.minst) brister.push(`${namn} har ${lista.length} adresser, minst ${typ.minst} behövs`);
}
if (brister.length) { console.error('Har sajten bytt adresser? Se över "sidtyper" i config.json:\n  ' + brister.join('\n  ')); process.exit(1); }
writeFileSync(new URL('./sidor.json', import.meta.url), JSON.stringify(ut));
