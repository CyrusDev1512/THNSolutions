// Quản lý đơn hàng (/crm/orders): order list, detail, price, "Cần kiểm tra" queue, auto-excluded history,
// phone blacklist and import history. All data invented (phones 0900000xxx).
import { get, post, del, page, HttpError } from './server'
import { ORDERS, BLACKLIST, PRODUCTS, PRICE_VND, FX, minutesAgo, fakeCustomer, type DemoOrder } from './crm-data'
import { PEOPLE, TEAMS, TODAY, iso, daysAgo, rng, teamOf, personOf } from './org'

// ------------------------------------------------------------------ store version (polled every 5 s by the screen)
let revision = 1
const bump = () => { revision += 1 }
get('/api/v1/crm/webcake/version/', () => ({ version: `demo-${revision}` }))

// ------------------------------------------------------------------ helpers
const VN = 'Asia/Ho_Chi_Minh'
const PACKAGE: Record<number, string> = { 1: 'Gói 1 hộp', 2: 'Combo 2 hộp · tặng kèm', 3: 'Combo 3 hộp · miễn phí ship' }
const shipping = (o: DemoOrder) => o.currency === 'VND' ? (o.quantity >= 3 ? 0 : 30000) : o.currency === 'THB' ? (o.quantity >= 3 ? 0 : 50) : (o.quantity >= 3 ? 0 : 8)
const nativeAmount = (o: DemoOrder) => Math.round(o.unit_price * o.quantity * 100) / 100
const sourceLabel = (o: DemoOrder) => o.source === 'POS' ? 'POS (Pancake)' : o.source === 'Ladipage' ? 'LadiPage' : 'Webcake'
const platformOf = (o: DemoOrder): 'Ladipage' | 'Webcake' => o.source === 'Ladipage' ? 'Ladipage' : 'Webcake'
const pageName = (o: DemoOrder) => `${teamOf(o.team_uuid)?.code ?? 'THN'} · ${o.product}`
const local = (d: string) => new Date(d).toLocaleString('sv-SE', { timeZone: VN })

function record(o: DemoOrder, full = false) {
  const p = o.employee_uuid ? personOf(o.employee_uuid) : null
  const base = {
    uuid: o.uuid, code: o.code, version: o.version, date: o.date,
    team_uuid: o.team_uuid, team_name: teamOf(o.team_uuid)?.name ?? '', employee_name: p?.name ?? '',
    source: sourceLabel(o), source_platform: platformOf(o),
    customer_name: o.customer_name, customer_phone: o.customer_phone, customer_address: o.customer_address,
    value: String(Math.round(o.value_vnd)), processing: o.processing, delivery: o.delivery, payment: o.payment, waybill: o.waybill, carrier: o.carrier,
    lines: [{ code: `SP0${PRODUCTS.indexOf(o.product) + 1}`, product: o.product, quantity: String(o.quantity), unit_price: String(Math.round(o.unit_price * FX[o.currency])) }],
    order_context: { placed_at: o.placed_at, package: `${PACKAGE[o.quantity] ?? `${o.quantity} hộp`} · ${o.product}` },
    pricing: { amount: String(nativeAmount(o)), currency: o.currency, shipping: String(shipping(o)), source: o.history.some(h => h.action === 'price.manual') ? 'manual' : 'selected_combo', version: o.version },
    can_edit_price: true,
    marketing: { campaign_name: o.campaign, landing_url: o.landing },
  }
  return full ? { ...base, history: o.history } : base
}

function inScope(o: DemoOrder, q: URLSearchParams) {
  const team = (q.get('team') || '').split(':')[0]
  if (team && o.team_uuid !== team) return false
  const emp = q.get('employee') || ''
  if (emp === 'unassigned' ? !!o.employee_uuid : emp && o.employee_uuid !== emp) return false
  const from = q.get('from') || '', to = q.get('to') || ''
  if (from && o.date < from) return false
  if (to && o.date > to) return false
  return true
}
function matchesSearch(o: DemoOrder, s: string) {
  if (!s) return true
  const p = o.employee_uuid ? personOf(o.employee_uuid) : null
  return [o.code, o.customer_name, o.customer_phone, o.customer_address, o.product, o.waybill, o.campaign, p?.name ?? '', o.ads_code ?? ''].join(' ').toLocaleLowerCase('vi').includes(s.toLocaleLowerCase('vi'))
}

type SalesGroup = { date?: string; employee_uuid?: string | null; key: string; name: string; count: number; priced_count: number; currencies: Record<string, string> }
function salesGroups(list: DemoOrder[]) {
  const build = (keyOf: (o: DemoOrder) => [string, string, Partial<SalesGroup>]) => {
    const map = new Map<string, SalesGroup & { sums: Record<string, number> }>()
    for (const o of list) {
      const [key, name, extra] = keyOf(o)
      const g = map.get(key) ?? { key, name, count: 0, priced_count: 0, currencies: {}, sums: {}, ...extra }
      g.count += 1; g.priced_count += 1
      g.sums[o.currency] = (g.sums[o.currency] ?? 0) + nativeAmount(o) + shipping(o)
      map.set(key, g)
    }
    return [...map.values()].map(({ sums, ...g }) => ({ ...g, currencies: Object.fromEntries(Object.entries(sums).map(([c, v]) => [c, String(Math.round(v * 100) / 100)])) }))
  }
  const who = (o: DemoOrder) => o.employee_uuid ? personOf(o.employee_uuid)?.name ?? 'Nhân sự' : 'Chưa phân công'
  const byCount = (a: SalesGroup, b: SalesGroup) => b.count - a.count
  return {
    total: build(() => ['total', 'Tổng', {}]),
    employee_day: build(o => [`${o.date}/${o.employee_uuid ?? 'none'}`, who(o), { date: o.date, employee_uuid: o.employee_uuid }]).sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '') || byCount(a, b)),
    employee: build(o => [o.employee_uuid ?? 'none', who(o), { employee_uuid: o.employee_uuid }]).sort(byCount),
    team: build(o => [o.team_uuid, teamOf(o.team_uuid)?.name ?? 'Team', {}]).sort(byCount),
    date: build(o => [o.date, o.date.split('-').reverse().join('/'), { date: o.date }]).sort((a, b) => b.key.localeCompare(a.key)),
    product: build(o => [o.product, o.product, {}]).sort(byCount),
  }
}
function legacyGroups(list: DemoOrder[]) {
  const count = (keyOf: (o: DemoOrder) => Record<string, string>) => {
    const map = new Map<string, Record<string, string | number>>()
    for (const o of list) { const k = keyOf(o), id = Object.values(k).join('/'); const g = map.get(id) ?? { ...k, count: 0 }; g.count = Number(g.count) + 1; map.set(id, g) }
    return [...map.values()].sort((a, b) => Number(b.count) - Number(a.count))
  }
  return {
    employee: count(o => ({ employee_name: o.employee_uuid ? personOf(o.employee_uuid)?.name ?? '' : '' })),
    team: count(o => ({ team_name: teamOf(o.team_uuid)?.name ?? '' })),
    date: count(o => ({ date: o.date })),
    product: count(o => ({ lines__product: o.product })),
  }
}

// ------------------------------------------------------------------ "Cần kiểm tra" queue (single orders)
const REASONS = ['suspected_duplicate', 'price_needs_confirmation', 'missing_customer_fields', 'ads_lookup_rate_limit'] as const
const meta = new Map<string, { reason: string; label?: string; detail?: string }>()
ORDERS.filter(o => o.state === 'review').forEach((o, i) => {
  if (!o.employee_uuid) meta.set(o.uuid, { reason: 'unknown_or_ambiguous_ads_code', label: 'Mã Ads chưa gắn nhân sự', detail: 'Link quảng cáo ghi biệt danh chưa có trong hồ sơ ERP. Chọn người được ghi nhận doanh số hoặc nhờ HR thêm Mã Ads vào hồ sơ.' })
  else meta.set(o.uuid, { reason: REASONS[i % REASONS.length] })
})
let displaySeq = 48210
const displayIds = new Map<string, string>()
const displayId = (uuid: string) => { if (!displayIds.has(uuid)) displayIds.set(uuid, String(displaySeq += 7)); return displayIds.get(uuid)! }
const address = (text: string) => { const parts = text.split(', '); return { line: parts[0], area: parts.slice(1).join(', ') } }

function receipt(o: DemoOrder) {
  const m = meta.get(o.uuid) ?? { reason: 'received' }
  const team = teamOf(o.team_uuid)!
  const people = PEOPLE.filter(p => p.team_uuid === o.team_uuid && p.ads_code)
  const suggested = people.find(p => p.rank !== 'leader') ?? null
  return {
    uuid: o.uuid, display_id: displayId(o.uuid), version: o.version, state: 'pending', reason: m.reason,
    reason_label: m.label, reason_detail: m.detail,
    ordered_at: local(o.placed_at), source_created_at: local(o.placed_at), received_at: new Date(new Date(o.placed_at).getTime() + 4000).toISOString(),
    employee_uuid: o.employee_uuid ?? undefined, employee_name: o.employee_uuid ? personOf(o.employee_uuid)?.name : undefined,
    connection_id: `conn-${team.code.toLowerCase()}`, name: m.reason === 'missing_customer_fields' ? '' : o.customer_name, phone: o.customer_phone,
    address: address(o.customer_address), product: o.product, date: o.date,
    normalized: { combo: PACKAGE[o.quantity], amount: m.reason === 'price_needs_confirmation' ? null : String(nativeAmount(o)), shipping: String(shipping(o)), currency: o.currency, source: 'webcake' },
    assignable: !o.employee_uuid, suggested_employee_uuid: !o.employee_uuid ? suggested?.uuid ?? null : null,
    employees: !o.employee_uuid ? people.map(p => ({ uuid: p.uuid, name: `${p.name} · ${p.ads_code}` })) : undefined,
    history: [{ created_at: o.placed_at, reason: `Nhận từ ${sourceLabel(o)} · tự kiểm tra: ${m.label ?? m.reason}` }],
    page_name: pageName(o), ads_code: o.ads_code ?? undefined, click: o.source === 'Ladipage' ? 'fbclid' : 'utm', choice: PACKAGE[o.quantity], link: o.landing,
  }
}

// ------------------------------------------------------------------ groups (duplicate / Ads mismatch), decided as a batch
type GroupRow = { uuid: string; display_id: string; version: number; token: string; name: string; phone: string; created_at: string; product: string; combo: string; amount: string; shipping: string; currency: string; address: { line: string; area: string }; link: string; evidence: Record<string, unknown>; matches: unknown[] }
type Group = { key: string; page_id: string; page_name: string; date: string; flags: string[]; rows: GroupRow[]; employees: { uuid: string; name: string; code: string }[]; team_uuid: string }
function makeGroups(): Group[] {
  const r = rng(4242)
  const out: Group[] = []
  {
    // Same customer sent the same form twice within minutes.
    const c = fakeCustomer(r, 'VND'), date = iso(TODAY), product = PRODUCTS[0]
    const at = new Date(Date.now() - 52 * 60000)
    const mai = PEOPLE.find(p => p.ads_code === 'MAI01')!
    const row = (i: number): GroupRow => ({ uuid: `00000000-0000-4000-c000-00000000010${i}`, display_id: String(48190 + i), version: 1, token: `t${i}`, name: c.name, phone: c.phone, created_at: local(new Date(at.getTime() + i * 180000).toISOString()), product, combo: PACKAGE[2], amount: String(PRICE_VND[product] * 2), shipping: '30000', currency: 'VND', address: address(c.address), link: 'https://vn1.thn-demo.vn/serum-a1?utm_source=facebook&ads=MAI01', evidence: { version: 1, radio_code: 'MAI01', radio: { uuid: mai.uuid, name: mai.name, code: 'MAI01' } }, matches: [] })
    out.push({ key: 'dup-1', page_id: '1029384756', page_name: 'VN1 · Serum Sáng Da A1', date, flags: ['suspected_duplicate'], rows: [row(1), row(2)], employees: [{ uuid: mai.uuid, name: mai.name, code: 'MAI01' }], team_uuid: TEAMS[0].uuid })
  }
  {
    // Facebook Ads says one person, the form radio says another.
    const ads = PEOPLE.find(p => p.ads_code === 'LINH04')!, radio = PEOPLE.find(p => p.ads_code === 'VY05')!
    const product = PRODUCTS[2], date = iso(daysAgo(1))
    const rows = [0, 1, 2].map(i => { const c = fakeCustomer(r, 'VND'); return { uuid: `00000000-0000-4000-c000-00000000020${i}`, display_id: String(47950 + i * 3), version: 1, token: `m${i}`, name: c.name, phone: c.phone, created_at: `${date} ${String(9 + i * 3).padStart(2, '0')}:${10 + i * 7}:00`, product, combo: PACKAGE[1 + (i % 2)], amount: String(PRICE_VND[product] * (1 + (i % 2))), shipping: '30000', currency: 'VND', address: address(c.address), link: 'https://vn2.thn-demo.vn/collagen-c?utm_source=facebook&ads=VY05', evidence: { version: 1, ads: { uuid: ads.uuid, name: ads.name, code: 'LINH04', campaign_id: `12021000000${i}`, ad_id: `12021000900${i}`, campaign_name: 'LINH04_collagen-c_1208', account_id: `act_102000${i}` }, radio: { uuid: radio.uuid, name: radio.name, code: 'VY05' } }, matches: [] } })
    out.push({ key: 'mis-1', page_id: '5647382910', page_name: 'VN2 · Viên Uống Collagen C+', date, flags: ['ads_mismatch'], rows, employees: [{ uuid: ads.uuid, name: ads.name, code: 'LINH04' }, { uuid: radio.uuid, name: radio.name, code: 'VY05' }], team_uuid: TEAMS[1].uuid })
  }
  return out
}
const GROUPS = makeGroups()

// ------------------------------------------------------------------ history: auto-excluded orders + decisions
type Brief = { display_id: string; ordered_at: string; page_name: string; ads_code: string; name: string; phone: string; product: string; amount: string | null; currency: string; state: string; click?: string; choice?: string; link?: string }
type HistoryRow = { uuid: string; display_id: string; created_at: string; reason: string; after: { batch_id?: string; decision?: string; employee_uuid?: string }; order?: Brief | null; kept?: Brief | null; team_uuid: string }
const brief = (o: DemoOrder, state = 'accepted'): Brief => ({ display_id: displayId(o.uuid), ordered_at: local(o.placed_at), page_name: pageName(o), ads_code: o.ads_code ?? '', name: o.customer_name, phone: o.customer_phone, product: o.product, amount: String(nativeAmount(o)), currency: o.currency, state, click: 'utm', choice: PACKAGE[o.quantity], link: o.landing })
const HISTORY: HistoryRow[] = (() => {
  const out: HistoryRow[] = []
  const accepted = ORDERS.filter(o => o.state === 'accepted').slice(0, 72)
  const blocked = BLACKLIST.map(b => b.phone)
  accepted.forEach((kept, i) => {
    if (i % 4 !== 0) return
    const kind = (i / 4) % 3
    const at = new Date(Math.min(Date.now() - (2 + i) * 60000, new Date(kept.placed_at).getTime() + (kind === 0 ? 6 : 40) * 60000)).toISOString()
    const twin: DemoOrder = { ...kept, uuid: `00000000-0000-4000-d000-${String(i).padStart(12, '0')}`, placed_at: at }
    const base = { uuid: twin.uuid, display_id: displayId(twin.uuid), created_at: at, after: { decision: 'auto_exclude' }, team_uuid: kept.team_uuid }
    if (kind === 0) out.push({ ...base, reason: 'Tự loại: trùng đơn (cùng SĐT, cùng sản phẩm trong 24 giờ)', order: brief(twin, 'excluded'), kept: brief(kept) })
    else if (kind === 1) { const phone = blocked[Math.floor(i / 12) % blocked.length]; out.push({ ...base, reason: `Tự loại: SĐT ${phone} trong danh sách đen`, order: { ...brief(twin, 'excluded'), phone } }) }
    else out.push({ ...base, reason: 'Tự loại: POS đã huỷ đơn', order: brief(twin, 'excluded') })
  })
  return out.sort((a, b) => b.created_at.localeCompare(a.created_at))
})()

const groupScope = (g: Group, q: URLSearchParams) => { const team = (q.get('team') || '').split(':')[0]; return (!team || g.team_uuid === team) && (!q.get('from') || g.date >= q.get('from')!) && (!q.get('to') || g.date <= q.get('to')!) }

// ------------------------------------------------------------------ orders list & detail
get('/api/v1/crm/orders/', ({ query }) => {
  const search = query.get('search') || '', source = (query.get('source') || '').toLocaleLowerCase('vi'), status = query.get('status') || ''
  const product = query.get('product') || query.get('report_product') || ''
  const scoped = ORDERS.filter(o => inScope(o, query))
  let list = scoped.filter(o => o.state === 'accepted' || o.state === 'checked')
    .filter(o => matchesSearch(o, search) && (!source || sourceLabel(o).toLocaleLowerCase('vi').includes(source)) && (!status || o.delivery === status) && (!product || o.product === product))
  const ordering = query.get('ordering') || '-date'
  list = [...list].sort((a, b) => ordering === 'date' ? a.placed_at.localeCompare(b.placed_at) : ordering === 'code' ? a.code.localeCompare(b.code) : ordering === '-code' ? b.code.localeCompare(a.code) : b.placed_at.localeCompare(a.placed_at))
  const p = page(list.map(o => record(o)), query)
  const reviewCount = scoped.filter(o => o.state === 'review').length + GROUPS.filter(g => groupScope(g, query)).reduce((n, g) => n + g.rows.length, 0)
  return { ...p, review_count: reviewCount, sales: salesGroups(list), groups: legacyGroups(list), page: Number(query.get('page') || 1), page_size: 50 }
})
const findOrder = (id: string) => { const o = ORDERS.find(x => x.uuid === id); if (!o) throw new HttpError(404, 'Không tìm thấy đơn.'); return o }
get('/api/v1/crm/orders/:uuid/', ({ params }) => record(findOrder(params.uuid), true))
post('/api/v1/crm/orders/:uuid/price/', ({ params, body }) => {
  const o = findOrder(params.uuid)
  const amount = Number(body?.amount)
  if (!Number.isFinite(amount) || amount < 0) throw new HttpError(400, 'Tiền hàng không hợp lệ.')
  const before = { 'Tiền hàng': `${nativeAmount(o)} ${o.currency}` }
  o.unit_price = amount / o.quantity
  o.value_vnd = Math.round(amount * FX[o.currency])
  o.version += 1
  o.history.push({ action: 'price.manual', created_at: new Date().toISOString(), reason: body?.reason || 'Chỉnh giá', before, after: { 'Tiền hàng': `${amount} ${o.currency}` } })
  bump()
  return record(o, true)
})

// ------------------------------------------------------------------ review queue
get('/api/v1/crm/webcake/review/history/', ({ query }) => {
  const team = (query.get('team') || '').split(':')[0], s = (query.get('search') || '').toLocaleLowerCase('vi')
  return { results: HISTORY.filter(h => (!team || h.team_uuid === team) && (!s || `${h.display_id} ${h.reason} ${h.order?.name ?? ''} ${h.order?.phone ?? ''}`.toLocaleLowerCase('vi').includes(s))).slice(0, 200).map(({ team_uuid: _t, ...h }) => h) }
})
get('/api/v1/crm/webcake/review/groups/', ({ query }) => {
  const label = query.get('label') || '', s = (query.get('search') || '').toLocaleLowerCase('vi')
  const list = GROUPS.filter(g => groupScope(g, query) && (!label || g.flags.includes(label)) && (!s || JSON.stringify(g).toLocaleLowerCase('vi').includes(s)))
  const p = page(list.map(({ team_uuid: _t, ...g }) => g), query, 20)
  const day_totals: Record<string, { orders: number; groups: number }> = {}
  for (const g of list) { const d = day_totals[g.date] ?? { orders: 0, groups: 0 }; d.orders += g.rows.length; d.groups += 1; day_totals[g.date] = d }
  return { results: p.results, count: list.length, order_count: list.reduce((n, g) => n + g.rows.length, 0), day_totals }
})
get('/api/v1/crm/webcake/review/', ({ query }) => {
  const state = query.get('state') || 'pending'
  const scoped = ORDERS.filter(o => o.state === 'review' && inScope(o, query))
  const reason_counts: Record<string, number> = {}
  for (const o of scoped) { const r = meta.get(o.uuid)?.reason ?? 'received'; reason_counts[r] = (reason_counts[r] ?? 0) + 1 }
  const p = page((state === 'pending' ? scoped : []).map(receipt), query)
  const grouped = GROUPS.filter(g => groupScope(g, query)).reduce((n, g) => n + g.rows.length, 0)
  return { ...p, pending_count: scoped.length + grouped, reason_counts, can_manage_mapping: true }
})
function decide(o: DemoOrder, action: string, reason: string, employee?: string) {
  const before = { 'Trạng thái': 'Cần kiểm tra', 'Nhân sự': o.employee_uuid ? personOf(o.employee_uuid)?.name ?? '' : 'Chưa xác định' }
  if (action === 'exclude') o.state = 'excluded'
  else {
    if (action === 'assign_employee' && employee) { o.employee_uuid = employee; o.ads_code = o.ads_code ?? personOf(employee)?.ads_code ?? null }
    if (action === 'retry' && !o.employee_uuid) return 'pending'
    o.state = 'accepted'
  }
  o.version += 1
  o.history.push({ action: 'review.' + action, created_at: new Date().toISOString(), reason: reason || 'Đã kiểm tra', before, after: { 'Trạng thái': o.state === 'excluded' ? 'Đã loại' : 'Đã ghi nhận', 'Nhân sự': o.employee_uuid ? personOf(o.employee_uuid)?.name ?? '' : 'Chưa xác định' } })
  HISTORY.unshift({ uuid: o.uuid, display_id: displayId(o.uuid), created_at: new Date().toISOString(), reason: reason || 'Đã kiểm tra', after: { decision: action, employee_uuid: o.employee_uuid ?? undefined }, order: brief(o, o.state), team_uuid: o.team_uuid })
  meta.delete(o.uuid)
  bump()
  return o.state
}
post('/api/v1/crm/webcake/review/batch/', ({ body }) => {
  const g = GROUPS.find(x => x.key === body?.group_key)
  if (!g) throw new HttpError(409, 'Nhóm đã được xử lý. Tải lại để xem dữ liệu mới.')
  const ids = new Set((body.rows ?? []).map((r: { uuid: string }) => r.uuid))
  const chosen = g.rows.filter(r => ids.has(r.uuid))
  const batch = `B${String(Date.now()).slice(-6)}`
  const kept = body.action !== 'exclude'
  for (const r of chosen) {
    if (kept) {
      const emp: string | null = body.employee_uuid || g.employees[0]?.uuid || null
      const p = emp ? personOf(emp) : null
      const amount = Number(r.amount), quantity = r.combo === PACKAGE[2] ? 2 : 1
      ORDERS.unshift({ uuid: r.uuid, code: `${teamOf(g.team_uuid)!.code}${g.date.slice(2).replace(/-/g, '')}-W${r.display_id}`, version: 1, team_uuid: g.team_uuid, employee_uuid: emp, ads_code: p?.ads_code ?? null, placed_at: new Date(r.created_at.replace(' ', 'T') + '+07:00').toISOString(), date: g.date, source: 'Webcake', landing: r.link, campaign: `${p?.ads_code ?? 'ADS'}_${g.page_name.split(' · ')[1] ?? 'campaign'}`, customer_name: r.name, customer_phone: r.phone, customer_address: `${r.address.line}, ${r.address.area}`, product: r.product, quantity, unit_price: amount / quantity, currency: r.currency, value_vnd: amount, delivery: 'Chưa giao', processing: 'Đã xác nhận', payment: 'COD', waybill: '', carrier: '', state: 'accepted', review_reason: null, excluded_reason: null, history: [{ action: 'review.batch', created_at: new Date().toISOString(), reason: body.reason || 'Duyệt nhóm', before: {}, after: { 'Lượt duyệt': batch } }] })
    }
    HISTORY.unshift({ uuid: r.uuid, display_id: r.display_id, created_at: new Date().toISOString(), reason: body.reason || 'Duyệt nhóm', after: { batch_id: batch, decision: kept ? 'keep' : 'exclude', employee_uuid: body.employee_uuid || undefined }, order: { display_id: r.display_id, ordered_at: r.created_at, page_name: g.page_name, ads_code: '', name: r.name, phone: r.phone, product: r.product, amount: r.amount, currency: r.currency, state: kept ? 'accepted' : 'excluded', choice: r.combo, link: r.link }, team_uuid: g.team_uuid })
  }
  g.rows = g.rows.filter(r => !ids.has(r.uuid))
  if (!g.rows.length) GROUPS.splice(GROUPS.indexOf(g), 1)
  bump()
  return { count: chosen.length, state: kept ? 'accepted' : 'excluded' }
})
post('/api/v1/crm/webcake/review/:uuid/', ({ params, body }) => {
  const o = findOrder(params.uuid)
  if (o.state !== 'review') throw new HttpError(409, 'Đơn đã được xử lý. Tải lại để xem dữ liệu mới.')
  if (body?.action === 'confirm_price') {
    const amount = Number(body.amount)
    if (Number.isFinite(amount) && amount > 0) { o.unit_price = amount / o.quantity; o.value_vnd = Math.round(amount * FX[o.currency]) }
  }
  return { state: decide(o, body?.action ?? 'retry', body?.reason ?? '', body?.employee_uuid) }
})

// Company order files (Excel) waiting for a duplicate check: none pending in the demo.
get('/api/v1/crm/company-orders/review/', ({ query }) => page([], query))

// ------------------------------------------------------------------ phone blacklist (numbers only, all in the 0900000xxx range)
type BL = { phone: string; blocked: boolean }
const LIST: BL[] = [
  ...BLACKLIST.map(b => ({ phone: b.phone, blocked: true })),
  ...['0900000027', '0900000064', '0900000131', '0900000209', '0900000377', '0900000541', '0900000618', '0900000856'].map(phone => ({ phone, blocked: true })),
  { phone: '0900000990', blocked: false },
]
let blVersion = 3
const validPhone = (s: string) => { const d = s.replace(/[^\d]/g, ''); return /^0\d{9}$/.test(d) ? d : null }
get('/api/v1/crm/webcake/blacklist/', ({ query }) => {
  const s = (query.get('search') || '').replace(/\D/g, ''), state = query.get('state') || 'blocked'
  const p = page(LIST.filter(x => x.blocked === (state === 'blocked') && (!s || x.phone.includes(s))), query)
  const teams = TEAMS.slice(0, 3).map((t, i) => ({ team_uuid: t.uuid, team_name: t.name, count: [42, 17, 9][i], source: i < 2 ? 'sheet' as const : 'file' as const, sheet_title: i < 2 ? `Danh sách đen ${t.code}` : '', read_at: i < 2 ? minutesAgo(3 + i * 4) : null, error: false, updated_at: minutesAgo(60 * 26) }))
  return { version: blVersion, count: p.count, results: p.results, teams }
})
post('/api/v1/crm/webcake/blacklist/', ({ body }) => {
  const lines: string[] = (body?.numbers ?? []).map((x: string) => String(x).trim()).filter(Boolean)
  const invalid_rows: number[] = [], seen = new Set<string>()
  let duplicates = 0, existing = 0
  lines.forEach((l, i) => { const p = validPhone(l); if (!p) { invalid_rows.push(i + 1); return } if (seen.has(p)) { duplicates++; return } seen.add(p); if (LIST.some(x => x.phone === p && x.blocked)) existing++ })
  if (body?.action === 'preview') return { version: blVersion, valid: seen.size - existing, duplicates, existing, invalid_rows }
  if (invalid_rows.length) throw new HttpError(400, `Dòng lỗi: ${invalid_rows.join(', ')}`)
  for (const p of seen) { const row = LIST.find(x => x.phone === p); if (row) row.blocked = !!body.blocked; else LIST.unshift({ phone: p, blocked: !!body.blocked }) }
  blVersion += 1; bump()
  return { version: blVersion }
})
del('/api/v1/crm/webcake/blacklist/', () => undefined)

// ------------------------------------------------------------------ import history ("Lịch sử nhập")
get('/api/v1/crm/imports/', ({ query }) => {
  const rows = [
    { uuid: '00000000-0000-4000-e000-000000000001', kind: 'company_orders', filename: 'don-hang-cong-ty-tuan-48.xlsx', created_at: minutesAgo(60 * 24 * 9), committed_at: minutesAgo(60 * 24 * 9 - 5), error_count: 0, source_available: true },
    { uuid: '00000000-0000-4000-e000-000000000002', kind: 'orders', filename: 'bo-sung-van-don-GHN-0112.xlsx', created_at: minutesAgo(60 * 24 * 7), committed_at: minutesAgo(60 * 24 * 7 - 3), error_count: 0, source_available: true },
    { uuid: '00000000-0000-4000-e000-000000000003', kind: 'settlements', filename: 'doi-soat-COD-GHTK-T11.xlsx', created_at: minutesAgo(60 * 24 * 5), committed_at: minutesAgo(60 * 24 * 5 - 8), error_count: 0, source_available: true },
    { uuid: '00000000-0000-4000-e000-000000000004', kind: 'orders', filename: 'don-hang-POS-0512.xlsx', created_at: minutesAgo(60 * 24 * 4), committed_at: null, error_count: 3, source_available: false },
    { uuid: '00000000-0000-4000-e000-000000000005', kind: 'costs', filename: 'chi-phi-tiktok-thang-11.xlsx', created_at: minutesAgo(60 * 24 * 2), committed_at: minutesAgo(60 * 24 * 2 - 2), error_count: 0, source_available: true },
  ]
  const kind = query.get('kind')
  return { results: kind ? rows.filter(r => r.kind === kind) : rows }
})
