// Låtsassajt för att prova scripten utan trafik mot riktiga sajten: node prestanda/attrapp.mjs
import { createServer } from 'node:http';
const PORT = 4173, bas = `http://localhost:${PORT}`;
const n = (v) => Array.from({ length: 150 }, (_, i) => `<url><loc>https://www.riksdagen.se${v}${i}/</loc></url>`).join('');
const mobil = (q) => /mobil/.test(q.headers['user-agent'] || '');
createServer((q, s) => {
  const svar = (kod, text, typ = 'text/html') => { s.writeHead(kod, { 'content-type': typ }); s.end(text); };
  const v = q.url;
  if (v === '/robots.txt') return svar(200, `Sitemap: https://www.riksdagen.se/karta.xml`);
  if (v === '/karta.xml') return svar(200, `<sitemapindex><loc>https://www.riksdagen.se/del.xml</loc></sitemapindex>`);
  if (v === '/del.xml') return svar(200, `<urlset>${n('/sv/dokument-och-lagar/dokument/motion/m')}${n('/sv/webb-tv/video/debatt/v')}${n('/sv/om/')}</urlset>`);
  if (v.startsWith('/dokumentlista/')) return svar(200, '{"dokumentlista":{}}', 'application/json');
  if (v.startsWith('/_next/data/attrapp/')) return svar(200, '{}', 'application/json');
  // Bara rätt val ur srcset finns: hämtar k6 fel storlek eller en noscript-bild blir det 404 och testet rött
  const ratt = mobil(q) ? ['/stor.jpg', '/_next/image/?url=x&w=640'] : ['/liten.jpg', '/_next/image/?url=x&w=272'];
  if (ratt.includes(v)) return svar(200, 'x'.repeat(400 * 1024), 'image/jpeg');
  if (/^\/a\.(css|js)$/.test(v)) return svar(200, 'x', 'text/css');
  if (/\.jpg$|^\/_next\/image/.test(v)) return svar(404, 'fel val');
  const sida = (t) => `<title>${t}</title><a href="/sv/aktuellt/">A</a><a href="${bas}/sv/sok/">S</a><link rel="stylesheet" href="/a.css"/><script src="/a.js"></script><img src="/stor.jpg" srcSet="/liten.jpg 400w, /stor.jpg 2000w" sizes="(min-width: 1024px) 380px, 100vw"/><img src="/_next/image/?url=x&amp;w=640" srcSet="/_next/image/?url=x&amp;w=272 1x, /_next/image/?url=x&amp;w=640 2x"/><noscript><img src="/lat.jpg"/></noscript><img src="https://media.riksdagen.se/images/far-inte-hamtas"/><script id="__NEXT_DATA__">{"buildId":"attrapp"}</script>`;
  setTimeout(() => svar(v.includes('saknas_') ? 404 : 200, sida('Attrapp')), 5);
}).listen(PORT, () => console.log(`Attrappen svarar på ${bas}`));
