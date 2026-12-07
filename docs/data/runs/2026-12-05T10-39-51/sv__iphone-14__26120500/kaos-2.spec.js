// Kaosapan – minimal reproduktion
// Fynd:     react-hydrering – Minified React error #418; visit https://react.dev/errors/418?args[]=HTML&args[]= for the full message or use 
// Hittades: iPhone 14 (webkit), seed 26120500, 2026-12-07
// Krympt:   186 → 0 steg, återskapat 2/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: react-hydrering på /sv/kontakt-och-besok/riksdagens-myndigheter-och-namnder/valprovningsnamnden/overklaganden-av-valen-2022/", { tag: '@kaosapan' }, async ({ page }) => {
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/kontakt-och-besok/riksdagens-myndigheter-och-namnder/valprovningsnamnden/overklaganden-av-valen-2022/");
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("Minified React error #418; visit"))).toEqual([]);
});
