// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=Q8vIl6w&sid=c3DWXiqBhxOBC2zMHhDH due to access contr
// Hittades: iPhone 14 (webkit), seed 26120300, 2026-12-03
// Krympt:   276 → 4 steg, återskapat 2/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/om-webbplatsen/kakor/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/om-webbplatsen/kakor/");
  await page.mouse.click(79, 163); // inget namngivet element på den här punkten
  await page.goto("/sv/dokument-och-lagar/riksdagsforvaltningens-diarium/");
  await page.getByRole("link", { name: "Beställ och ladda ner", exact: true }).first().click();
  await page.mouse.click(119, 469); // inget namngivet element på den här punkten
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/"))).toEqual([]);
});
