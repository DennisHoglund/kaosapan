// Kaosapan – minimal reproduktion
// Fynd:     http-404 – 404 /_next/data/hso9cU0Re0ejyBlyxpmPV/sv/dokument-och-lagar/dokument.json?dokumentid=HE031&typ=prop
// Hittades: Pixel 7 (chromium), seed 26112903, 2026-11-29
// Krympt:   64 → 1 steg, återskapat 2/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: http-404 på /sv/aktuellt/?newssourceindex=3", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const svar = [];
  page.on('response', (r) => {
    // _next/data/<build-id> byts vid varje deploy – jämför utan det
    const p = new URL(r.url()).pathname.replace(/^\/_next\/data\/[^/]+/, '/_next/data');
    if (r.status() === 404 && p === "/_next/data/sv/dokument-och-lagar/dokument.json") svar.push(r.url());
  });

  await page.goto("/sv/aktuellt/?newssourceindex=3");
  await page.evaluate(() => window.scrollTo(0, 1472));
  await page.waitForTimeout(1500);

  expect(svar, 'Inga 404-svar').toEqual([]);
});
