// Lasttest av riksdagen.se.   k6 run -e BAS=https://<testmiljö> -e TAKT=20 -e TID=10m prestanda/k6.js
import http from 'k6/http';
import exec from 'k6/execution';
import { check } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const BAS = (__ENV.BAS || 'https://www.riksdagen.se').replace(/\/$/, '');
const TAKT = Number(__ENV.TAKT || 1);          // anrop per sekund och scenario
const TID = __ENV.TID || '1m';
const PROD = /\/\/(www\.)?riksdagen\.se$/.test(BAS);
if (PROD && TAKT > 2 && __ENV.PROD_GODKAND !== 'ja') throw new Error('Högst TAKT=2 mot prod. Avtalat fönster? Sätt PROD_GODKAND=ja.');

const sidor = JSON.parse(open('./sidor.json'));
const POPULARA = ['/sv/', '/sv/aktuellt/', '/sv/sok/', '/sv/webb-tv/', '/sv/ledamoter-och-partier/ledamoterna/', '/sv/dokument-och-lagar/'];
const MISSTYPER = ['sok', 'redaktionell', 'video', 'dokument'].filter((t) => sidor[t].length);
const MENY = ['sv', 'sv/aktuellt', 'sv/sok', 'sv/dokument-och-lagar', 'sv/ledamoter-och-partier', 'sv/sa-fungerar-riksdagen', 'sv/kontakt-och-besok', 'sv/webb-tv'];

const tid = new Trend('svarstid', true);
const storlek = new Trend('html_kb');
const status = new Counter('statuskoder');

const scen = (e, t) => ({ executor: 'constant-arrival-rate', exec: e, rate: t, timeUnit: '1s', duration: TID, preAllocatedVUs: Math.max(5, t * 3), maxVUs: Math.max(20, t * 10) });
export const options = {
  scenarios: {
    traff: scen('traff', TAKT),                 // populära sidor om och om igen = varm cache
    miss: scen('miss', TAKT),                   // ny adress varje gång = cachen hjälper inte
    besok: { ...scen('besok', 1), timeUnit: PROD ? '5s' : `${1 / TAKT}s` }, // startsida + menyns förhämtningar
  },
  thresholds: {
    checks: ['rate>0.99'],
    http_req_failed: ['rate<0.01'],
    dropped_iterations: ['count<5'],            // agenten hinner inte = resultatet går inte att lita på
    'svarstid{grupp:traff}': ['p(95)<500'],
    'svarstid{grupp:forhamtning}': ['p(95)<500'],
    'svarstid{typ:sok}': ['p(95)<3000'],
    'svarstid{typ:redaktionell}': ['p(95)<3000'],
    'svarstid{typ:video}': ['p(95)<3000'],
    'svarstid{typ:dokument}': ['p(95)<3000'],
    'html_kb{typ:sok}': ['max>0'], 'html_kb{typ:dokument}': ['max>0'],
    'statuskoder{kod:429}': ['count<1'],
  },
  summaryTrendStats: ['min', 'med', 'p(95)', 'max', 'count'],
};

function hamta(vag, tags) {
  const r = http.get(BAS + vag, { tags: { ...tags, name: tags.typ }, headers: { 'Accept-Encoding': 'gzip, br', 'User-Agent': 'k6-prestandatest' } });
  tid.add(r.timings.duration, tags); storlek.add((r.body || '').length / 1024, tags); status.add(1, { kod: String(r.status) });
  const titel = ((r.body || '').match(/<title[^>]*>([^<]*)/) || [])[1] || '';
  const ok = check(r, { 'status 200': (x) => x.status === 200, 'riktig sida, inte spärrsida': () => r.body.includes('__NEXT_DATA__') && !/begränsad tillgång/i.test(titel) });
  if (!ok) console.warn(`${r.status} ${vag} titel="${titel}"`);
  return r;
}

export function traff() { hamta(POPULARA[exec.scenario.iterationInTest % POPULARA.length], { grupp: 'traff', typ: 'popular' }); }

export function miss() {
  const i = exec.scenario.iterationInTest, typ = MISSTYPER[i % MISSTYPER.length];
  hamta(sidor[typ][Math.floor(i / MISSTYPER.length) % sidor[typ].length], { grupp: 'miss', typ });
}

export function besok() {
  const r = hamta('/sv/', { grupp: 'besok', typ: 'start' });
  const id = (r.body.match(/"buildId":"([^"]+)"/) || [])[1];
  if (!id) return;
  const h = { 'x-nextjs-data': '1', 'x-middleware-prefetch': '1', purpose: 'prefetch' };
  http.batch(MENY.map((m) => ['GET', `${BAS}/_next/data/${id}/${m}.json`, null, { headers: h, tags: { name: 'forhamtning' } }]))
    .forEach((x) => { tid.add(x.timings.duration, { grupp: 'forhamtning', typ: 'forhamtning' }); check(x, { 'förhämtning 200': (y) => y.status === 200 }); });
}
