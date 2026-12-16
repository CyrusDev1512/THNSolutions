// Quản lý đơn hàng (user 15/12/2026: "hiện đầy đủ" customer, products, price and the page the customer bought on).
// One Team, one day: the orders POS holds for the Team's shops, read from POS when the screen asks (GET only) and never
// written to D1. Who an order counts for: what THN decided (pos_order.person_id, D1, read only); an order THN has not
// stored yet (POS read behind, or D1's daily writes used up) gets the same Ads-code rule pos.ts applies (orderOwner).
import { noteFields, orderOwner, pageKey } from './attrib'
import { keysOf } from './keys'
import { load as loadRefs, newCtx, refsOf } from './util'
import { orSnap, rowsOf } from './snapshot'
import { isD1Limit } from './fail'
import type { Env } from './index'

const POS = 'https://pos.pages.fm/api/v1/'
const PAGE = 100, MAX_PAGES = 5 // up to 500 orders a shop a day; POS answers one page in about a second
const FIELDS = ['id', 'system_id', 'inserted_at', 'status', 'status_name', 'money_to_collect', 'total_price', 'total_price_after_sub_discount',
  'cod', 'shipping_fee', 'order_currency', 'note', 'link', 'marketer', 'bill_full_name', 'bill_phone_number', 'shipping_address', 'items']
// Pancake POS gives THB and MYR in 1/100 (pos.ts); other currencies whole.
const MINOR: Record<string, number> = { THB: 100, MYR: 100 }
// The package line a LadiPage / Webcake form writes into the POS note, under any of these names.
const PACKAGE = /^(g[oó]i|combo|package|goi_?san_?pham|g[oó]i s[aả]n ph[aẩ]m|lựa chọn|lua_?chon)/iu

const dayStart = (d: string) => Math.floor(Date.parse(d + 'T00:00:00+07:00') / 1000)
const vnToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
const str = (v: unknown) => (typeof v === 'string' ? v : v == null ? '' : String(v)).trim()
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : Number(v) || 0)

// One isolate keeps a Team's day for 60 s, so opening the screen twice (or on two phones) is one read of POS.
const memo = new Map<string, { at: number; body: string }>()

async function page(key: string, shop: string, a: number, b: number, n: number) {
  const q = new URLSearchParams({ api_key: key, page_number: String(n), page_size: String(PAGE), updateStatus: 'inserted_at', startDateTime: String(a), endDateTime: String(b) })
  for (const f of FIELDS) q.append('fields[]', f)
  const r = await fetch(`${POS}shops/${shop}/orders?${q}`)
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok || j.success === false || !Array.isArray(j.data)) throw new Error(`POS ${r.status}`)
  return { data: j.data as any[], pages: Math.min(MAX_PAGES, Number(j.total_pages) || 1) }
}

/** What the screen shows of one POS order. Money in the order's own currency. */
export function shape(o: any, cur: string) {
  const div = MINOR[cur] ?? 1, money = (v: unknown) => num(v) / div
  const f = noteFields(o.note), ship = o.shipping_address && typeof o.shipping_address === 'object' ? o.shipping_address : {}
  const link = str(f.link ?? f.Link ?? o.link)
  const items = (Array.isArray(o.items) ? o.items : []).filter((i: any) => i && typeof i === 'object').map((i: any) => {
    const v = i.variation_info && typeof i.variation_info === 'object' ? i.variation_info : {}
    return [str(v.name || i.name).slice(0, 120) || 'Sản phẩm', num(i.quantity) || 1, money(v.retail_price ?? i.retail_price)]
  })
  const pk = Object.keys(f).find(k => PACKAGE.test(k))
  const goods = [o.total_price_after_sub_discount, o.total_price, o.money_to_collect, o.cod].map(money).find(v => v > 0) ?? 0
  let campaign = ''
  try { const u = new URL(/^https?:\/\//i.test(link) ? link : 'https://' + link); campaign = str(u.searchParams.get('utm_campaign')) } catch { /* not a link */ }
  return {
    id: str(o.system_id ?? o.id), show: str(o.id), at: str(o.inserted_at), status: str(o.status), status_name: str(o.status_name),
    name: str(o.bill_full_name || ship.full_name), phone: str(o.bill_phone_number || ship.phone_number),
    address: str(f.address ?? f.dia_chi ?? f['Địa chỉ']) || str(ship.full_address || ship.address),
    package: pk ? str(f[pk]).slice(0, 160) : '', items, goods, ship: money(o.shipping_fee), cod: money(o.cod ?? o.money_to_collect),
    currency: cur, link: link.slice(0, 400), page_key: pageKey(link), campaign: campaign.slice(0, 120),
  }
}

/** GET /api/orders?team=<team id>&day=YYYY-MM-DD (today when left out; only the last 31 days). */
export async function orders(req: Request, env: Env): Promise<Response> {
  const p = new URL(req.url).searchParams, team = str(p.get('team')), today = vnToday()
  const day = /^\d{4}-\d{2}-\d{2}$/.test(p.get('day') ?? '') ? p.get('day')! : today
  const res = (body: string, status = 200) => new Response(body, { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
  if (!team || day > today || dayStart(today) - dayStart(day) > 31 * 86400) return res('{"error":"bad request"}', 400)
  const hit = memo.get(team + day)
  if (hit && Date.now() - hit.at < 60e3) return res(hit.body)

  const c = newCtx(env)
  await loadRefs(c, [])
  const shops = await orSnap(env, async () => (await env.DB.prepare('SELECT shop_id, currency FROM pos_shop WHERE team_id = ?').bind(team).all<{ shop_id: string; currency: string }>()).results,
    sn => rowsOf(sn, 'pos_shop').filter(r => r.team_id === team))
  const owner = new Map<string, string | null>()
  const keys = (await keysOf(env)).pos
  const a = dayStart(day), b = Math.min(a + 86400, Math.floor(Date.now() / 1000))
  const out: ReturnType<typeof shape>[] = [], err: string[] = []
  await Promise.all(shops.map(async s => {
    const key = keys.find(k => String(k.shop_id) === String(s.shop_id))?.api_key
    if (!key) { err.push('Shop chưa có khóa POS'); return }
    try {
      const first = await page(key, s.shop_id, a, b, 1)
      const rest = await Promise.all(Array.from({ length: first.pages - 1 }, (_, i) => page(key, s.shop_id, a, b, i + 2)))
      for (const o of [first, ...rest].flatMap(x => x.data)) { const x = shape(o, str(o.order_currency) || s.currency); owner.set(x.id, orderOwner(o, refsOf(c, team))[1]); out.push(x) }
    } catch (e) { err.push(String((e as Error).message).slice(0, 40)) }
  }))
  // Who each order counts for, and whether it counts: what THN already decided (D1, read only).
  const who = new Map<string, { person_id: string | null; counted: number }>()
  // D1 out of reads: who POS and the codes name (attrib.ts), as THN would decide it, until D1 opens again.
  try {
    for (let i = 0; i < out.length; i += 90) {
      const ids = out.slice(i, i + 90).map(o => o.id)
      const r = await env.DB.prepare(`SELECT id, person_id, counted FROM pos_order WHERE id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<any>()
      for (const x of r.results) who.set(String(x.id), x)
    }
  } catch (e) { if (!isD1Limit(e)) throw e; who.clear() }
  out.sort((x, y) => (x.at < y.at ? 1 : -1))
  const body = JSON.stringify({ day, at: new Date().toISOString(), err, orders: out.map(o => ({ ...o, person_id: who.has(o.id) ? who.get(o.id)!.person_id : owner.get(o.id) ?? null, counted: who.get(o.id)?.counted ?? (o.status !== '6' && o.goods > 0 ? 1 : 0) })) })
  if (!err.length) memo.set(team + day, { at: Date.now(), body })
  return res(body)
}
