// Kaosapan – minimal reproduktion
// Fynd:     cors-misstänkt – /socket.riksdagen.se/socket.io/?EIO=4&transport=polling&t=6cw1cmaq&sid=zKal1tyDLZxXqBMOI5Ki due to access cont
// Hittades: iPhone 14 (webkit), seed 26121614, 2026-12-16
// Krympt:   261 → 21 steg, återskapat 1/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: cors-misstänkt på /sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-20181937-om-tillganglighet-till-digital_sfs-2018-1937/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-20181937-om-tillganglighet-till-digital_sfs-2018-1937/");
  await page.mouse.click(179, 96); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(71, 132); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(243, 4); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.keyboard.type("T");
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 9011));
  await page.waitForTimeout(300);
  await page.mouse.click(188, 444); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.click(301, 615); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(301, 230); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 3340));
  await page.waitForTimeout(300);
  await page.mouse.dblclick(331, 232); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 3473));
  await page.waitForTimeout(300);
  await page.mouse.click(74, 105); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.keyboard.type("\u0015");
  await page.waitForTimeout(300);
  await page.mouse.click(85, 312); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(73, 640); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.mouse.dblclick(107, 32); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.goto("/sv/om-webbplatsen/kakor/");
  await page.waitForTimeout(300);
  await page.mouse.click(341, 393); // inget namngivet element på den här punkten
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Meny", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.getByRole("link", { name: "Ordbok", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.evaluate(() => window.scrollTo(0, 26011));
  await page.waitForTimeout(300);
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("/socket.riksdagen.se/socket.io/"))).toEqual([]);
});
