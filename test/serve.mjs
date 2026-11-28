// Minimal statisk server för självtestet. /api/fel svarar 500.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.join(path.dirname(new URL(import.meta.url).pathname), 'fixture');
export function serve(port = 4173) {
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.startsWith('/api/fel')) { res.writeHead(500); return res.end('fel'); }
    const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p);
    if (!f.startsWith(root) || !fs.existsSync(f)) { res.writeHead(404); return res.end('saknas'); }
    res.writeHead(200, { 'content-type': f.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(port, () => r(srv)));
}
