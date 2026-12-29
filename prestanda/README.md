# Prestandatester för riksdagen.se

**Allt som brukar ändras ligger i `config.json`**: miljöer, last, sidtyper, testfall och gränsvärden.

## Köra

```
node prestanda/hamta-sidor.mjs prod
k6 run -e TEST=bas -e MILJO=prod -e PROFIL=verifiera prestanda/k6.js
```

Testmiljön (adressen skrivs inte in i repot):

```
BAS=https://<test> node prestanda/hamta-sidor.mjs test
k6 run -e MILJO=test -e BAS=https://<test> -e DATA=https://<test-data> -e PROFIL=last -e TEST=sok prestanda/k6.js
```

HTML-rapport: sätt `K6_WEB_DASHBOARD=true` och `K6_WEB_DASHBOARD_EXPORT=rapport.html`.
Slutkod 99 betyder att ett gränsvärde inte höll, så pipelinen blir röd.

## Ändra

| Jag vill… | Ändra i `config.json` |
|---|---|
| justera ett gränsvärde (ms) | `tester.<test>.scenarier.<del>.granser` |
| ändra last eller längd | `profiler` |
| följa med när sajten byter adresser | `sidtyper.<typ>.monster` |
| lägga till ett testfall | nytt block under `tester` |

Ett nytt testfall kräver ingen kod:

```json
"kalender": {
  "syfte": "Kalendern med olika månader",
  "scenarier": { "kalender": { "sidor": ["/sv/aktuellt/kalendersida/?p={tal:1-50}"], "granser": { "p(95)": 2000 } } }
}
```

`sidor` är `"populara"`, `"typ:<sidtyp>"` eller en egen lista. Platshållare: `{unik}`, `{ord}`, `{tal:1-500}`.
Fler val: `andel` (av takten), `status` (väntad kod), `maste` (text i svaret), `tillagg`, `loggaOver` (ms), `faser`, `vard: "data"`.

## Skydd

Mot prod går det inte att köra över `maxTakt` (anrop per sekund och scenario) utan `PROD_GODKAND=ja`, även om man valt fel miljö.

## Prova utan trafik

`node prestanda/attrapp.mjs` startar en låtsassajt. Kör sedan med `lokal` som miljö. Pipelinen gör det för alla testfall vid varje push.
