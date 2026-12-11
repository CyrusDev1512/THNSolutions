// Developer's machine: calls the lanes at the same rhythm as the crons in wrangler.toml and prints one line per tick.
// node simulate.mjs <minutes>
import fs from 'node:fs'
const key = fs.readFileSync(new URL('./secrets/sync-key', import.meta.url), 'utf8').trim(), minutes = Number(process.argv[2]) || 15
const run = async q => { try { const r = await fetch('http://127.0.0.1:8787/api/sync?' + q, { method: 'POST', headers: { 'x-sync-key': key } }); return (await r.json())[0] } catch (e) { return { error: String(e.message) } } }
for (let m = 0; m < minutes; m++) {
  const t0 = Date.now(), jobs = [run('lane=pos&i=0'), run('lane=pos&i=1')]
  if (m % 2 === 0) jobs.push(run('lane=ads'))
  if (m % 10 === 0) jobs.push(run('lane=publish'))
  for (const r of await Promise.all(jobs)) console.log(new Date().toISOString().slice(11, 19), JSON.stringify(r))
  await new Promise(r => setTimeout(r, Math.max(0, 60000 - (Date.now() - t0))))
}
