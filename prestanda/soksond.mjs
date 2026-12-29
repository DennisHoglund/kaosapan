import { chromium } from '@playwright/test';
const b = await chromium.launch();
for (const v of ['/sv/', '/sv/aktuellt/', '/sv/webb-tv/']) {
  const p = await (await b.newContext({ locale: 'sv-SE', viewport: { width: 1366, height: 768 } })).newPage(); const a = [];
  p.on('requestfinished', async (r) => { const z = await r.sizes().catch(() => ({})); a.push([r.resourceType(), r.url(), Math.round((z.responseBodySize || 0) / 1024)]); });
  const r = await p.goto('https://www.riksdagen.se' + v, { waitUntil: 'load' }); await p.waitForTimeout(3000); const html = await r.text();
  console.log('SOND ##', v);
  const t = {}; a.forEach(([ty, u, k]) => { const n = ty + ' ' + new URL(u).host; (t[n] ??= [0, 0])[0]++; t[n][1] += k; }); console.log('SOND', JSON.stringify(t));
  a.filter((x) => ['image', 'font', 'stylesheet'].includes(x[0])).slice(0, 22).forEach((x) => console.log('SOND  ', x[0], x[2] + 'kB', x[1].slice(0, 190), html.includes(x[1].replace(/&/g, '&amp;').replace('https://www.riksdagen.se', '')) ? 'IHTML' : 'saknas'));
  const js = a.filter((x) => x[0] === 'script'); console.log('SOND script i html', js.filter((x) => html.includes(new URL(x[1]).pathname)).length, 'av', js.length, js.filter((x) => !html.includes(new URL(x[1]).pathname)).slice(0, 4).map((x) => x[1].slice(0, 100)).join(' '));
  [...html.matchAll(/<img[^>]*>/g)].slice(0, 60).filter((_, i) => i % 6 === 0).forEach((m) => console.log('SOND IMG', m[0].slice(0, 700)));
  [...html.matchAll(/<link[^>]*>/g)].slice(0, 30).forEach((m) => console.log('SOND LINK', m[0].slice(0, 220)));
  console.log('SOND img', (html.match(/<img/g) || []).length, 'lazy', (html.match(/loading="lazy"/g) || []).length, 'source', (html.match(/<source/g) || []).length, 'bakgrund', (html.match(/background-image/g) || []).length);
}
await b.close();
