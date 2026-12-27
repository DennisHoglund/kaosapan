// Kaosapan – minimal reproduktion
// Fynd:     react-hydrering – Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use 
// Hittades: iPhone 14 (webkit), seed 26122600, 2026-12-27
// Krympt:   0 → 1 steg, återskapat 1/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: react-hydrering på /sv/", { tag: '@kaosapan' }, async ({ page }) => {
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/");
  await page.mouse.dblclick(41, 49); // inget namngivet element på den här punkten
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("Minified React error #418; visit"))).toEqual([]);
});
