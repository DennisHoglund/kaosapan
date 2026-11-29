// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=Q8cQzLR&sid=_6dpmVx3bsu2n2vbcjRY due to access contr
// Hittades: iPhone 14 (webkit), seed 26112908, 2026-11-29
// Krympt:   113 → 3 steg, återskapat 1/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/webb-tv/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/webb-tv/");
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await page.mouse.dblclick(141, 584); // inget namngivet element på den här punkten
  await page.keyboard.type("Þ");
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=Q8cQzLR&sid="))).toEqual([]);
});
