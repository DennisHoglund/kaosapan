import { chromium } from '@playwright/test';
const b = await chromium.launch(); const p = await (await b.newContext({ locale: 'sv-SE' })).newPage();
await p.goto('https://www.riksdagen.se/sv/sok/', { waitUntil: 'load' }); await p.waitForTimeout(3000);
console.log('INPUTS', JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('input:not([type=checkbox]):not([type=radio])')].map((i) => ({ n: i.name, id: i.id, t: i.type, ph: i.placeholder, a: i.getAttribute('aria-label'), vis: !!i.offsetParent })))));
for (const t of [/avvisa|neka|endast nödvändiga|nödvändiga/i]) await p.getByRole('button', { name: t }).first().click({ timeout: 2000 }).catch(() => {});
p.on('request', (r) => { if (['fetch', 'xhr', 'document'].includes(r.resourceType()) && /sok|search/i.test(r.url())) console.log('ANROP', r.method(), r.url()); });
const f = p.locator('main input[type=search]:visible, main input[type=text]:visible, input[type=search]:visible').first();
await f.fill('kommunalskatt'); await f.press('Enter'); await p.waitForTimeout(6000);
console.log('URL', p.url());
const traffar = () => p.evaluate(() => (document.querySelector('main')?.innerText.match(/[^\n]*(träffar|resultat)[^\n]*/gi) || []).slice(0, 5));
console.log('TRÄFFAR', JSON.stringify(await traffar()));
for (const u of ['/sv/sok/?q=zzqxqz', '/sv/sok/?sok=zzqxqz', '/sv/sok/?avd=dokument&p=501', '/sv/sok/?avd=dokument&p=1001']) { const r = await p.goto('https://www.riksdagen.se' + u); await p.waitForTimeout(2000); console.log('PROV', u, r.status(), JSON.stringify(await traffar())); }
console.log('MENY', JSON.stringify(await p.goto('https://www.riksdagen.se/sv/').then(() => p.evaluate(() => [...document.querySelectorAll('header a[href^="/sv/"], nav a[href^="/sv/"]')].map((a) => a.getAttribute('href'))))));
await b.close();
