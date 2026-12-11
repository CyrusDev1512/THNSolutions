// Developer's machine, no network: posWalk against a made-up POS shop that updates orders the way the real one does
// (a steady trickle, and hundreds of orders updated in the same second, some of them updated again minutes later,
// also while a run is reading). Checks that no update is passed over, and prints how far behind the reading gets,
// next to the way of reading it replaces.
//   npx esbuild poswalk-check.ts --bundle --platform=node --format=esm --outfile=<tmp>.mjs && node <tmp>.mjs
import { posWalk, type Page, type Win } from './src/poswalk'

type Order = { id: number; inserted: number; updated: number; ver: number }
const SIZE = 50
let seed = 7
const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296

/** The reading before poswalk.ts: a full page is read first; a window holding more is made shorter and read again. */
async function oldWalk(start: number, w: Win, now: number, size: number, read: (s: number, e: number, p: number, n: number) => Promise<Page>) {
  const paging = w.end !== undefined, end = w.end ?? Math.min(now, start + (w.span ?? 600)), page = w.page ?? 1
  if (!paging && end - start < 45) return { cursor: start, next: w, orders: [] as any[] }
  const fit = (total: number) => Math.max(60, Math.min(3600, Math.floor((end - start) * size * 0.75 / Math.max(total, 1))))
  let next = w, cursor = start
  const r = await read(start, end, page, size)
  if (paging) { if (page <= 1) { cursor = end; next = { span: 60 } } else next = { end, page: Math.max(1, Math.min(page, r.pages) - 1) } }
  else if (r.pages <= 1) { cursor = end; next = { span: fit(r.total) } }
  else if (end - start > 60) next = { span: fit(r.total) }
  else next = { end, page: r.pages }
  return { cursor, next, orders: r.orders }
}

async function run(name: string, walk: typeof oldWalk, hours: number, midRun: boolean) {
  seed = 7
  const orders = new Map<number, Order>(), seen = new Map<number, number>(), again: [number, number][] = []
  const t0 = 1_000_000
  let id = 0, t = t0, cursor = t, w: Win = {}, maxLag = 0, lagSum = 0, heavy = 0, reads = 0, maxRun = 0, inRun = 0
  const touch = (o: Order, at: number) => { o.updated = at; o.ver++ }
  const add = (at: number) => { const o = { id: ++id, inserted: at, updated: at, ver: 1 }; orders.set(o.id, o); return o }
  for (let i = 0; i < 4000; i++) add(t - 86400 + Math.floor(rnd() * 86000)) // yesterday's orders, there to be updated
  const some = () => orders.get(1 + Math.floor(rnd() * id))!
  const read = async (s: number, e: number, page: number, size: number): Promise<Page> => {
    // While a run reads, orders it has not reached yet are updated again and leave its window.
    if (midRun && reads && rnd() < 0.3) for (const o of [...orders.values()].filter(o => o.updated >= s && o.updated <= e).slice(0, 3)) touch(o, t + 25)
    reads++
    const list = [...orders.values()].filter(o => o.updated >= s && o.updated <= e).sort((a, b) => b.inserted - a.inserted || b.id - a.id)
    const out = list.slice((page - 1) * size, page * size)
    if (size > 1) { heavy++; inRun += out.length; for (const o of out) seen.set(o.id, o.ver) }
    return { orders: out.map(o => ({ ...o })), pages: Math.ceil(list.length / size), total: list.length }
  }
  const minute = async (quiet: boolean) => {
    if (!quiet) {
      for (let k = 0; k < 60; k++) if (rnd() < 8 / 60) (rnd() < 0.6 ? add(t + k) : touch(some(), t + k)) // the trickle
      if (rnd() < 1 / 14) { // hundreds of orders in one second; a fifth of them again a few minutes later
        const at = t + Math.floor(rnd() * 60), n = 120 + Math.floor(rnd() * 260)
        for (let k = 0; k < n; k++) { const o = some(); touch(o, at); if (rnd() < 0.2) again.push([o.id, at + 120 + Math.floor(rnd() * 240)]) }
      }
      for (let k = again.length - 1; k >= 0; k--) if (again[k][1] < t + 60) { touch(orders.get(again[k][0])!, Math.max(t, again[k][1])); again.splice(k, 1) }
    }
    t += 60; reads = 0; inRun = 0
    const r = await walk(cursor, w, t - 30, SIZE, read)
    cursor = r.cursor; w = r.next; maxRun = Math.max(maxRun, inRun)
    const lag = t - 30 - cursor; maxLag = Math.max(maxLag, lag); lagSum += lag
  }
  for (let m = 0; m < hours * 60; m++) await minute(false)
  const lagEnd = t - 30 - cursor
  let extra = 0
  while ((t - 30 - cursor >= 45 || w.end !== undefined) && extra < 5000) { await minute(true); extra++ }
  const missed = [...orders.values()].filter(o => o.updated >= t0 && o.updated <= cursor && seen.get(o.id) !== o.ver).length
  console.log(`${name.padEnd(22)} updates ${String([...orders.values()].reduce((a, o) => a + o.ver, 0) - 4000).padStart(5)} | behind: average ${Math.round(lagSum / (hours * 60 + extra) / 60)} min, worst ${Math.round(maxLag / 60)} min, at the end ${Math.round(lagEnd / 60)} min`
    + ` | pages read ${heavy} | most orders in one run ${maxRun} | updates passed over ${missed}`)
  return { missed, maxLag, maxRun }
}

const a = await run('before', oldWalk, 8, false)
const b = await run('poswalk', posWalk as any, 8, false)
const c = await run('poswalk, busy reads', posWalk as any, 8, true)
const ok = b.missed === 0 && c.missed === 0 && b.maxRun <= SIZE && c.maxRun <= SIZE && b.maxLag < a.maxLag
console.log(ok ? 'OK' : 'FAILED'); process.exit(ok ? 0 : 1)
