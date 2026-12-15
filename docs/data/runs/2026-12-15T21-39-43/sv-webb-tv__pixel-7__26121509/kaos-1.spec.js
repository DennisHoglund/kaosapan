// Kaosapan – minimal reproduktion
// Fynd:     js-error – The play() request was interrupted by a call to pause(). https://goo.gl/LdLk22
// Hittades: Pixel 7 (chromium), seed 26121509, 2026-12-15
// Krympt:   87 → 1 steg, återskapat 1/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: js-error på /sv/webb-tv/video/debatt-om-forslag/utgiftsomrade-10-ekonomisk-trygghet-vid-sjukdom_he01sfu1/?pos=573&autoplay=true", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/webb-tv/video/debatt-om-forslag/utgiftsomrade-10-ekonomisk-trygghet-vid-sjukdom_he01sfu1/?pos=573&autoplay=true");
  await page.locator("[id=\"content\"]").first().dblclick();
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("The play() request was interrupted by a call to pause()."))).toEqual([]);
});
