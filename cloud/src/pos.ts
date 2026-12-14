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

// One statement for the whole page: the rows travel as one JSON text and D1 unpacks them (binding each order costs
// Worker CPU). An order that did not change costs no write. A person found earlier by campaign stays unless the
// order's code changed.
const F = (i: number) => `json_extract(value, '$[${i}]')`
const UPSERT = `INSERT INTO pos_order (id, shop_id, team_id, person_id, ads_code, created_at, date, status, counted, value, currency, value_vnd, updated_at, campaign_ref, page_key)
  SELECT ${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(F).join(', ')}, ?1, ${F(12)}, ${F(13)} FROM json_each(?2) WHERE true
  ON CONFLICT (id) DO UPDATE SET
    person_id = CASE WHEN excluded.person_id IS NOT NULL THEN excluded.person_id WHEN pos_order.ads_code IS NOT excluded.ads_code THEN NULL ELSE pos_order.person_id END,
    ads_code = excluded.ads_code, created_at = excluded.created_at, date = excluded.date, status = excluded.status, counted = excluded.counted,
    value = excluded.value, currency = excluded.currency, value_vnd = excluded.value_vnd, updated_at = excluded.updated_at, campaign_ref = excluded.campaign_ref, page_key = excluded.page_key
  WHERE pos_order.status IS NOT excluded.status OR pos_order.counted IS NOT excluded.counted OR pos_order.value IS NOT excluded.value
     OR pos_order.value_vnd IS NOT excluded.value_vnd OR pos_order.ads_code IS NOT excluded.ads_code OR pos_order.campaign_ref IS NOT excluded.campaign_ref OR pos_order.page_key IS NOT excluded.page_key
     OR (excluded.person_id IS NOT NULL AND pos_order.person_id IS NOT excluded.person_id)`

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
  return c.env.DB.prepare(UPSERT).bind(c.now, JSON.stringify(rows))
}
