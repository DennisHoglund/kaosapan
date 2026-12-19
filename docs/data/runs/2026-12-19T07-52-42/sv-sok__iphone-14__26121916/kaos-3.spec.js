// Kaosapan – minimal reproduktion
// Fynd:     http-404 – 404 /_next/data/5o_UP1IMKLi8AcNo9sVdj/sv/dokument-och-lagar/dokument/kommittedirektiv/lag-2018218-med-komplett
// Hittades: iPhone 14 (webkit), seed 26121916, 2026-12-19
// Krympt:   211 → 1 steg, återskapat 0/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: http-404 på /sv/om-webbplatsen/behandling-av-personuppgifter/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const svar = [];
  page.on('response', (r) => {
    // _next/data/<build-id> byts vid varje deploy – jämför utan det
    const p = new URL(r.url()).pathname.replace(/^\/_next\/data\/[^/]+/, '/_next/data');
    if (r.status() === 404 && p === "/_next/data/sv/dokument-och-lagar/dokument/kommittedirektiv/lag-2018218-med-kompletterande-bestammelser_h6b1218.json") svar.push(r.url());
  });

  await page.goto("/sv/om-webbplatsen/behandling-av-personuppgifter/");
  await page.evaluate(() => window.scrollTo(9, 6535));
  await page.waitForTimeout(1500);

  expect(svar, 'Inga 404-svar').toEqual([]);
});
