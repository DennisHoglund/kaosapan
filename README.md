# Kaosapan 🐒

Monkey testing av riksdagen.se. Varje natt släpps [gremlins.js](https://github.com/marmelab/gremlins.js) lös i Playwright på mobil (iPhone/WebKit och Pixel/Chromium): slumpmässiga tryck, svep, scroll, formulär och konstiga tecken. Allt som går sönder sparas och visas i en PWA i grönt på svart.

**PWA:** https://dennishoglund.github.io/kaosapan/

## Vad apan letar efter
| Fynd | Allvar |
|---|---|
| `js-error` – ofångat JS-fel på sidan | hög |
| `http-5xx` – serverfel på sida/XHR/fetch | hög |
| `crash` – fliken kraschade | hög |
| `http-4xx` – t.ex. trasig länk (404) | medel |
| `console-error` – fel i konsolen | låg |

Apan stannar på `allowedHosts`, och länkar till PDF och andra filer blockeras.

## Upprepbart kaos
Varje session har ett **seed**. Samma seed ger exakt samma slumpföljd, så ett fynd kan köras om:

```bash
npm ci && npx playwright install chromium webkit
node kaos.mjs --page "/sv/webb-tv/" --device "iPhone 14" --seed 26112900 --actions 300
```

Kommandot för varje session finns i PWA:n under "kör om exakt samma kaos". I Actions går det också via **Run workflow** med seed.

Vid fynd sparas video (i PWA:n) och Playwright-trace (som artifact i Actions, öppnas med `npx playwright show-trace`).

## Krympapan ✂
Efter varje körning kör `krymp.mjs` om stegen före varje unikt fynd (hög/medel), skalar bort allt som inte behövs (delta debugging) och verifierar resultatet två gånger. Ut kommer en färdig spec, t.ex.:

```js
await page.goto('/sv/webb-tv/');
await page.getByRole('button', { name: 'Föregående månad', exact: true }).first().click();
expect(fel.filter((m) => m.includes('Cannot read properties'))).toEqual([]);
```

**Till sviten:** öppna fyndet i PWA:n → *kopiera test* eller *ladda ner .spec.js* → lägg i t.ex. `tests/kaosapan/`.
- Relativa sökvägar → din `baseURL` styr test/prod.
- `test.skip(browserName !== 'webkit')` om felet bara fanns i en motor → passar dina projekt.
- `test.fail()` håller sviten grön medan buggen finns. När den är rättad säger Playwright *"Expected to fail, but passed"* – ta bort raden så är det ett vanligt regressionstest.
- Taggat `@kaosapan` → `npx playwright test --grep @kaosapan`.

Lokalt: `node krymp.mjs --run <runId>`.

## Struktur
- `kaos.mjs` – runnern
- `krymp.mjs` – krympapan
- `kaos.config.json` – sidor, devices, antal handlingar
- `docs/` – PWA:n (GitHub Pages), `docs/data/` – resultat från körningarna
- `test/` – självtest: apan måste hitta kända buggar på en lokal testsida
- `.github/workflows/` – `kaos.yml` (nattligt), `selftest.yml`, `pages.yml`

## Lokalt
- `KAOS_CHANNEL=chrome` – kör med installerad Chrome i stället för Playwrights Chromium
- `KAOS_DEBUG=1` – visa batch-fel
