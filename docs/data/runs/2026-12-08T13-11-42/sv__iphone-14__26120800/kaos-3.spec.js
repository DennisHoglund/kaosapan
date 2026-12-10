// Kaosapan – minimal reproduktion
// Fynd:     react-hydrering – Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use 
// Hittades: iPhone 14 (webkit), seed 26120800, 2026-12-10
// Krympt:   166 → 0 steg, återskapat 2/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: react-hydrering på /sv/webb-tv/video/regeringsforklaring/regeringsforklaring_hec120261204rf/", { tag: '@kaosapan' }, async ({ page }) => {
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/webb-tv/video/regeringsforklaring/regeringsforklaring_hec120261204rf/");
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("Minified React error #418; visit"))).toEqual([]);
});
