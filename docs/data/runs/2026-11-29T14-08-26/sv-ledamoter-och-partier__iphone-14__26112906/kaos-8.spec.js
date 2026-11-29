// Kaosapan – minimal reproduktion
// Fynd:     js-error – Can't find variable: jQuery
// Hittades: iPhone 14 (webkit), seed 26112906, 2026-11-29
// Krympt:   164 → 0 steg, återskapat 0/2
//
// test.fail() håller sviten grön så länge buggen finns. När buggen är rättad
// rapporterar Playwright "expected to fail but passed" – ta då bort raden.
import { test, expect } from '@playwright/test';

test("kaosapan: js-error på /sv/dokument-och-lagar/bestall-och-ladda-ner/riksdagstryck/bestall-enstaka-riksdagstryck/", { tag: '@kaosapan' }, async ({ page, browserName }) => {
  test.skip(browserName !== "webkit", 'Felet hittades bara i webkit');
  test.fail(true, 'Känd bugg hittad av Kaosapan');
  const fel = [];
  page.on('pageerror', (e) => fel.push(e.message));

  await page.goto("/sv/dokument-och-lagar/bestall-och-ladda-ner/riksdagstryck/bestall-enstaka-riksdagstryck/");
  await page.waitForTimeout(1500);

  expect(fel.filter((m) => m.includes("Can't find variable: jQuery"))).toEqual([]);
});
