// Developer's machine, read-only: how much CPU the synchronous part of one tick costs (parse + attribution + rows).
// The Workers Free plan allows 10 ms per run. Prints timings only.
import fs from 'node:fs'
import { campaignOwner, campaignRef, orderOwner, type Refs } from './src/attrib'
const vars = Object.fromEntries(fs.readFileSync('.dev.vars', 'utf8').split(/\r?\n/).filter(l => l.includes('=')).map(l => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim().replace(/^'|'$/g, '')] }))
let keys: any[], fb: Record<string, string[]>
try { keys = JSON.parse(vars.POS_KEYS); fb = JSON.parse(vars.FB_TOKENS) } catch { console.log('cannot parse vars'); process.exit(1) }
const refs: Refs = { codes: new Map(Array.from({ length: 60 }, (_, i) => ['THN' + String(i).padStart(3, '0'), 'p' + i])), fixes: new Map([['TNH', 'THN']]) }
const time = (fn: () => void, n = 200) => { for (let i = 0; i < 20; i++) fn(); const t = performance.now(); for (let i = 0; i < n; i++) fn(); return (performance.now() - t) / n }
const end = Math.floor(Date.now() / 1000)
for (const size of [30, 40]) {
  const k = keys[1] ?? keys[0]
  const q = new URLSearchParams({ api_key: k.api_key, page_number: '1', page_size: String(size), updateStatus: 'updated_at', startDateTime: String(end - 7200), endDateTime: String(end) })
  const text = await (await fetch(`https://pos.pages.fm/api/v1/shops/${k.shop_id}/orders?${q}`)).text()
  const parse = time(() => { JSON.parse(text) }), j = JSON.parse(text)
  const work = time(() => { for (const o of j.data) { orderOwner(o, refs); campaignRef(o); String(o.inserted_at); Number(o.status) } })
  console.log(`pos page of ${j.data.length}: ${(text.length / 1024).toFixed(0)} KB, parse ${parse.toFixed(2)} ms, attribution ${work.toFixed(2)} ms, total ${(parse + work).toFixed(2)} ms`)
}
// Facebook: ten accounts' answers for two days, as one ads tick reads them.
const team = Object.keys(fb)[0], token = fb[team][0]
const accs = (fs.readFileSync('seed/seed.sql', 'utf8').match(/'facebook', ?'(act_)?\d+'/g) ?? []).slice(0, 40).map(s => s.match(/\d+/)![0])
const day = (d: number) => new Date(Date.now() + 7 * 3600e3 - d * 86400e3).toISOString().slice(0, 10)
const texts: string[] = []
for (const id of accs) {
  const p = new URLSearchParams({ level: 'campaign', time_increment: '1', time_range: JSON.stringify({ since: day(1), until: day(0) }), limit: '500', fields: 'account_id,campaign_id,campaign_name,date_start,spend,account_currency' })
  const r = await fetch(`https://graph.facebook.com/v26.0/act_${id}/insights?${p}`, { headers: { authorization: `Bearer ${token}` } })
  if (r.ok) texts.push(await r.text())
}
texts.sort((a, b) => b.length - a.length)
const ten = texts.slice(0, 10)
const fbMs = time(() => { for (const t of ten) for (const x of JSON.parse(t).data ?? []) campaignOwner(x.campaign_name ?? '', refs) })
console.log(`facebook: ${texts.length} accounts answered; the 10 largest answers ${(ten.reduce((a, t) => a + t.length, 0) / 1024).toFixed(0)} KB, ${ten.reduce((a, t) => a + (JSON.parse(t).data ?? []).length, 0)} rows, parse + owner ${fbMs.toFixed(2)} ms`)
