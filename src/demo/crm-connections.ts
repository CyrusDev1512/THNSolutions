// "Cấu hình kết nối" (/crm/webcake): order sources (Webcake, LadiPage, POS, Sheet) and ad-cost sources
// (Facebook token, Google MCC), API quota, connection search. No real token or key ever appears: secrets are
// masked fingerprints only; the "encryption" challenge uses a key pair made in this browser and thrown away.
import { get, post, put, patch, del, HttpError } from './server'
import { TEAMS, PEOPLE, TODAY, iso, personOf, teamOf, rng } from './org'
import { ACCOUNTS, ORDERS, PRODUCTS, hash, minutesAgo, teamAccounts, teamPeople, jobTitle, type AdAccount } from './crm-data'

const M = '/api/v1/crm/webcake/manage/'
const today = iso(TODAY)
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const teamQ = (q: URLSearchParams, body?: any): string => q.get('team') || q.get('team_uuid') || body?.team || body?.team_uuid || TEAMS[0].uuid
const fp = (seed: string) => hash(seed).toString(16).padStart(8, '0').slice(0, 8)
const slugOf = (url: string) => url.split('?')[0].split('/').pop() ?? ''
const ok = (x: unknown) => new Response(JSON.stringify(x), { status: 200, headers: { 'Content-Type': 'application/json' } })
const SLUGS: Record<string, string> = { 'Serum Sáng Da A1': 'serum-a1', 'Kem Chống Nắng S50': 'chong-nang-s50', 'Viên Uống Collagen C+': 'collagen-c', 'Dầu Gội Thảo Mộc H': 'dau-goi-h', 'Máy Massage Cổ M3': 'massage-m3', 'Trà Thảo Mộc T7': 'tra-t7' }

// ------------------------------------------------------------------ browser-only key pair for the token "challenge"
let publicKey: Promise<string> | null = null
function demoPublicKey() {
  publicKey ??= crypto.subtle.generateKey({ name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['encrypt', 'decrypt'])
    .then(k => crypto.subtle.exportKey('spki', k.publicKey))
    .then(b => btoa(String.fromCharCode(...new Uint8Array(b))))
  return publicKey
}
const challenge = async (team: string) => ({ nonce: crypto.randomUUID(), revision: '1', public_key: await demoPublicKey(), actor: 'demo', source: team })

// ------------------------------------------------------------------ Webcake / LadiPage pages
type Page = { page_id: string; team_uuid: string; name: string; location: string; platform: 'webcake' | 'ladipage' }
const PAGES: Page[] = TEAMS.flatMap((t, ti) => PRODUCTS.flatMap((product, pi) => {
  const base = `https://${t.code.toLowerCase()}.thn-demo.vn/${SLUGS[product]}`
  const list: Page[] = [{ page_id: `wc-${t.code}-${pi}`, team_uuid: t.uuid, name: `${product} · ${t.code}`, location: base, platform: 'webcake' }]
  if ((pi + ti) % 2 === 0) list.push({ page_id: `lp-${t.code}-${pi}`, team_uuid: t.uuid, name: `${product} · LadiPage`, location: base, platform: 'ladipage' })
  return list
}))
const pageOrders = (p: Page, onlyToday = true) => ORDERS.filter(o => o.team_uuid === p.team_uuid && slugOf(o.landing) === slugOf(p.location)
  && (p.platform === 'webcake' ? o.source !== 'Ladipage' : o.source === 'Ladipage') && (!onlyToday || o.date === today) && o.state !== 'excluded')
const lastOrder = (p: Page) => pageOrders(p, false)[0]?.placed_at ?? null

type Config = { id: string; name: string; scope: 'personal' | 'team'; team_uuid: string; date_from: string; version: number; can_manage: boolean }
const CONFIGS: Config[] = [
  ...TEAMS.map(t => ({ id: `cfg-${t.code}`, name: `API Team ${t.code}`, scope: 'team' as const, team_uuid: t.uuid, date_from: '2026-09-01', version: 1, can_manage: true })),
  { id: 'cfg-VN1-old', name: 'API cá nhân · MAI01 (cũ)', scope: 'personal', team_uuid: TEAMS[0].uuid, date_from: '2026-06-01', version: 1, can_manage: true },
]
const allConfigs = () => CONFIGS.map(c => ({ ...c, last_seen_pages: c.scope === 'team' ? PAGES.filter(p => p.platform === 'webcake' && p.team_uuid === c.team_uuid).length : 0 }))

function webcakePage(p: Page) {
  const orders = pageOrders(p)
  const month = pageOrders(p, false).filter(o => o.date.startsWith(today.slice(0, 7)))
  const people = new Map<string, { uuid: string; name: string; orders: number; last_order_at: string | null }>()
  for (const o of month) {
    if (!o.employee_uuid) continue
    const row = people.get(o.employee_uuid) ?? { uuid: o.employee_uuid, name: personOf(o.employee_uuid)?.name ?? 'Nhân sự', orders: 0, last_order_at: o.placed_at }
    row.orders++; people.set(o.employee_uuid, row)
  }
  const last = lastOrder(p)
  const cfg = CONFIGS.find(c => c.team_uuid === p.team_uuid && c.scope === 'team')!
  const pending = orders.filter(o => o.state === 'review').length
  const state = pending ? 'attention' : last ? 'active' : 'no_orders'
  const owner = [...people.values()][0]
  return {
    page_id: p.page_id, team_uuid: p.team_uuid, employee_uuid: owner?.uuid ?? null, employee_name: owner?.name ?? '', name: p.name, location: p.location,
    state, pending, last_received_at: last ? minutesAgo(3 + (hash(p.page_id) % 20)) : null, last_order_at: last,
    last_api: { id: cfg.id, name: cfg.name, deleted: false, last_received_at: minutesAgo(4) }, observed_apis: [],
    order_people: [...people.values()], today_orders: orders.length, today_sales: orders.length ? String(orders.reduce((s, o) => s + o.value_vnd, 0)) : null,
  }
}

function inventoryTeam(t: typeof TEAMS[number]) {
  const wc = PAGES.filter(p => p.team_uuid === t.uuid && p.platform === 'webcake')
  const lp = PAGES.filter(p => p.team_uuid === t.uuid && p.platform === 'ladipage')
  const last = ORDERS.find(o => o.team_uuid === t.uuid)?.placed_at ?? null
  return { uuid: t.uuid, name: t.name, code: t.code, pages: wc.length, ladipage_pages: lp.length, unassigned: t.code === 'VN2' ? 1 : 0, attention: wc.filter(p => webcakePage(p).state === 'attention').length, last_order_at: last, can_configure: true, page_search: wc.map(p => `${p.name} ${p.location}`).join(' ') }
}

get(M, () => ({
  teams: TEAMS.map(inventoryTeam),
  people: PEOPLE.filter(p => p.ads_code && p.team_uuid).map(p => ({ uuid: p.uuid, name: p.name, source_code: p.ads_code!, team_uuid: p.team_uuid! })),
  configurations: allConfigs(),
  api_filters: allConfigs().map(c => ({ id: c.id, name: c.name })),
  unverified_pages: 0,
}))
get(M + 'pages/', ({ query }) => {
  const team = teamQ(query), search = fold(query.get('search') ?? ''), attention = query.get('attention') === 'true', cfg = query.get('configuration') ?? ''
  let rows = PAGES.filter(p => p.team_uuid === team && p.platform === 'webcake').map(webcakePage)
  if (search) rows = rows.filter(p => fold(`${p.name} ${p.location}`).includes(search))
  if (attention) rows = rows.filter(p => p.state === 'attention')
  if (cfg === 'unverified') rows = []
  else if (cfg) rows = rows.filter(p => p.last_api?.id === cfg)
  return { count: rows.length, results: rows }
})
const detailOf = (id: string) => {
  const c = allConfigs().find(x => x.id === id) ?? allConfigs()[0]
  return {
    ...c, endpoint: `https://crm.thn-demo.vn/api/v1/hooks/webcake/${c.id.toLowerCase()}/`, header: { 'X-THN-Key': `••••••••${fp(c.id).slice(-4)}` }, content_type: 'application/json',
    fields: [['{{name}}', 'customer_name'], ['{{phone}}', 'customer_phone'], ['{{address}}', 'customer_address'], ['{{product}}', 'product'], ['{{quantity}}', 'quantity'], ['{{total}}', 'value'], ['{{ads}}', 'ads_code'], ['{{url}}', 'landing_url']].map(([source, target]) => ({ source, target })),
    json_template: JSON.stringify({ customer_name: '{{name}}', customer_phone: '{{phone}}', customer_address: '{{address}}', product: '{{product}}', quantity: '{{quantity}}', value: '{{total}}', ads_code: '{{ads}}', landing_url: '{{url}}' }, null, 2),
  }
}
post(M + 'configuration/', ({ body }) => ok(detailOf(body?.configuration_id)))
patch(M + 'configuration/', ({ body }) => { const c = CONFIGS.find(x => x.id === body?.configuration_id); if (c && body?.name) { c.name = body.name; c.version++ } return { ok: true } })
del(M + 'configuration/', ({ body }) => { const i = CONFIGS.findIndex(x => x.id === body?.configuration_id && x.scope === 'personal'); if (i >= 0) CONFIGS.splice(i, 1); return undefined })
post(M + 'team-configuration/', ({ body }) => { const c = CONFIGS.find(x => x.team_uuid === body?.team_uuid && x.scope === 'team') ?? CONFIGS[0]; return ok({ id: c.id, team_uuid: c.team_uuid }) })
get(M + 'check/', ({ query }) => {
  const loc = (query.get('location') ?? '').trim(), team = teamQ(query)
  const p = PAGES.find(x => x.team_uuid === team && x.platform === 'webcake' && loc && slugOf(loc.replace(/\/$/, '')) === slugOf(x.location))
  if (!p) return { state: 'unverified', message: 'Chưa nhận dữ liệu từ page này. Kiểm tra page đã chọn API của Team trên Webcake rồi gửi thử một đơn.' }
  const page = webcakePage(p)
  return { state: page.state, message: page.state === 'active' ? 'Page đang gửi đơn về đúng Team.' : page.state === 'attention' ? 'Page gửi đơn về nhưng có đơn cần kiểm tra.' : 'Page đã kết nối, chưa có đơn hôm nay.', page }
})

// History pull ("Lấy đơn lịch sử")
const HISTORY: Record<string, unknown> = {}
get(M + 'history/', ({ query }) => ({ configured: true, run: HISTORY[teamQ(query)] ?? null }))
post(M + 'history/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), imported = body?.action === 'import'
  const start = `${today.slice(0, 7)}-01`
  const counts = [{ code: 'existing', label: 'Đã có trong CRM', count: 412 + (hash(team) % 90) }, { code: 'imported', label: 'Đã nhập bổ sung', count: imported ? 7 : 0 }, { code: 'ready', label: 'Còn thiếu · nhập được', count: imported ? 0 : 7 }, { code: 'test', label: 'Đơn thử', count: 3 }, { code: 'missing_ads', label: 'Thiếu mã Ads', count: 2 }]
  const run = { uuid: `hist-${team.slice(-4)}`, state: body?.action === 'pause' ? 'paused' : 'done', error_code: '', date_from: start, until: new Date().toISOString(), expected: 424, scanned: 424, processed: imported ? 7 : 0, counts, can_import: !imported,
    results: [{ reason: 'missing_ads', page_name: 'Serum Sáng Da A1', display_id: '10482', date: today, employee: '' }, { reason: 'missing_ads', page_name: 'Trà Thảo Mộc T7', display_id: '10477', date: today, employee: '' }, { reason: 'test', page_name: 'Kem Chống Nắng S50', display_id: '10411', date: start, employee: 'Võ Thị Mai' }], result_count: 3 }
  HISTORY[team] = run
  return ok(run)
})

// Delivery log ("Nhật ký nhận đơn") + workspace name
const WORKSPACES: Record<string, { organization_id: string; name: string }> = Object.fromEntries(TEAMS.map(t => [t.uuid, { organization_id: `org-${t.code.toLowerCase()}`, name: `THN ${t.code}` }]))
get(M + 'rejections/', ({ query }) => {
  const team = teamQ(query), received = ORDERS.filter(o => o.team_uuid === team && o.date === today && o.source === 'Webcake').length
  return { date: query.get('date') || today, received, held: 1, rejected: 0, missing: 0, recovered: 1, limit: 200, results: [], webcake_total: received + 1, webcake_received: received + 1, gap_missing: 0, gaps: [], workspace: WORKSPACES[team], can_name_workspace: true, pull: { configured: true, active: false, run: null } }
})
get(M + 'workspaces/', ({ query }) => ({ results: [WORKSPACES[teamQ(query)]] }))
const nameWorkspace = ({ body }: { body: any }) => { const t = teamQ(new URLSearchParams(), body); if (body?.name) WORKSPACES[t] = { ...WORKSPACES[t], name: body.name }; return ok(WORKSPACES[t]) }
put(M + 'workspaces/', nameWorkspace)
post(M + 'workspaces/', nameWorkspace)
get(M + 'rejections/pull/', () => ({ configured: true, active: false, run: null }))
post(M + 'rejections/pull/', () => ok({ configured: true, active: false, run: null }))

// ------------------------------------------------------------------ LadiPage + POS
type PosKey = { id: string; key_hint: string; listing: boolean; error: string; configured: boolean; counts_from: string | null; shops: number }
type PosShop = { shop_id: string; name: string; currency: string; enabled: boolean; key_id: string; key_hint: string; state: 'ok' | 'error' | 'off' | 'waiting'; last_error: string }
const POS: Record<string, { keys: PosKey[]; shops: PosShop[] }> = {}
for (const [i, t] of TEAMS.entries()) {
  const hint = fp(`pos${t.code}`).slice(-4)
  POS[t.uuid] = i === 1 ? { keys: [], shops: [] } : {
    keys: [{ id: `pos-${t.code}-1`, key_hint: hint, listing: false, error: '', configured: true, counts_from: `${today.slice(0, 7)}-01`, shops: 2 }],
    shops: [
      { shop_id: `${1200300 + i * 11}`, name: `THN ${t.code} Shop chính`, currency: t.currency, enabled: true, key_id: `pos-${t.code}-1`, key_hint: hint, state: 'ok', last_error: '' },
      { shop_id: `${1200301 + i * 11}`, name: `THN ${t.code} Shop phụ`, currency: t.currency, enabled: true, key_id: `pos-${t.code}-1`, key_hint: hint, state: 'ok', last_error: '' },
    ],
  }
}
const posStatus = (team: string) => {
  const s = POS[team] ?? { keys: [], shops: [] }
  return { keys: s.keys, configured: s.keys.length > 0, key_hint: s.keys[0]?.key_hint ?? '', only_ladipage: teamOf(team)?.currency !== 'MYR', field_map: { ads: 'marketer', product: 'items[0].name' }, note_fields: ['note'], confirmed_at: minutesAgo(60 * 24 * 5), shops: s.shops, taken_shops: [] as string[], available_shops: [] as { shop_id: string; name: string }[], listing: false, key_error: '' }
}
get(M + 'pos/', ({ query }) => posStatus(teamQ(query)))
put(M + 'pos/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), s = POS[team] ??= { keys: [], shops: [] }
  const hint = String(body?.key ?? '').slice(-4) || 'xxxx'
  if (body?.key_id) { const k = s.keys.find(x => x.id === body.key_id); if (k) k.key_hint = hint }
  else {
    const id = `pos-${team.slice(-4)}-${s.keys.length + 1}`
    s.keys.push({ id, key_hint: hint, listing: false, error: '', configured: true, counts_from: `${today.slice(0, 7)}-01`, shops: 1 })
    s.shops.push({ shop_id: String(1300000 + s.shops.length), name: `Shop POS mới ${s.keys.length}`, currency: teamOf(team)?.currency ?? 'VND', enabled: true, key_id: id, key_hint: hint, state: 'waiting', last_error: '' })
  }
  return posStatus(team)
})
patch(M + 'pos/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body)
  for (const x of body?.shops ?? []) { const shop = POS[team]?.shops.find(s => s.shop_id === x.shop_id); if (shop) shop.enabled = !!x.enabled }
  return posStatus(team)
})
del(M + 'pos/', ({ query }) => {
  const team = teamQ(query), s = POS[team], key = query.get('key_id')
  if (s) { s.keys = s.keys.filter(k => k.id !== key); s.shops = s.shops.filter(x => x.key_id !== key) }
  return ok(posStatus(team))
})

get(M + 'ladipage/', ({ query }) => {
  const team = teamQ(query), t = teamOf(team)!
  const shops = POS[team]?.shops ?? []
  const pages = PAGES.filter(p => p.team_uuid === team && p.platform === 'ladipage').map((p, i) => {
    const orders = pageOrders(p), last = lastOrder(p)
    const people = new Map<string, { employee_uuid: string; code: string; name: string; orders: number; sales: number }>()
    for (const o of orders) {
      if (!o.employee_uuid) continue
      const who = personOf(o.employee_uuid)!
      const row = people.get(who.uuid) ?? { employee_uuid: who.uuid, code: who.ads_code ?? who.code, name: who.name, orders: 0, sales: 0 }
      row.orders++; row.sales += o.value_vnd; people.set(who.uuid, row)
    }
    const shop = i % 2 === 1 && shops.length ? shops[i % shops.length] : null
    const latest = pageOrders(p, false)[0]
    const u = new URL(p.location)
    return {
      page_id: p.page_id, host: u.host, path: u.pathname, last_order_at: last,
      state: !last ? 'quiet' : orders.some(o => o.state === 'review') ? 'attention' : 'active',
      orders: orders.length, sales: orders.length ? String(orders.reduce((s, o) => s + o.value_vnd, 0)) : null, pending: orders.filter(o => o.state === 'review').length,
      ...(shop ? { shop: shop.name, shop_key: shop.key_hint } : {}),
      people: [...people.values()].map(x => ({ ...x, sales: String(x.sales) })),
      ...(shop && latest ? { pos: { ads: latest.ads_code ?? '', amount: String(latest.unit_price * latest.quantity), currency: t.currency, product: latest.product, time: latest.placed_at, old: false, known: !!latest.employee_uuid, ad_ref: false } } : {}),
    }
  })
  const all = pages.reduce((s, p) => s + p.orders, 0)
  return { date: today, pages, orders: all, sales: all ? String(pages.reduce((s, p) => s + Number(p.sales ?? 0), 0)) : null, last_order_at: pages.map(p => p.last_order_at).filter(Boolean).sort().pop() ?? null, pos: { shops: shops.filter(s => s.enabled).length, errors: shops.filter(s => s.state === 'error').length } }
})

// ------------------------------------------------------------------ Sheet sources (ADR-0119/0125/0126)
type SheetKind = 'orders' | 'costs' | 'blacklist'
type Sheet = { uuid: string; kind: SheetKind; kind_label: string; title: string; gid: string; link: string; enabled: boolean; last_ok_at: string | null; rows_seen: number; added_today: number; team: string }
const KIND_LABEL: Record<SheetKind, string> = { orders: 'Sheet đơn hàng', costs: 'Sheet chi phí', blacklist: 'Danh sách đen' }
const month0 = Number(today.slice(5, 7))
const SHEETS: Sheet[] = TEAMS.flatMap((t, i) => [
  { uuid: `sh-${t.code}-o`, kind: 'orders' as SheetKind, title: `Đơn hàng ${t.code} · T${month0}`, rows_seen: 380 + i * 41, added_today: i === 0 ? 2 : i % 2 },
  { uuid: `sh-${t.code}-c`, kind: 'costs' as SheetKind, title: `Chi phí QC ${t.code} · T${month0}`, rows_seen: 96 + i * 13, added_today: 0 },
  ...(i < 2 ? [{ uuid: `sh-${t.code}-b`, kind: 'blacklist' as SheetKind, title: `Danh sách đen ${t.code} · sdt`, rows_seen: 24 + i * 7, added_today: 0 }] : []),
].map(s => ({ ...s, kind_label: KIND_LABEL[s.kind], gid: String(hash(s.uuid) % 900000000), link: `https://docs.google.com/spreadsheets/d/demo-${s.uuid}/edit#gid=0`, enabled: true, last_ok_at: minutesAgo(2 + (hash(s.uuid) % 8)), team: t.uuid })))
const SERVICE = 'crm-sheet-reader@thn-demo-project.iam.gserviceaccount.com'
const sheetData = (team: string) => ({ service_account: SERVICE, sources: SHEETS.filter(s => s.team === team).map(({ team: _t, ...s }) => s) })
get(M + 'sheets/', ({ query }) => sheetData(teamQ(query)))
post(M + 'sheets/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), kind = (body?.kind ?? 'orders') as SheetKind
  if (!/^https:\/\/docs\.google\.com\/spreadsheets\//.test(String(body?.link ?? ''))) throw new HttpError(400, 'Link phải là Google Sheet (docs.google.com/spreadsheets/…).')
  SHEETS.push({ uuid: `sh-${Date.now()}`, kind, kind_label: KIND_LABEL[kind], title: `${KIND_LABEL[kind]} mới`, gid: '0', link: body.link, enabled: true, last_ok_at: null, rows_seen: 0, added_today: 0, team })
  return ok(sheetData(team))
})
del(M + 'sheets/:id/', ({ params }) => {
  const i = SHEETS.findIndex(s => s.uuid === params.id), team = SHEETS[i]?.team ?? TEAMS[0].uuid
  if (i >= 0) SHEETS.splice(i, 1)
  return ok(sheetData(team))
})
get(M + 'sheets/health/', ({ query }) => {
  const team = teamQ(query), month = query.get('month') || today.slice(0, 7), t = teamOf(team)!
  const has = (k: SheetKind) => SHEETS.some(s => s.team === team && s.kind === k)
  const mOrders = ORDERS.filter(o => o.team_uuid === team && o.date.startsWith(month) && o.state !== 'excluded')
  const crm = mOrders.reduce((s, o) => s + o.value_vnd, 0)
  const sheetOnly = mOrders.slice(0, 3).map((o, i) => ({ at: o.placed_at, phone: `0900000${String(800 + i * 17 + (hash(team) % 50)).padStart(3, '0')}`, code: i === 2 ? 'H1' : o.ads_code ?? '', product: o.product, option: '', amount: String(o.unit_price), currency: t.currency, why: i === 0 ? 'recent' : i === 1 ? 'pending' : 'no_owner', why_text: i === 0 ? 'Mới vào Sheet · chờ lượt đọc 30 phút' : i === 1 ? 'Đang chờ sale đặt giá' : 'Mã H1 chưa có nhân sự', note: '' }))
  const diff = -mOrders.slice(0, 3).reduce((s, o) => s + o.unit_price * (o.value_vnd / (o.unit_price * o.quantity)), 0)
  const unknown = ORDERS.filter(o => o.team_uuid === team && !o.employee_uuid && o.ads_code)
  const tasks = unknown.length ? [{ kind: 'unknown_codes', level: 'warn' as const, title: `${unknown.length} đơn có mã Ads chưa gắn nhân sự`, detail: 'Điền mã Ads ở hồ sơ nhân sự ERP; số cũ tự về người.', codes: [...new Set(unknown.map(o => o.ads_code!))].map(code => ({ code, orders: unknown.filter(o => o.ads_code === code).length })), action: { label: 'Mở hồ sơ nhân sự', target: 'erp_people' as const } }] : []
  const missing = has('costs') && team === TEAMS[2].uuid ? [{ id: `10${String(hash(team)).slice(0, 13)}`, name: `${t.code}-DU-PHONG`, platform: 'Facebook', why: 'not_added', why_text: 'Chưa thêm vào CRM' }] : has('costs') ? [] : null
  return {
    month,
    orders: { sheet: has('orders') ? { read_at: minutesAgo(4), error: '', error_text: '' } : null, tasks,
      compare: has('orders') ? { crm_total: String(Math.round(crm)), sheet_total: String(Math.round(crm - diff)), difference: String(Math.round(diff)), crm_orders: mOrders.length, sheet_orders: mOrders.length + sheetOnly.length, reasons: [{ kind: 'pending', orders: sheetOnly.length, amount: String(Math.round(diff)), label: 'Đơn Sheet có, CRM chưa cộng', detail: 'Mới vào Sheet hoặc chờ đặt giá; tự cộng ở lượt đọc sau.' }], sheet_only: sheetOnly, sheet_only_count: sheetOnly.length, crm_only: [], crm_only_count: 0 } : null },
    costs: { sheet: has('costs') ? { read_at: minutesAgo(6), error: '', error_text: '' } : null, tasks: [], missing_accounts: missing, compare_note: 'Chi phí trong Sheet chỉ để đối chiếu với CPQC đọc từ Facebook/Google, không cộng thêm.' },
  }
})

// ------------------------------------------------------------------ CPQC · Facebook source
const codeOf = (team: string) => teamOf(team)?.code ?? 'Team'
const fbAccounts = (team: string) => teamAccounts(team).filter(a => a.platform === 'facebook')
const BUSINESS = (team: string) => ({ id: `10${String(hash('bm' + team)).padStart(10, '0').slice(0, 12)}`, name: `BM THN ${codeOf(team)}` })
const EXTRA_TOKENS: Record<string, { id: string; label: string; fingerprint: string }[]> = { [TEAMS[2].uuid]: [{ id: 'tok-TH-2', label: 'Token 2', fingerprint: fp('tokTH2') }] }
const TOKEN1: Record<string, string> = Object.fromEntries(TEAMS.map(t => [t.uuid, fp(`tok${t.code}`)]))
function accountRow(a: AdAccount, team: string, i: number) {
  const readable = a.status !== 'paused'
  return { account_id: a.account_id.replace(/^act_/, ''), name: a.name, currency: a.currency, access: readable ? 'readable' as const : 'inactive' as const, account_status: readable ? null : 'unsettled', business: BUSINESS(team), last_fetched_at: minutesAgo(3 + (i % 5)), error_code: '', error: '', cpqc: readable ? 'counting' as const : 'blocked' as const, shared_with: [] as string[], token: EXTRA_TOKENS[team]?.length && i % 2 ? EXTRA_TOKENS[team][0].label : 'Token 1' }
}
function cpqcSource(team: string) {
  const accounts = fbAccounts(team).map((a, i) => accountRow(a, team, i))
  const extras = EXTRA_TOKENS[team] ?? []
  const identity = { id: `6150${String(hash('su' + team)).slice(0, 8)}`, name: `crm-reader-${codeOf(team).toLowerCase()}`, kind: 'system_user' as const }
  const tokens = [{ id: null, label: 'Token 1', fingerprint: TOKEN1[team], accounts: accounts.filter(a => a.token === 'Token 1').length, checked_at: minutesAgo(25), status: 'ok' as const, identity, businesses: [BUSINESS(team)] },
    ...extras.map(t => ({ id: t.id, label: t.label, fingerprint: t.fingerprint, accounts: accounts.filter(a => a.token === t.label).length, checked_at: minutesAgo(25), status: 'ok' as const, identity: { ...identity, id: identity.id + '2', name: identity.name + '-bm2' }, businesses: [{ id: BUSINESS(team).id + '7', name: `BM THN ${codeOf(team)} 2` }] }))]
  const next = new Date(); next.setMinutes(next.getMinutes() < 30 ? 30 : 60, 0, 0)
  return {
    team, can_refresh: true, tokens,
    source: { fingerprint: TOKEN1[team], checked_at: minutesAgo(25), configured: true, kind: 'own' as const, shared_teams: 1, identity, app: { id: '8812003400112', name: 'THN CRM Reader' }, permissions: ['ads_read', 'public_profile'], businesses: [BUSINESS(team)] },
    accounts,
    health: { status: 'ok' as const, schedule_enabled: true, last_success_at: minutesAgo(6), last_fetched_at: minutesAgo(4), next_run_at: next.toISOString(), error_code: '', error: '', missing_permission: 0, accounts: accounts.length },
    policy_pending: [] as string[],
  }
}
get('/api/v1/crm/campaigns/source/', ({ query }) => {
  const team = query.get('team')
  if (team) return cpqcSource(team)
  return { teams: TEAMS.map(t => ({ team: t.uuid, configured: true, identity: { id: `6150${String(hash('su' + t.uuid)).slice(0, 8)}`, name: `crm-reader-${t.code.toLowerCase()}` }, accounts: fbAccounts(t.uuid).length, missing_permission: 0 })) }
})
post('/api/v1/crm/campaigns/source/', ({ body }) => ok(cpqcSource(teamQ(new URLSearchParams(), body))))
post('/api/v1/crm/campaigns/source/accounts/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), t = teamOf(team)!
  const ids = String(body?.ids ?? '').split(/[\s,;]+/).map(s => s.trim()).filter(Boolean).slice(0, 20)
  let added = 0
  const results = ids.map(input => {
    const id = input.replace(/^act_/, '')
    if (!/^\d{6,20}$/.test(id)) return { input, account_id: '', state: 'invalid' as const, name: '', currency: '', timezone: '', message: 'ID tài khoản chỉ gồm chữ số.', shared_with: [] }
    const exists = ACCOUNTS.find(a => a.account_id.replace(/^act_/, '') === id)
    if (exists) return { input, account_id: id, state: 'exists' as const, name: exists.name, currency: exists.currency, timezone: 'Asia/Ho_Chi_Minh', message: '', shared_with: [] }
    added++
    const n = fbAccounts(team).length + 1
    const acc: AdAccount = { uuid: `00000000-0000-4000-9100-${String((Date.now() + added) % 1e12).padStart(12, '0')}`, account_id: `act_${id}`, name: `${t.code}-MOI-FB${n}`, platform: 'facebook', team_uuid: team, employee_uuid: null, currency: t.currency === 'VND' ? 'VND' : 'USD', status: 'active' }
    ACCOUNTS.push(acc)
    return { input, account_id: id, state: 'added' as const, name: acc.name, currency: acc.currency, timezone: 'Asia/Ho_Chi_Minh', message: '', shared_with: [] }
  })
  return ok({ results, added, backfill: added ? `Đang đọc bù chi phí từ đầu tháng cho ${added} tài khoản; số mới hiện ở Báo cáo sau vài phút.` : '' })
})
get('/api/v1/crm/facebook/configuration/', ({ query }) => {
  const team = teamQ(query)
  return { can_configure: true, can_create: false, source: 'own', shared_teams: 1, previous: { fingerprint: fp('prev' + team), saved_at: minutesAgo(60 * 24 * 9), kind: 'own' }, can_restore: true,
    tokens: (EXTRA_TOKENS[team] ?? []).map(t => ({ ...t, previous: null, can_restore: false, can_configure: true, can_remove: true })), can_add: true, max_tokens: 5 }
})
post('/api/v1/crm/facebook/configuration/', async ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), action = body?.action
  if (action === 'challenge') return ok({ ...(await challenge(team)), source: body?.mode === 'add' ? 'add' : body?.token ?? 'first' })
  if (action === 'rotate') {
    if (body?.source === 'add') { const list = EXTRA_TOKENS[team] ??= []; const n = list.length + 2; list.push({ id: `tok-${team.slice(-4)}-${n}`, label: `Token ${n}`, fingerprint: fp(`${team}${Date.now()}`) }) }
    else if (body?.source && body.source !== 'first') { const t = EXTRA_TOKENS[team]?.find(x => x.id === body.source); if (t) t.fingerprint = fp(`${team}${Date.now()}`) }
    else TOKEN1[team] = fp(`${team}${Date.now()}`)
    return ok({})
  }
  if (action === 'remove' && body?.token) EXTRA_TOKENS[team] = (EXTRA_TOKENS[team] ?? []).filter(t => t.id !== body.token)
  return ok({})
})
// FacebookSource (older fetch history screen), kept so it does not break if opened.
const fbList = () => ({ results: ACCOUNTS.filter(a => a.platform === 'facebook').map(a => ({ account_id: a.account_id, name: a.name, currency: a.currency })) })
get('/api/v1/crm/facebook/status/', () => ({ configured: true }))
get('/api/v1/crm/facebook/accounts/', fbList)
post('/api/v1/crm/facebook/accounts/refresh/', () => ok(fbList()))
get('/api/v1/crm/facebook/fetches/', () => ({ count: 0, results: [] }))

// ------------------------------------------------------------------ CPQC · Google
const ggAccounts = (team: string) => teamAccounts(team).filter(a => a.platform === 'google')
type Mcc = { id: string; mcc: string; name: string; state: 'ok' | 'permission' | 'not_read_only' | 'error'; checked_at: string | null; accounts: number; last_ok_at: string | null }
const MCCS: Record<string, Mcc[]> = {}
for (const [i, t] of TEAMS.entries()) if (ggAccounts(t.uuid).length) MCCS[t.uuid] = [{ id: `mcc-${t.code}`, mcc: `${512 + i * 37}${300 + i * 11}${4400 + i * 123}`, name: `MCC THN ${t.code}`, state: 'ok', checked_at: minutesAgo(30), accounts: 0, last_ok_at: minutesAgo(8) }]
const GOOGLE_KEY: Record<string, string | null> = Object.fromEntries(Object.keys(MCCS).map(t => [t, fp('gk' + t)]))
const digits = (id: string) => id.replace(/\D/g, '')
function googleConfig(team: string) {
  const configured = !!GOOGLE_KEY[team]
  const mccs = (MCCS[team] ?? []).map(m => ({ ...m, accounts: m.state === 'ok' ? ggAccounts(team).length : 0 }))
  const main = mccs.find(m => m.state === 'ok')
  return { configured, can_configure: true, can_restore: configured, mcc: mccs[0]?.mcc ?? null, identity: configured ? 'crm-ads-reader@thn-demo-project.iam.gserviceaccount.com' : null, fingerprint: GOOGLE_KEY[team] ?? null,
    previous: configured ? { fingerprint: fp('gprev' + team), mcc: mccs[0]?.mcc ?? null, saved_at: minutesAgo(60 * 24 * 20) } : null,
    accounts: main ? ggAccounts(team).map(a => ({ customer_id: digits(a.account_id), name: a.name, currency: a.currency, timezone: 'Asia/Ho_Chi_Minh', manager: false, status: a.status === 'paused' ? 'PAUSED' : 'ENABLED', available: true, mcc: main.mcc })) : [],
    sync: configured ? { last_ok_at: minutesAgo(8), last_error: null, last_error_at: null } : null, rate: '26350', mccs }
}
get('/api/v1/crm/google/sources/', () => ({ teams: Object.keys(MCCS).filter(t => GOOGLE_KEY[t]).map(team => ({ team })) }))
get('/api/v1/crm/google/configuration/', ({ query }) => googleConfig(teamQ(query)))
post('/api/v1/crm/google/configuration/', async ({ body }) => {
  const team = teamQ(new URLSearchParams(), body)
  if (body?.action === 'challenge') return ok(await challenge(team))
  if (body?.action === 'rotate') { GOOGLE_KEY[team] = fp(`gk${team}${Date.now()}`); MCCS[team] ??= []; return ok({}) }
  if (body?.action === 'remove') GOOGLE_KEY[team] = null
  return ok({})
})
post('/api/v1/crm/google/mccs/', ({ body }) => {
  const team = teamQ(new URLSearchParams(), body), list = MCCS[team] ??= []
  if (list.some(m => m.mcc === body?.mcc)) throw new HttpError(400, 'MCC này đã có trong Team.')
  list.push({ id: `mcc-${Date.now()}`, mcc: body?.mcc, name: body?.name || 'MCC', state: 'permission', checked_at: new Date().toISOString(), accounts: 0, last_ok_at: null })
  return ok({ ok: true })
})
post('/api/v1/crm/google/mccs/:id/', ({ params }) => {
  for (const l of Object.values(MCCS)) { const m = l.find(x => x.id === params.id); if (m) { m.checked_at = new Date().toISOString(); return ok({ state: m.state, error: m.state === 'ok' ? null : 'Email service account chưa có vai trò Chỉ đọc trên MCC này.' }) } }
  throw new HttpError(404, 'Không thấy MCC.')
})
del('/api/v1/crm/google/mccs/:id/', ({ params }) => { for (const [k, l] of Object.entries(MCCS)) MCCS[k] = l.filter(x => x.id !== params.id); return undefined })
post('/api/v1/crm/google/accounts/refresh/', () => ok({ ok: true }))
get('/api/v1/crm/google/ads-codes/', ({ query }) => {
  const team = teamQ(query)
  return { codes: teamPeople(team).filter(p => p.ads_code).map(p => ({ uuid: `code-${p.uuid.slice(-6)}`, code: p.ads_code!, employee_uuid: p.uuid, employee_name: p.name, employee_code: p.code, active: true, from_erp: true, locked: true })) }
})
post('/api/v1/crm/google/ads-codes/fixes/', () => ok({ ok: true }))

// ------------------------------------------------------------------ Hạn mức API (ADR-0144)
get('/api/v1/crm/reports/api-quota/', ({ query }) => {
  const team = teamQ(query), r = rng(hash('quota' + team)), now = Date.now()
  const series = Array.from({ length: 145 }, (_, i) => {
    const at = new Date(now - (144 - i) * 10 * 60000), h = at.getHours()
    const busy = h >= 8 && h <= 22 ? 18 + Math.sin((h - 8) / 14 * Math.PI) * 30 : 6
    const usage = Math.max(1, Math.min(96, Math.round(busy + r() * 14 + (i === 70 ? 30 : 0))))
    return { at: at.toISOString(), usage, interval: usage >= 90 ? 60 : usage >= 80 ? 30 : usage >= 60 ? 15 : 5 }
  })
  const last = series[series.length - 1].usage
  const accounts = teamAccounts(team).map((a, i) => ({ uuid: a.uuid, platform: a.platform, name: a.name, usage: a.platform === 'google' ? null : Math.round(4 + r() * 35), last_read: minutesAgo(2 + i * 3), data_through: today, state: a.status === 'paused' ? 'deferred' as const : 'ok' as const, deferred_until: a.status === 'paused' ? new Date(now + 40 * 60000).toISOString() : null }))
  return { team, shared: { measured_at: minutesAgo(1), sampled_at: minutesAgo(1), fresh: true, app: last, business: Math.max(1, last - 9), ad_account: null, interval: last >= 90 ? 60 : last >= 80 ? 30 : last >= 60 ? 15 : 5, wait_until: null, status: last >= 80 ? 'slowed' : 'normal' }, series, accounts }
})

// ------------------------------------------------------------------ Tìm trong Team (ADR-0116)
get('/api/v1/crm/connections/search/', ({ query }) => {
  const team = teamQ(query), q = fold(query.get('q') ?? '')
  if (!q) return { results: [] }
  const hits: { group: 'account' | 'page' | 'person'; tab: 'sales' | 'cpqc'; source: string; key: string; title: string; detail: string }[] = []
  for (const a of teamAccounts(team)) if (fold(`${a.name} ${a.account_id}`).includes(q)) hits.push({ group: 'account', tab: 'cpqc', source: a.platform, key: a.platform === 'google' ? digits(a.account_id) : a.account_id.replace(/^act_/, ''), title: a.name, detail: `ID ${a.account_id} · ${a.currency}` })
  for (const p of PAGES.filter(x => x.team_uuid === team)) if (fold(`${p.name} ${p.location}`).includes(q)) hits.push({ group: 'page', tab: 'sales', source: p.platform, key: p.location, title: p.platform === 'webcake' ? p.name : new URL(p.location).host, detail: p.location })
  for (const p of teamPeople(team)) if (fold(`${p.name} ${p.code} ${p.ads_code ?? ''}`).includes(q)) hits.push({ group: 'person', tab: jobTitle(p) === 'Ads Google' ? 'cpqc' : 'sales', source: jobTitle(p) === 'Ads Google' ? 'google' : 'webcake', key: p.name, title: p.name, detail: `${p.code} · mã Ads ${p.ads_code ?? '—'} · ${jobTitle(p)}` })
  return { results: hits.slice(0, 30) }
})

// ------------------------------------------------------------------ WebcakeSetup / mapping (older screens)
const setupPeople = () => PEOPLE.filter(p => p.ads_code && p.team_uuid).map(p => ({ uuid: p.uuid, name: p.name, code: p.code, source_code: p.ads_code!, state: 'active', pages: PAGES.filter(x => x.team_uuid === p.team_uuid && x.platform === 'webcake').length, date_from: '2026-09-01' }))
get('/api/v1/crm/webcake/setup/', () => ({ results: setupPeople(), can_create: true, today, endpoint: 'https://crm.thn-demo.vn/api/v1/hooks/webcake/' }))
post('/api/v1/crm/webcake/setup/', ({ body }) => { const d = detailOf(`cfg-${teamOf(personOf(body?.employee_uuid)?.team_uuid ?? null)?.code ?? TEAMS[0].code}`); return ok({ name: d.name, endpoint: d.endpoint, method: 'POST', content_type: d.content_type, header: d.header, fields: d.fields, date_from: body?.date_from ?? '2026-09-01' }) })
const MAPPINGS: Record<string, { version: number; default_currency?: string; product_aliases: Record<string, string> }> = {}
const mappingOf = (id: string) => MAPPINGS[id] ??= { version: 1, default_currency: 'VND', product_aliases: { 'serum a1': 'Serum Sáng Da A1', 'kcn s50': 'Kem Chống Nắng S50', 'collagen c': 'Viên Uống Collagen C+' } }
const saveMapping = ({ params, body }: { params: Record<string, string>; body: any }) => { const m = mappingOf(params.id); Object.assign(m.product_aliases, Object.fromEntries(Object.entries(body?.product_aliases ?? {}).filter(([k]) => k))); m.version++; return ok(m) }
get('/api/v1/crm/webcake/connections/:id/mapping/', ({ params }) => mappingOf(params.id))
put('/api/v1/crm/webcake/connections/:id/mapping/', saveMapping)
post('/api/v1/crm/webcake/connections/:id/mapping/', saveMapping)
