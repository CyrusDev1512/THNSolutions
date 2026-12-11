// Local preview while the Worker is busy: serves the newest page and passes /api/live to the Worker on :8787.
import http from 'node:http'; import fs from 'node:fs'
const page = new URL('../THN-Solutions-demo.html', import.meta.url)
http.createServer(async (req, res) => {
  if (req.url.startsWith('/api/live')) { const r = await fetch('http://127.0.0.1:8787/api/live'); res.writeHead(r.status, { 'content-type': 'application/json' }); return res.end(await r.text()) }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); fs.createReadStream(page).pipe(res)
}).listen(8790, () => console.log('preview on http://localhost:8790'))
