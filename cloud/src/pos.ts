// POS Pancake, read-only: orders updated in a time window of one shop (GET shops/<id>/orders, api_key in the query, as
// POS requires). Standalone demo: every POS order counts (there is no Webcake webhook here), cancelled (6) does not.
import { campaignRef, noteFields, orderOwner, pageKey } from './attrib'
import { get, refsOf, vnd, type Ctx } from './util'

const BASE = 'https://pos.pages.fm/api/v1/'
// Only what the demo reads of an order (POS returns just these when asked with fields[]).
const FIELDS = ['id', 'system_id', 'inserted_at', 'status', 'money_to_collect', 'total_price_after_sub_discount', 'cod', 'order_currency', 'note', 'marketer', 'link']
const amount = (o: any) => { for (const k of ['money_to_collect', 'total_price_after_sub_discount', 'cod']) if (typeof o[k] === 'number' && o[k] > 0) return o[k]; return 0 }
const vnDate = (iso: string) => new Date(new Date(iso.endsWith('Z') || /[+-]\d\d:\d\d$/.test(iso) ? iso : iso + 'Z').getTime() + 7 * 3600e3).toISOString().slice(0, 10)

/** One page of the orders a shop updated in [start, end] (unix seconds). A page of one order is a count: it asks for the id only. */
export async function posPage(c: Ctx, shop: string, key: string, start: number, end: number, page: number, size: number) {
  const q = new URLSearchParams({ api_key: key, page_number: String(page), page_size: String(size), updateStatus: 'updated_at', startDateTime: String(start), endDateTime: String(end) })
  for (const f of size === 1 ? ['id'] : FIELDS) q.append('fields[]', f) // a full order is about 15 KB, these fields about 1.3 KB
  const r = await get(c, `${BASE}shops/${shop}/orders?${q}`)
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok || j.success === false) throw new Error(`pos ${r.status}`)
  return { orders: (j.data ?? []) as any[], pages: Number(j.total_pages ?? 1), total: Number(j.total_entries ?? (j.data ?? []).length) }
}

/** The name POS gives a shop (GET shops with the shop's key), or '' when POS does not answer. Read once per shop. */
export async function posShopName(c: Ctx, shop: string, key: string) {
  try {
    const r = await get(c, `${BASE}shops?api_key=${encodeURIComponent(key)}`)
    const j: any = await r.json().catch(() => ({}))
    const s = (j.shops ?? j.data ?? []).find((x: any) => String(x.id) === shop)
    return r.ok && s?.name ? String(s.name).trim().slice(0, 80) : ''
  } catch { return '' }
}

// A status change only writes when it is a cancel or an undo of one: THN tells only those apart, and the many
// delivery steps of an order (each a row and an index entry written) used up the 100,000 rows a day D1 Free allows.
// One statement for the whole page: the rows travel as one JSON text and D1 unpacks them (binding each order costs
// Worker CPU). An order that did not change costs no write. A person found earlier by campaign stays unless the
// order's code changed.
// j.value, not value: pos_order has a column `value` too, so inside the NOT EXISTS below a bare `value` was o.value. The
// check then never matched by id and scanned every order for each order of the page: about 28,700 rows read a run,
// 17 million a day, D1 Free out of reads by noon (16/12/2026).
const F = (i: number) => `json_extract(j.value, '$[${i}]')`
const UPSERT = `INSERT INTO pos_order (id, shop_id, team_id, person_id, ads_code, created_at, date, status, counted, value, currency, value_vnd, updated_at, campaign_ref, page_key)
  SELECT ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(F).join(', ')}, ?1, ${F(12)}, ${F(13)} FROM json_each(?2) j
  -- Orders that are there already and unchanged are left out before the insert: an upsert whose update is skipped
  -- still counted against D1's daily rows written (a backlog of 37,000 re-read orders used up the day).
  -- Orders the demo never shows are left out too: created before the shop counts (pos_shop.counts_from), or dated
  -- before the first day publish shows (state 'from', floored like publish at the first of last month, ?4). POS reports
  -- old orders as updated by the tens of thousands (15/12: 35,700 November orders, about 107,000 rows, the whole day).
  WHERE substr(${F(5)}, 1, 19) >= COALESCE(substr((SELECT counts_from FROM pos_shop WHERE shop_id = ?3), 1, 19), '')
  AND ${F(6)} >= MAX(COALESCE((SELECT value FROM state WHERE key = 'from'), ''), ?4)
  AND NOT EXISTS (SELECT 1 FROM pos_order o WHERE o.id = ${F(0)} AND (o.status = '6') IS (${F(7)} = '6') AND o.counted IS ${F(8)}
    AND o.value IS ${F(9)} AND o.value_vnd IS ${F(11)} AND o.ads_code IS ${F(4)} AND o.campaign_ref IS ${F(12)} AND o.page_key IS ${F(13)}
    AND (${F(3)} IS NULL OR o.person_id IS ${F(3)}))
  ON CONFLICT (id) DO UPDATE SET
    person_id = CASE WHEN excluded.person_id IS NOT NULL THEN excluded.person_id WHEN pos_order.ads_code IS NOT excluded.ads_code THEN NULL ELSE pos_order.person_id END,
    ads_code = excluded.ads_code, created_at = excluded.created_at, date = excluded.date, status = excluded.status, counted = excluded.counted,
    value = excluded.value, currency = excluded.currency, value_vnd = excluded.value_vnd, updated_at = excluded.updated_at, campaign_ref = excluded.campaign_ref, page_key = excluded.page_key
  WHERE (pos_order.status = '6') IS NOT (excluded.status = '6') OR pos_order.counted IS NOT excluded.counted OR pos_order.value IS NOT excluded.value
     OR pos_order.value_vnd IS NOT excluded.value_vnd OR pos_order.ads_code IS NOT excluded.ads_code OR pos_order.campaign_ref IS NOT excluded.campaign_ref OR pos_order.page_key IS NOT excluded.page_key
     OR (excluded.person_id IS NOT NULL AND pos_order.person_id IS NOT excluded.person_id)`

/** The first day publish could show (the first of last month, Vietnam time); state 'from' can only move it later. */
const shownFloor = (now = Date.now()) => { const d = new Date(now + 7 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 8) + '01' }

export function ordersStmt(c: Ctx, s: { shop_id: string; team_id: string; currency: string }, orders: any[]) {
  const refs = refsOf(c, s.team_id)
  const rows = orders.map(o => {
    const created = String(o.inserted_at ?? ''), date = vnDate(created)
    const value = amount(o), cur = o.order_currency || s.currency
    const native = cur === 'THB' || cur === 'MYR' ? value / 100 : value
    const fields = noteFields(o.note), [code, person] = orderOwner(o, refs, fields)
    return [String(o.system_id ?? o.id), s.shop_id, s.team_id, person, code || null, created, date, String(o.status ?? ''),
      Number(o.status) === 6 || !native ? 0 : 1, native, cur, vnd(c, s.team_id, date, native, cur), campaignRef(o, fields), pageKey(fields.link ?? fields.Link ?? o.link)]
  })
  return c.env.DB.prepare(UPSERT).bind(c.now, JSON.stringify(rows), s.shop_id, shownFloor())
}
