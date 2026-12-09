// Kaosapan – minimal reproduktion
// Fynd:     js-error – jQuery is not defined
// Hittades: Pixel 7 (chromium), seed 26120811, 2026-12-09
// Krympt:   287 → 29 steg, återskapat 0/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: js-error på /sv/kontakt-och-besok/riksdagsbiblioteket/bestall-och-lana/registrera-dig-som-lantagare/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/kontakt-och-besok/riksdagsbiblioteket/bestall-och-lana/registrera-dig-som-lantagare/");
  await page.mouse.click(178, 134); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 1081));
  await page.mouse.dblclick(87, 546); // inget namngivet element på den här punkten
  await page.keyboard.type("b");
  await page.evaluate(() => window.scrollTo(0, 2199));
  await page.mouse.click(343, 552); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 4700));
  await page.mouse.click(206, -918); // inget namngivet element på den här punkten
  await page.keyboard.type("!");
  await page.mouse.click(356, 602); // inget namngivet element på den här punkten
  await page.mouse.click(166, 8); // inget namngivet element på den här punkten
  await page.getByRole("textbox", { name: "Adresstillägg c/o", exact: true }).first().fill("N");
  await page.evaluate(() => window.scrollTo(0, 1614));
  await page.mouse.click(322, 711); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 3820));
  await page.mouse.click(375, 450); // inget namngivet element på den här punkten
  await page.getByRole("textbox", { name: "Adresstillägg c/o", exact: true }).first().fill("6");
  await page.keyboard.type("©");
  await page.mouse.click(200, 381); // inget namngivet element på den här punkten
  await page.mouse.click(206, -2443); // inget namngivet element på den här punkten
  await page.keyboard.type("L");
  await page.evaluate(() => window.scrollTo(0, 1702));
  await page.locator("[id=\"kakor-3\"]").first().click();
  await page.keyboard.type("\u001b");
  await page.keyboard.type("");
  await page.mouse.click(356, 157); // inget namngivet element på den här punkten
  await page.mouse.dblclick(399, 46); // inget namngivet element på den här punkten
  await page.mouse.click(58, 696); // inget namngivet element på den här punkten
  await page.mouse.click(206, -882); // inget namngivet element på den här punkten
  await page.keyboard.type("2");
  await page.evaluate(() => window.scrollTo(0, 4844));
  await page.mouse.dblclick(99, 113); // inget namngivet element på den här punkten
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("jQuery is not defined"))).toEqual([]);
});
