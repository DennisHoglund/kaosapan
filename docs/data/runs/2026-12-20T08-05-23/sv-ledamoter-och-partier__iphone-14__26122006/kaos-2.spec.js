// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /www.riksdagen.se/_next/data/5o_UP1IMKLi8AcNo9sVdj/sv/ledamoter-och-partier/ledamot/elisabeth-thand-ringqvist_
// Hittades: iPhone 14 (webkit), seed 26122006, 2026-12-20
// Krympt:   51 → 16 steg, återskapat 0/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/ledamoter-och-partier/partierna/centerpartiet/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/ledamoter-och-partier/partierna/centerpartiet/");
  await page.keyboard.type("1");
  await page.mouse.click(133, 620); // inget namngivet element på den här punkten
  await page.mouse.dblclick(214, 33); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 1483));
  await page.mouse.dblclick(236, 469); // inget namngivet element på den här punkten
  await page.mouse.dblclick(205, 542); // inget namngivet element på den här punkten
  await page.mouse.click(193, 605); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 8705));
  await page.mouse.click(307, 39); // inget namngivet element på den här punkten
  await page.keyboard.type("}");
  await page.mouse.click(136, 312); // inget namngivet element på den här punkten
  await page.mouse.click(166, 641); // inget namngivet element på den här punkten
  await page.mouse.click(161, 72); // inget namngivet element på den här punkten
  await page.mouse.click(169, 457); // inget namngivet element på den här punkten
  await page.keyboard.type("ü");
  await page.evaluate(() => window.scrollTo(13, 363));
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/www.riksdagen.se/_next/data/5o_UP1IMKLi8AcNo9sVdj/sv/ledamoter-och-pa"))).toEqual([]);
});
