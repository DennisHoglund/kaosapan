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

## Rapport

```
mkdir -p resultat
k6 run --out json=resultat/bas.json.gz -e TEST=bas prestanda/k6.js     # ett eller flera test
node prestanda/rapport.mjs resultat                                    # → resultat/rapport.html
```

Rapporten är en enda fil utan externa beroenden, så den kan läggas direkt på IIS-sajten.
Spara `resultat/historik.json` mellan körningarna för att få trenden. Texterna i rapporten (`namn`, `syfte`, `omRod`) ändras i `config.json`.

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

## Bilder och filer (`helsida`)

Bara `helsida` (dator) och `helsida_mobil` hämtar bilder, CSS, JavaScript och typsnitt. De läses ur HTML-sidan vid varje besök, som `inferHtmlResources` i Gatling.
Ett besök är 30–40 anrop, därför är `andel` 0.02: då motsvarar `TAKT` ungefär anrop per sekund även här.
Hämtning sker bara från värdarna i `resursvardar`. Mot testmiljön: `-e RESURSVARDAR=<webbvärd>,<bildvärd>`, annars bara webbvärden.
Skärmarna ligger under `skarmar`: `bredd` i CSS-pixlar och `tathet`. Bildstorleken väljs efter dem, med samma regler som Chrome.
`node prestanda/jamfor.mjs` jämför valen med riktiga Chrome, bild för bild. Kör den när sajtens HTML har ändrats.
Inte med: filer som laddas av JavaScript, webbanalys och socket-anslutningen.

## Skydd

Mot prod går det inte att köra över `maxTakt` (anrop per sekund och scenario) utan `PROD_GODKAND=ja`, även om man valt fel miljö.

### Testagenten i prod (rate limit 250 anrop/s per IP)

| PROFIL | `bas` ger ungefär | Av gränsen |
|---|---|---|
| `agent_natt` | 35 anrop/s | 14 % |
| `agent_topp` | 170 anrop/s | 68 % |

`bas` gör drygt 4 anrop per `TAKT`, eftersom testet har flera delar och förhämtningar. Övriga test ligger på högst `TAKT` anrop/s.
Kör ett test i taget från agenten. `agent_topp` körs bara efter avstämning med drift.

## Prova utan trafik

`node prestanda/attrapp.mjs` startar en låtsassajt. Kör sedan med `lokal` som miljö. Pipelinen gör det för alla testfall vid varje push.

`[prod]` i commit-texten kör alla test försiktigt mot prod. `[bildval]` jämför bara bildvalen med Chrome.

Historiken sparas även när ett test är rött.
