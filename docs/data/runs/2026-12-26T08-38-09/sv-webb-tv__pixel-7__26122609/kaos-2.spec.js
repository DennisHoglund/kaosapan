// Kaosapan – minimal reproduktion
// Fynd:     js-error – The play() request was interrupted by a call to pause(). https://goo.gl/LdLk22
// Hittades: Pixel 7 (chromium), seed 26122609, 2026-12-27
// Krympt:   23 → 2 steg, återskapat 2/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: js-error på /sv/webb-tv/video/interpellationsdebatt/handlingsplan-for-minoritetspolitiken_he1055/?pos=19&autoplay=true", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/webb-tv/video/interpellationsdebatt/handlingsplan-for-minoritetspolitiken_he1055/?pos=19&autoplay=true");
  await page.mouse.dblclick(280, 752); // inget namngivet element på den här punkten
  await page.locator("[id=\"vjs_video_3_html5_api\"]").first().click();
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("The play() request was interrupted by a call to pause()."))).toEqual([]);
});
