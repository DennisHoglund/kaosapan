// Kaosapan – minimal reproduktion
// Fynd:     http-404 – 404 /sv/Recycle-Bin/beslutar-om-statens-budget2/
// Hittades: Pixel 7 (chromium), seed 26121709, 2026-12-18
// Krympt:   93 → 1 steg, återskapat 2/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: http-404 på /sv/sa-fungerar-riksdagen/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", 'Felet hittades bara i chromium');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const svar = [];
  page.on('response', (r) => {
    // _next/data/<build-id> byts vid varje deploy – jämför utan det
    const p = new URL(r.url()).pathname.replace(/^\/_next\/data\/[^/]+/, '/_next/data');
    if (r.status() === 404 && p === "/sv/Recycle-Bin/beslutar-om-statens-budget2/") svar.push(r.url());
  });

  await page.goto("/sv/sa-fungerar-riksdagen/");
  await page.goto("/sv/Recycle-Bin/beslutar-om-statens-budget2/");
  await page.waitForTimeout(1500);

  expect(svar, 'Inga 404-svar').toEqual([]);
});
