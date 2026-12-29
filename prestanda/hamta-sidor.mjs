// Skapar prestanda/sidor.json: många olika adresser per sidtyp, så att k6 kan styra träff/miss i cachen.
import { gunzipSync } from 'node:zlib';
import { writeFileSync } from 'node:fs';
const BAS = process.env.BAS || 'https://www.riksdagen.se';
const MAX = Number(process.env.MAX || 600);
const get = async (u) => { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error(`${r.status} ${u}`);
  const b = Buffer.from(await r.arrayBuffer()); return (b[0] === 0x1f && b[1] === 0x8b ? gunzipSync(b) : b).toString('utf8'); };
const locs = (x) => [...x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&'));
const start = [...(await get(`${BAS}/robots.txt`)).matchAll(/^sitemap:\s*(\S+)/gim)].map((m) => m[1])[0];
let xml = await get(start), urls = locs(xml);
if (/<sitemapindex/i.test(xml)) { const alla = []; for (const u of urls) alla.push(...locs(await get(u).catch(() => ''))); urls = alla; }
const vagar = [...new Set(urls.filter((u) => /\/sv\//.test(u) && !/\.(pdf|docx?|xlsx?|zip)$/i.test(u)).map((u) => new URL(u).pathname))];
const blanda = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b.slice(0, MAX); };
const dok = vagar.filter((v) => v.includes('/dokument-och-lagar/dokument/'));
const video = vagar.filter((v) => v.includes('/webb-tv/video/'));
const ovr = vagar.filter((v) => !v.includes('/dokument-och-lagar/dokument/') && !v.includes('/webb-tv/video/'));
const ord = 'skola vård klimat energi försvar polis skatt bostad järnväg skog jordbruk kultur idrott pension miljö vatten vindkraft kärnkraft forskning universitet barn äldre trafik flyg sjöfart handel tull bistånd migration arbete hälsa tandvård läkemedel domstol integritet språk bibliotek museum fiske jakt'.split(' ');
const sok = ['bet', 'mot', 'prop', 'ip'].flatMap((d) => ord.map((o) => `/sv/sok/?avd=dokument&doktyp=${d}&q=${encodeURIComponent(o)}`));
const ut = { dokument: blanda(dok), video: blanda(video), redaktionell: blanda(ovr), sok: blanda(sok) };
writeFileSync(new URL('./sidor.json', import.meta.url), JSON.stringify(ut));
console.log('Sajtkartan:', { totalt: vagar.length, dokument: dok.length, video: video.length, övrigt: ovr.length });
console.log('Valda:', Object.fromEntries(Object.entries(ut).map(([k, v]) => [k, v.length])));
