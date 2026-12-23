// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=wb10pgzf&sid=XdfH81ifiYJ0QbWpIcw2 due to access cont
// Hittades: iPhone 14 (webkit), seed 26122312, 2026-12-23
// Krympt:   171 → 2 steg, återskapat 2/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/kontakt-och-besok/press/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/kontakt-och-besok/press/");
  await page.goto("/sv/kontakt-och-besok/for-larare/material-i-undervisningen/riksdagsspelet/");
  await page.getByRole("link", { name: "Material i undervisningen", exact: true }).first().click();
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/"))).toEqual([]);
});
