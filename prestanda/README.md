# Prestandatester (k6)

1. `node prestanda/hamta-sidor.mjs` – skapar `sidor.json` ur sajtkartan
2. `k6 run -e BAS=https://<testmiljö> -e TAKT=20 -e TID=10m prestanda/k6.js`

| Scenario | Vad det visar |
|---|---|
| traff | Populära sidor om och om igen – varm cache |
| miss | Ny adress varje gång – servern måste arbeta |
| besok | Startsidan plus menyns förhämtningar, som en webbläsare |

De tre ovan körs tillsammans. Andra tester väljs med `-e TEST=`:

| TEST | Vad det visar |
|---|---|
| kall | Väntar ut cachen (`VILA`, 190 s) och lägger sedan på full last. Kräver att ingen annan trafik finns, alltså testmiljön |
| utgang | En tung sida (`SIDA`) hela tiden – skriver ut toppar över 400 ms och när de kom |

`node prestanda/sondera.mjs` letar efter svagheter med enstaka anrop.

`TAKT` är anrop per sekund **per scenario** (`besok` gör dessutom 8 förhämtningar per varv).
Mot prod stoppar scriptet allt över `TAKT=2` om inte `PROD_GODKAND=ja` är satt.
Med `BAS` mot testmiljön: kör även steg 1 med samma `BAS`, så att adresserna finns där.
HTML-rapport: sätt `K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=rapport.html`.
Gränsvärdena är startvärden. Sätt egna när ni har en veckas mätningar.
