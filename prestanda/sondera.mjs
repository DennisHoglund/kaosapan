// Letar efter testvärda svagheter med enstaka anrop: cachenycklar, 404, djup bläddring, stora svar.
const BAS = process.env.BAS || 'https://www.riksdagen.se';
const vila = (ms) => new Promise((r) => setTimeout(r, ms));
async function h(u, headers = {}) {
  const t = performance.now();
  try { const r = await fetch(u.startsWith('http') ? u : BAS + u, { headers: { 'user-agent': 'k6-prestandatest', ...headers }, redirect: 'manual', signal: AbortSignal.timeout(45000) });
    const forst = Math.round(performance.now() - t), b = await r.arrayBuffer(); await vila(400);
    return `${r.status} ${forst}/${Math.round(performance.now() - t - 400)}ms ${Math.round(b.byteLength / 1024)}kB [${r.headers.get('cache-control') || '-'}] ${r.headers.get('x-nextjs-cache') || ''} ${r.headers.get('location') || ''}`;
  } catch (e) { return 'FEL ' + e.message; }
}
const R = Date.now().toString(36);
const serie = async (namn, lista) => { console.log('\n## ' + namn); for (const [t, u, hd] of lista) console.log(' ', t.padEnd(24), await h(u, hd)); };
await h('/sv/'); const v = '/sv/sa-fungerar-riksdagen/demokrati/';
await serie('Okända parametrar', [['ren 1', v], ['ren 2', v], ['ren 3', v], ['utm ny', `${v}?utm_source=${R}`], ['utm igen', `${v}?utm_source=${R}`], ['utm igen', `${v}?utm_source=${R}`], ['fbclid ny', `${v}?fbclid=${R}`], ['ren igen', v]]);
await serie('Komprimering delar cache?', [['gzip', v, { 'accept-encoding': 'gzip' }], ['br', v, { 'accept-encoding': 'br' }], ['ingen', v, { 'accept-encoding': 'identity' }], ['ingen igen', v, { 'accept-encoding': 'identity' }]]);
await serie('404', [['404 ny', `/sv/finns-inte-${R}/`], ['404 igen', `/sv/finns-inte-${R}/`], ['404 igen', `/sv/finns-inte-${R}/`], ['dokument saknas', `/sv/dokument-och-lagar/dokument/motion/saknas_${R}/`], ['dokument saknas igen', `/sv/dokument-och-lagar/dokument/motion/saknas_${R}/`]]);
await serie('Omdirigeringar', [['utan snedstreck', '/sv/aktuellt'], ['utan www', 'https://riksdagen.se/sv/aktuellt/'], ['roten', '/']]);
await serie('Djup bläddring i sök', [1, 50, 500, 5000, 30000].map((p) => ['sida ' + p, `/sv/sok/?avd=dokument&q=skola&p=${p}`]));
await serie('Sökvarianter', [['ett ord', '/sv/sok/?avd=dokument&q=kommun'], ['fras', '/sv/sok/?avd=dokument&q=%22ekonomisk+politik%22'], ['många ord', '/sv/sok/?avd=dokument&q=skola+och+vård+eller+klimat+samt+energi'], ['jokertecken', '/sv/sok/?avd=dokument&q=sk*'], ['inga träffar', `/sv/sok/?avd=dokument&q=zzqx${R}`], ['datumsort', '/sv/sok/?avd=dokument&q=kommun&sort=datum&sortorder=desc']]);
await serie('data.riksdagen.se', [['lista json', 'https://data.riksdagen.se/dokumentlista/?sok=skola&utformat=json'], ['samma igen', 'https://data.riksdagen.se/dokumentlista/?sok=skola&utformat=json'], ['ledamöter json', 'https://data.riksdagen.se/personlista/?utformat=json'], ['ledamöter igen', 'https://data.riksdagen.se/personlista/?utformat=json']]);
await serie('Engelska', [['en 1', '/en/'], ['en 2', '/en/']]);
