// Kaosapan – minimal reproduktion
// Fynd:     http-500 – 500 /sv/kontakt-och-besok/press/pressbilder/
// Hittades: iPhone 14 (webkit), seed 26121114, 2026-12-11
// Krympt:   89 → 49 steg, återskapat 0/2
// Obs:     Stegen körs direkt efter varandra – felet kräver snabba klick (trolig race condition).
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: http-500 på /sv/kontakt-och-besok/riksdagsbiblioteket/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const svar = [];
  page.on('response', (r) => {
    // _next/data/<build-id> byts vid varje deploy – jämför utan det
    const p = new URL(r.url()).pathname.replace(/^\/_next\/data\/[^/]+/, '/_next/data');
    if (r.status() === 500 && p === "/sv/kontakt-och-besok/press/pressbilder/") svar.push(r.url());
  });

  await page.goto("/sv/kontakt-och-besok/riksdagsbiblioteket/");
  await page.getByRole("link", { name: "Till toppen", exact: true }).first().click();
  await page.evaluate(() => window.scrollTo(0, 309));
  await page.evaluate(() => window.scrollTo(0, 1494));
  await page.mouse.dblclick(198, 393); // inget namngivet element på den här punkten
  await page.mouse.click(216, 624); // inget namngivet element på den här punkten
  await page.mouse.click(114, 508); // inget namngivet element på den här punkten
  await page.keyboard.type("±");
  await page.evaluate(() => window.scrollTo(0, 514));
  await page.mouse.click(206, 246); // inget namngivet element på den här punkten
  await page.mouse.click(280, 331); // inget namngivet element på den här punkten
  await page.mouse.click(373, 529); // inget namngivet element på den här punkten
  await page.keyboard.type("n");
  await page.evaluate(() => window.scrollTo(0, 3048));
  await page.locator("[id=\"hitta-bocker-artiklar-och-tidskrifter-med-riksdagsbibliotekets-soktjanst-1\"]").first().dblclick();
  await page.mouse.click(115, 580); // inget namngivet element på den här punkten
  await page.mouse.click(311, 182); // inget namngivet element på den här punkten
  await page.mouse.click(140, 255); // inget namngivet element på den här punkten
  await page.mouse.click(171, 630); // inget namngivet element på den här punkten
  await page.mouse.dblclick(91, 648); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 3419));
  await page.mouse.click(310, 450); // inget namngivet element på den här punkten
  await page.mouse.click(148, 447); // inget namngivet element på den här punkten
  await page.mouse.click(279, 646); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 3282));
  await page.evaluate(() => window.scrollTo(0, 1364));
  await page.keyboard.type("\u0013");
  await page.mouse.click(115, 95); // inget namngivet element på den här punkten
  await page.locator("[id=\"hitta-bocker-artiklar-och-tidskrifter-med-riksdagsbibliotekets-soktjanst-1\"]").first().click();
  await page.mouse.dblclick(5, 133); // inget namngivet element på den här punkten
  await page.mouse.dblclick(76, 6); // inget namngivet element på den här punkten
  await page.getByRole("link", { name: "Till toppen", exact: true }).first().dblclick();
  await page.mouse.click(213, 262); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(0, 3876));
  await page.mouse.click(372, 501); // inget namngivet element på den här punkten
  await page.keyboard.type("D");
  await page.keyboard.type("\u000f");
  await page.evaluate(() => window.scrollTo(5, 5129));
  await page.evaluate(() => window.scrollTo(2, 1179));
  await page.evaluate(() => window.scrollTo(16, 2118));
  await page.evaluate(() => window.scrollTo(14, 1001));
  await page.evaluate(() => window.scrollTo(1, 4580));
  await page.evaluate(() => window.scrollTo(8, 4194));
  await page.mouse.click(324, 185); // inget namngivet element på den här punkten
  await page.evaluate(() => window.scrollTo(2, 2935));
  await page.keyboard.type("µ");
  await page.keyboard.type("!");
  await page.mouse.click(275, 471); // inget namngivet element på den här punkten
  await page.goto("/sv/kontakt-och-besok/press/pressbilder/");
  await page.mouse.click(93, 567); // inget namngivet element på den här punkten
  await page.waitForTimeout(1500);

  expect(svar, 'Inga 500-svar').toEqual([]);
});
