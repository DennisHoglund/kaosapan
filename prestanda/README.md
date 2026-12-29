# Prestandatester (k6)

1. `node prestanda/hamta-sidor.mjs` – skapar `sidor.json` ur sajtkartan
2. `k6 run -e BAS=https://<testmiljö> -e TAKT=20 -e TID=10m prestanda/k6.js`

| Scenario | Vad det visar |
|---|---|
| traff | Populära sidor om och om igen – varm cache |
| miss | Ny adress varje gång – servern måste arbeta |
| besok | Startsidan plus menyns förhämtningar, som en webbläsare |

`TAKT` är anrop per sekund **per scenario** (`besok` gör dessutom 8 förhämtningar per varv).
Mot prod stoppar scriptet allt över `TAKT=2` om inte `PROD_GODKAND=ja` är satt.
Med `BAS` mot testmiljön: kör även steg 1 med samma `BAS`, så att adresserna finns där.
HTML-rapport: sätt `K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=rapport.html`.
Gränsvärdena är startvärden. Sätt egna när ni har en veckas mätningar.
