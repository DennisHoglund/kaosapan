// Låtsassajt för att prova scripten utan trafik mot riktiga sajten: node prestanda/attrapp.mjs
import { createServer } from 'node:http';
const PORT = 4173, bas = `http://localhost:${PORT}`;
const n = (v) => Array.from({ length: 150 }, (_, i) => `<url><loc>https://www.riksdagen.se${v}${i}/</loc></url>`).join('');
createServer((q, s) => {
  const svar = (kod, text, typ = 'text/html') => { s.writeHead(kod, { 'content-type': typ }); s.end(text); };
  const v = q.url;
  if (v === '/robots.txt') return svar(200, `Sitemap: https://www.riksdagen.se/karta.xml`);
  if (v === '/karta.xml') return svar(200, `<sitemapindex><loc>https://www.riksdagen.se/del.xml</loc></sitemapindex>`);
  if (v === '/del.xml') return svar(200, `<urlset>${n('/sv/dokument-och-lagar/dokument/motion/m')}${n('/sv/webb-tv/video/debatt/v')}${n('/sv/om/')}</urlset>`);
  if (v.startsWith('/dokumentlista/')) return svar(200, '{"dokumentlista":{}}', 'application/json');
  if (v.startsWith('/_next/data/attrapp/')) return svar(200, '{}', 'application/json');
  const sida = (t) => `<title>${t}</title><a href="/sv/aktuellt/">A</a><a href="${bas}/sv/sok/">S</a><script id="__NEXT_DATA__">{"buildId":"attrapp"}</script>`;
  setTimeout(() => svar(v.includes('saknas_') ? 404 : 200, sida('Attrapp')), 5);
}).listen(PORT, () => console.log(`Attrappen svarar på ${bas}`));
