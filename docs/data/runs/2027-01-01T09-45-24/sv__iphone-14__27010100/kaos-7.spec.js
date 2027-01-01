// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=t5l1iu9c&sid=IAvElabsKefqQR3SdtZL due to access cont
// Hittades: iPhone 14 (webkit), seed 27010100, 2027-01-01
// Krympt:   290 → 10 steg, återskapat 2/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/kontakt-och-besok/riksdagens-myndigheter-och-namnder/partibidragsnamnden/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/kontakt-och-besok/riksdagens-myndigheter-och-namnder/partibidragsnamnden/");
  await page.evaluate(() => window.scrollTo(22, 4374));
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(20, 4731));
  await page.waitForTimeout(300);
  await page.mouse.click(3, 220); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Beställ och ladda ner", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.keyboard.type("I");
  await page.waitForTimeout(300);
  await page.mouse.click(270, 161); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(236, 307); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(1, 3151));
  await page.waitForTimeout(300);
  await page.goto("/sv/kontakt-och-besok/for-larare/quiz/riksdagens-historia-testa-dina-kunskaper/");
  await page.waitForTimeout(300);
  await page.mouse.dblclick(284, 640); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/"))).toEqual([]);
});
