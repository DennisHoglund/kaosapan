// Öppnar en webb-tv-video utan apa och loggar alla anrop till mamstream/socket – i WebKit och Chromium.
import { webkit, chromium, devices } from '@playwright/test';

for (const [name, type, dev] of [['WebKit iPhone', webkit, 'iPhone 14'], ['Chromium Pixel', chromium, 'Pixel 7']]) {
  console.log(`\n######## ${name}`);
  const b = await type.launch();
  const c = await b.newContext({ ...devices[dev], locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
  const p = await c.newPage();
  const watch = (u) => /mamstream|socket\.riksdagen/.test(u);
  p.on('response', async (r) => {
    if (!watch(r.url())) return;
    const h = await r.allHeaders();
    console.log(`${r.status()} ${r.request().method()} ${r.url().replace(/^https:\/\//, '').slice(0, 110)}  ACAO=${h['access-control-allow-origin'] ?? '-'}`);
  });
  p.on('requestfailed', (r) => watch(r.url()) && console.log(`FAIL ${r.url().slice(8, 118)}  → ${r.failure()?.errorText}`));
  p.on('pageerror', (e) => console.log(`PAGEERROR ${e.message.slice(0, 160)}`));

  await p.goto('https://www.riksdagen.se/sv/webb-tv/', { waitUntil: 'load' });
  const href = await p.locator('a[href*="/webb-tv/video/"]').first().getAttribute('href').catch(() => null);
  console.log('video:', href);
  if (href) {
    await p.goto(new URL(href, 'https://www.riksdagen.se').href, { waitUntil: 'load' });
    await p.locator('button[aria-label*="Spela"], button[aria-label*="Play"], .vjs-big-play-button, video').first().click({ timeout: 8000 }).catch((e) => console.log('play-klick:', e.message.split('\n')[0]));
    await p.waitForTimeout(25000);
    console.log('--- byter video mitt i uppspelning');
    const next = await p.locator('a[href*="/webb-tv/video/"]').nth(2).getAttribute('href').catch(() => null);
    if (next) { await p.goto(new URL(next, 'https://www.riksdagen.se').href); await p.waitForTimeout(15000); }
  }
  await b.close();
}
