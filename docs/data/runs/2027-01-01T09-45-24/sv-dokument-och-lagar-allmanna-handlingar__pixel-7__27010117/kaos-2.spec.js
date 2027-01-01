// Kaosapan – minimal reproduktion
// Fynd:     js-error – jQuery is not defined
// Hittades: Pixel 7 (chromium), seed 27010117, 2027-01-01
// Krympt:   87 → 61 steg, återskapat 0/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: js-error på /sv/dokument-och-lagar/allmanna-handlingar/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/dokument-och-lagar/allmanna-handlingar/");
  await page.keyboard.type("q");
  await page.waitForTimeout(300);
  await page.locator("[id=\"riksdagens-arkiv-och-registratur-05\"]").first().click();
  await page.waitForTimeout(300);
  await page.locator("[id=\"riksdagens-arkiv-och-registratur-05\"]").first().click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 2357));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 4579));
  await page.waitForTimeout(300);
  await page.keyboard.type("o");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 1074));
  await page.waitForTimeout(300);
  await page.mouse.click(322, 831); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 281));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 6371));
  await page.waitForTimeout(300);
  await page.mouse.click(312, 772); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 6581));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 6395));
  await page.waitForTimeout(300);
  await page.mouse.dblclick(397, 541); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.keyboard.type("²");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 3594));
  await page.waitForTimeout(300);
  await page.mouse.click(172, 40); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(57, 619); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 19));
  await page.waitForTimeout(300);
  await page.mouse.click(166, 556); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(237, 26); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 4102));
  await page.waitForTimeout(300);
  await page.mouse.click(406, 229); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(90, 185); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(70, 828); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(360, 495); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(6, 622); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(255, 553); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(225, 272); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(233, 502); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.locator("[id=\"riksdagens-dokument-03\"]").first().click();
  await page.waitForTimeout(300);
  await page.keyboard.type("#");
  await page.waitForTimeout(300);
  await page.mouse.click(39, 350); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(197, 73); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(174, 35); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(92, 575); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.keyboard.type("Ã");
  await page.waitForTimeout(300);
  await page.mouse.dblclick(106, 582); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(74, 226); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(199, 798); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(12, 4154));
  await page.waitForTimeout(300);
  await page.mouse.click(196, 373); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(175, 546); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Offentlighets- och sekretesslagen (2009:400)", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.mouse.dblclick(352, 613); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Offentlighets- och sekretesslagen (2009:400)", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.mouse.click(40, 166); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(149, 57); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.locator("[id=\"riksdagens-dokument-03\"]").first().click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 1439));
  await page.waitForTimeout(300);
  await page.keyboard.type("Õ");
  await page.waitForTimeout(300);
  await page.mouse.click(8, 699); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 4361));
  await page.waitForTimeout(300);
  await page.mouse.click(389, 396); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(228, 603); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 970));
  await page.waitForTimeout(300);
  await page.goto("/sv/dokument-och-lagar/bestall-och-ladda-ner/informationsmaterial-och-bocker/bestall-informationsmaterial-och-bocker/");
  await page.waitForTimeout(300);
  await page.mouse.dblclick(193, 488); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 1913));
  await page.waitForTimeout(300);
  await page.keyboard.type("ï");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 1908));
  await page.waitForTimeout(300);
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("jQuery is not defined"))).toEqual([]);
});
