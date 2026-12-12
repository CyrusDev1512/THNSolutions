// Local preview while the Worker is busy: serves the newest page, passes /api/live to the Worker on :8787,
// and serves the static Kho snapshot at /kho/ and Đối soát sàn at /doi-soat/.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'
const STATIC = ['kho', 'doi-soat'].map(d => [d, path.resolve(fileURLToPath(new URL(`./public/${d}/`, import.meta.url)))])
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' }
const page = new URL('../THN-Solutions-demo.html', import.meta.url)
http.createServer(async (req, res) => {
  // /kho/ and /doi-soat/: the static pages in public/, the same files Cloudflare serves.
  for (const [d, root] of STATIC) {
    if (req.url === '/' + d) { res.writeHead(308, { location: `/${d}/` }); return res.end() }
    if (!req.url.startsWith(`/${d}/`)) continue
    const rel = decodeURIComponent(req.url.split('?')[0].slice(d.length + 2)) || 'index.html', file = path.resolve(root, rel)
    if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end() }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); return fs.createReadStream(file).pipe(res)
  }
  // /api/ask: THN Copilot, to a local Worker on :8798 (wrangler dev; the model itself runs on Cloudflare).
  if (req.url.startsWith('/api/ask') && req.method === 'POST') {
    const chunks = []; for await (const c of req) chunks.push(c)
    try { const r = await fetch('http://127.0.0.1:8798/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: Buffer.concat(chunks) }); res.writeHead(r.status, { 'content-type': 'application/json' }); return res.end(await r.text()) }
    catch { res.writeHead(502, { 'content-type': 'application/json' }); return res.end('{"error":"worker not running"}') }
  }
  if (req.url.startsWith('/api/live')) {
    try { const r = await fetch('http://127.0.0.1:8787/api/live'); res.writeHead(r.status, { 'content-type': 'application/json' }); return res.end(await r.text()) }
    catch { res.writeHead(502, { 'content-type': 'application/json' }); return res.end('{"error":"worker not running"}') }
  }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(page).pipe(res)
}).listen(8790, () => console.log('preview on http://localhost:8790'))
