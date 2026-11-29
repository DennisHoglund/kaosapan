// Reproducerar InvalidStateError: tryck helskärm i video.js direkt, innan videon laddat metadata.
import { webkit, chromium, devices } from '@playwright/test';
const url = 'https://www.riksdagen.se/sv/webb-tv/video/beslut/beslut-en-forandrad-abortlag_hec320261125sou3/';
for (const [name, type, dev] of [['WebKit iPhone', webkit, 'iPhone 14'], ['Chromium Pixel', chromium, 'Pixel 7']]) {
  for (const delay of [0, 8000]) {
    const b = await type.launch();
    const c = await b.newContext({ ...devices[dev], locale: 'sv-SE', timezoneId: 'Europe/Stockholm' });
    const p = await c.newPage();
    const errs = [];
    p.on('pageerror', (e) => !/#418/.test(e.message) && errs.push(e.message.slice(0, 120)));
    await p.goto(url, { waitUntil: 'domcontentloaded' });
    await p.waitForSelector('.vjs-fullscreen-control', { state: 'attached', timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(delay);
    const rs = await p.evaluate(() => document.querySelector('video')?.readyState).catch(() => '?');
    await p.locator('.vjs-fullscreen-control').first().dispatchEvent('click').catch((e) => errs.push('klick: ' + e.message.split('\n')[0]));
    await p.waitForTimeout(1500);
    const fs = await p.evaluate(() => !!(document.fullscreenElement || document.webkitFullscreenElement || document.querySelector('video')?.webkitDisplayingFullscreen)).catch(() => '?');
    console.log(`${name.padEnd(15)} vänta ${String(delay).padStart(4)} ms  readyState=${rs}  helskärm=${fs}  fel=${errs.join(' | ') || '-'}`);
    await b.close();
  }
}
