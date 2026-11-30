// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=Q8iFIeV&sid=TMU2pyvS7xCv-7lMiVl- due to access contr
// Hittades: iPhone 14 (webkit), seed 26113004, 2026-11-30
// Krympt:   191 → 1 steg, återskapat 1/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/kontakt-och-besok/press/presservice-i-riksdagen/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/kontakt-och-besok/press/presservice-i-riksdagen/");
  await page.getByRole("link", { name: "Riksdagens öppna data", exact: true }).first().dblclick();
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/"))).toEqual([]);
});
