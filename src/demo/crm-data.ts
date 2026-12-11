// Shared CRM demo data: context, Ads people, ad accounts, daily metrics and the in-memory order store.
// Every name, phone number (0900000xxx range) and order is invented.
import { PEOPLE, TEAMS, ME, TODAY, iso, daysAgo, rng, teamOf, type DemoPerson, type DemoTeam } from './org'

export const hash = (s: string) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619) } return h >>> 0 }
export const pick = <T,>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)]
export const fixed2 = (n: number) => (Math.round(n * 100) / 100).toFixed(2)
export const minutesAgo = (m: number) => new Date(Date.now() - m * 60000).toISOString()

/** Market code per Team (CRM uses short codes: report-markets.ts). */
export const MARKET_CODE: Record<string, string> = { VND: 'VN', THB: 'TH', MYR: 'MY' }
/** Monthly exchange rate to VND per currency. */
export const FX: Record<string, number> = { VND: 1, THB: 742, MYR: 5870, USD: 26350 }

/** Ads platform per person (job title the CRM understands). */
const GOOGLE = new Set(['BAO02', 'VY05', 'TUAN07'])
export const jobTitle = (p: DemoPerson) => p.rank === 'leader' ? 'Leader' : p.ads_code ? (GOOGLE.has(p.ads_code) ? 'Ads Google' : 'Ads Facebook') : p.title
export const ADS_PEOPLE = PEOPLE.filter(p => p.rank === 'staff' && p.team_uuid && p.ads_code)
export const teamPeople = (team: string) => PEOPLE.filter(p => p.team_uuid === team)
export const teamCurrency = (team: string) => teamOf(team)?.currency ?? 'VND'

const ref = (p: DemoPerson) => ({ uuid: p.uuid, code: p.code, erp_code: p.code, name: p.name, team_uuid: p.team_uuid!, job_title: jobTitle(p), rank: p.rank, market: MARKET_CODE[teamCurrency(p.team_uuid!)] })
const crmPeople = PEOPLE.filter(p => p.team_uuid)

export function crmContext() {
  const teams = TEAMS.map(t => ({ uuid: t.uuid, code: t.code, name: t.name, market: MARKET_CODE[t.currency], markets: [MARKET_CODE[t.currency]], units: [] as string[] }))
  return {
    company_scope: true, can_open_connections: true,
    history_window: { unrestricted: true, min: null, max: null, current_month: iso(TODAY).slice(0, 7), timezone: 'Asia/Ho_Chi_Minh' },
    default_team_uuid: TEAMS[0].uuid,
    employee_uuid: ME.uuid, display_name: ME.name, role: 'ceo' as const, team_read_access: true, can_read_contacts: true, team_uuid: null,
    write_teams: TEAMS.map(t => ({ uuid: t.uuid, code: t.code, name: t.name })),
    teams, unit_scope: {},
    employees: crmPeople.map(ref),
    report_employees: crmPeople.map(ref),
    report_tabs: [] as unknown[],
    performance_employees: crmPeople.map(ref),
  }
}

// ---------------------------------------------------------------- ad accounts
export type AdAccount = { uuid: string; account_id: string; name: string; platform: 'facebook' | 'google'; team_uuid: string; employee_uuid: string | null; currency: string; status: 'active' | 'paused' }
let accN = 0
export const ACCOUNTS: AdAccount[] = TEAMS.flatMap(t => teamPeople(t.uuid).filter(p => p.ads_code).flatMap(p => {
  const google = GOOGLE.has(p.ads_code!)
  const cur = google ? (t.currency === 'VND' ? 'VND' : 'USD') : (t.currency === 'VND' ? 'VND' : 'USD')
  const n = p.rank === 'leader' ? 1 : 2
  return Array.from({ length: n }, (_, i) => {
    accN += 1
    const id = google ? `${String(100 + accN).padStart(3, '0')}-${String(400 + accN * 7).padStart(3, '0')}-${String(1000 + accN * 37).slice(-4)}` : `act_10${String(20000000000 + accN * 7919131).slice(0, 11)}`
    return { uuid: `00000000-0000-4000-9000-${String(accN).padStart(12, '0')}`, account_id: id, name: `${t.code}-${p.ads_code}-${google ? 'GG' : 'FB'}${i + 1}`, platform: google ? 'google' : 'facebook', team_uuid: t.uuid, employee_uuid: p.uuid, currency: cur, status: accN % 9 === 0 ? 'paused' : 'active' } as AdAccount
  })
}))
export const teamAccounts = (team: string) => ACCOUNTS.filter(a => a.team_uuid === team)

// ---------------------------------------------------------------- products
export const PRODUCTS = ['Serum Sáng Da A1', 'Kem Chống Nắng S50', 'Viên Uống Collagen C+', 'Dầu Gội Thảo Mộc H', 'Máy Massage Cổ M3', 'Trà Thảo Mộc T7']
export const PRICE_VND: Record<string, number> = { 'Serum Sáng Da A1': 459000, 'Kem Chống Nắng S50': 329000, 'Viên Uống Collagen C+': 690000, 'Dầu Gội Thảo Mộc H': 289000, 'Máy Massage Cổ M3': 890000, 'Trà Thảo Mộc T7': 390000 }
export const productsOf = (person: string) => { const r = rng(hash(person)); const a = Math.floor(r() * PRODUCTS.length); return [PRODUCTS[a], PRODUCTS[(a + 1 + Math.floor(r() * 3)) % PRODUCTS.length]] }

// ---------------------------------------------------------------- daily metrics (VND)
/** Target %CPQC per person: most are fine, one watch, one over the threshold. */
const RATIO: Record<string, number> = { MAI01: 0.24, BAO02: 0.27, HUY03: 0.315, LINH04: 0.22, VY05: 0.26, NGOC06: 0.285, TUAN07: 0.25, DUC08: 0.28, QANH09: 0.23, LONG: 0.2, TAM: 0.21, KHOA: 0.24, YEN: 0.26 }
/** People who stopped running ads in the last two days (shows "Ngừng 2 ngày"). */
const STOPPED = new Set(['QANH09'])
const STARTED = (p: DemoPerson) => p.joined_on > iso(daysAgo(40)) ? p.joined_on : null

export type DayCell = { count: number; value: number; ad_cost: number; native_value: number }
const cache = new Map<string, DayCell | null>()
/** One person's numbers for one day, in VND. Today is partial (scaled by the hour). Null = no activity. */
export function dayCell(person: DemoPerson, date: string): DayCell | null {
  const key = `${person.uuid}/${date}`
  if (cache.has(key)) return cache.get(key)!
  let out: DayCell | null = null
  const today = iso(TODAY)
  const started = STARTED(person)
  const stopped = STOPPED.has(person.ads_code ?? '') && date > iso(daysAgo(2))
  if (date <= today && (!started || date >= started) && !stopped && person.ads_code) {
    const r = rng(hash(key))
    const cur = teamCurrency(person.team_uuid!)
    const base = cur === 'VND' ? 14 : cur === 'THB' ? 9 : 7
    const dow = new Date(`${date}T12:00:00`).getDay()
    const weekend = dow === 0 || dow === 6 ? 0.85 : 1
    const partial = date === today ? Math.max(0.15, (new Date().getHours() + new Date().getMinutes() / 60) / 24) : 1
    const lead = person.rank === 'leader' ? 0.55 : 1
    const count = Math.max(0, Math.round(base * lead * weekend * partial * (0.65 + r() * 0.7)))
    const avgNative = cur === 'VND' ? 420000 + r() * 160000 : cur === 'THB' ? 1290 + r() * 420 : 189 + r() * 60
    const native_value = Math.round(count * avgNative)
    const value = native_value * FX[cur]
    const ratio = (RATIO[person.ads_code!] ?? 0.25) * (0.88 + r() * 0.24)
    const ad_cost = Math.round(value * ratio + (count ? 0 : 150000 * partial))
    out = { count, value, ad_cost, native_value }
  }
  cache.set(key, out)
  return out
}

export function daysBetween(from: string, to: string) {
  const out: string[] = []
  const d = new Date(`${from}T12:00:00`), end = new Date(`${to}T12:00:00`)
  while (d <= end && out.length < 400) { out.push(iso(d)); d.setDate(d.getDate() + 1) }
  return out
}
export const monthBounds = (month = iso(TODAY).slice(0, 7)) => {
  const [y, m] = month.split('-').map(Number)
  return { from: `${month}-01`, to: `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}` }
}

/** Ads people (and the Leader) of a Team: they carry revenue and ad cost. */
export const reportPeople = (team: string) => PEOPLE.filter(p => p.team_uuid === team && p.ads_code)

// ---------------------------------------------------------------- customers & orders
const SUR = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng', 'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương']
const MID = ['Thị', 'Văn', 'Minh', 'Ngọc', 'Thanh', 'Hữu', 'Thu', 'Quốc', 'Gia', 'Kim']
const GIV = ['An', 'Bình', 'Chi', 'Dung', 'Giang', 'Hạnh', 'Hiếu', 'Khánh', 'Lan', 'Loan', 'Nhung', 'Phúc', 'Quyên', 'Sơn', 'Thảo', 'Trang', 'Tú', 'Uyên', 'Vân', 'Yến']
const TH_NAMES = ['Somchai K.', 'Nattaya P.', 'Kanya S.', 'Anong W.', 'Pim R.', 'Suda T.', 'Malee J.', 'Chai N.', 'Ratana B.', 'Wipa L.']
const MY_NAMES = ['Nur Aisyah', 'Siti Aminah', 'Farah Hani', 'Ahmad Faiz', 'Lim Mei Ling', 'Tan Wei Jie', 'Nurul Huda', 'Aina Sofea', 'Chong Li Ying', 'Hafiz Rahman']
const VN_PLACES = ['Q. Bình Thạnh, TP. Hồ Chí Minh', 'Q. Cầu Giấy, Hà Nội', 'TP. Biên Hòa, Đồng Nai', 'Q. Hải Châu, Đà Nẵng', 'TP. Thủ Đức, TP. Hồ Chí Minh', 'TP. Vinh, Nghệ An', 'Q. Ninh Kiều, Cần Thơ', 'TP. Thái Nguyên, Thái Nguyên']
const TH_PLACES = ['Bang Kapi, Bangkok', 'Mueang Chiang Mai, Chiang Mai', 'Hat Yai, Songkhla', 'Mueang Khon Kaen, Khon Kaen']
const MY_PLACES = ['Petaling Jaya, Selangor', 'Johor Bahru, Johor', 'George Town, Penang', 'Kota Bharu, Kelantan']
export function fakeCustomer(r: () => number, currency: string) {
  const phone = `0900000${String(Math.floor(r() * 1000)).padStart(3, '0')}`
  if (currency === 'THB') return { name: pick(r, TH_NAMES), phone, address: `${10 + Math.floor(r() * 180)}/${1 + Math.floor(r() * 30)} Soi ${1 + Math.floor(r() * 50)}, ${pick(r, TH_PLACES)}` }
  if (currency === 'MYR') return { name: pick(r, MY_NAMES), phone, address: `No. ${1 + Math.floor(r() * 99)}, Jalan ${1 + Math.floor(r() * 30)}/${1 + Math.floor(r() * 9)}, ${pick(r, MY_PLACES)}` }
  return { name: `${pick(r, SUR)} ${pick(r, MID)} ${pick(r, GIV)}`, phone, address: `${1 + Math.floor(r() * 250)} đường số ${1 + Math.floor(r() * 30)}, ${pick(r, VN_PLACES)}` }
}

export type DemoOrder = {
  uuid: string; code: string; version: number; team_uuid: string; employee_uuid: string | null; ads_code: string | null
  placed_at: string; date: string; source: 'Ladipage' | 'Webcake' | 'POS'; landing: string; campaign: string
  customer_name: string; customer_phone: string; customer_address: string
  product: string; quantity: number; unit_price: number; currency: string; value_vnd: number
  delivery: string; processing: string; payment: string; waybill: string; carrier: string
  state: 'accepted' | 'review' | 'checked' | 'excluded'; review_reason: string | null; excluded_reason: string | null
  history: { action: string; created_at: string; reason: string; before: Record<string, unknown>; after: Record<string, unknown> }[]
}
const DELIVERY_OLD = ['Giao thành công', 'Giao thành công', 'Giao thành công', 'Giao thành công', 'Đang giao', 'Hoàn hàng', 'Giao thất bại', 'Đã hủy']
const DELIVERY_NEW = ['Chưa giao', 'Đang giao', 'Đang giao', 'Chưa có dữ liệu giao hàng']
const CARRIERS: Record<string, string[]> = { VND: ['GHN', 'GHTK', 'Viettel Post', 'J&T Express'], THB: ['Flash Express', 'Kerry Express'], MYR: ['J&T Express MY', 'Ninja Van'] }
const SLUG: Record<string, string> = { 'Serum Sáng Da A1': 'serum-a1', 'Kem Chống Nắng S50': 'chong-nang-s50', 'Viên Uống Collagen C+': 'collagen-c', 'Dầu Gội Thảo Mộc H': 'dau-goi-h', 'Máy Massage Cổ M3': 'massage-m3', 'Trà Thảo Mộc T7': 'tra-t7' }

function buildOrders(): DemoOrder[] {
  const out: DemoOrder[] = []
  let seq = 0
  const days = 21
  for (let k = days; k >= 0; k--) {
    const date = iso(daysAgo(k))
    for (const team of TEAMS) {
      for (const p of reportPeople(team.uuid)) {
        const cell = dayCell(p, date)
        if (!cell || !cell.count) continue
        // A sample of the day's orders (the report counts all of them; the list shows a readable subset).
        const n = Math.max(1, Math.round(cell.count / 3))
        const r = rng(hash(`orders/${p.uuid}/${date}`))
        const products = productsOf(p.uuid)
        for (let i = 0; i < n; i++) out.push(makeOrder(++seq, team, p, date, k, r, products))
      }
    }
  }
  // A few orders whose Ads code has no owner yet, and some that need checking.
  const r = rng(77)
  for (let i = 0; i < 6; i++) {
    const team = TEAMS[i % 2], date = iso(daysAgo(i % 3))
    const o = makeOrder(++seq, team, null, date, i % 3, r, [PRODUCTS[i % PRODUCTS.length]])
    o.ads_code = ['H1', '4DTU01', '187'][i % 3]; o.state = 'review'; o.review_reason = `Mã Ads "${o.ads_code}" chưa gắn nhân sự ERP`
    out.push(o)
  }
  out.sort((a, b) => b.placed_at.localeCompare(a.placed_at))
  return out
}
function makeOrder(seq: number, team: DemoTeam, p: DemoPerson | null, date: string, ago: number, r: () => number, products: string[]): DemoOrder {
  const product = pick(r, products)
  const cur = team.currency
  const quantity = r() < 0.7 ? 1 : r() < 0.6 ? 2 : 3
  const priceVnd = PRICE_VND[product]
  const unit = cur === 'VND' ? priceVnd : Math.round(priceVnd / FX[cur] * 1.6)
  const source = (['Ladipage', 'Ladipage', 'Webcake', 'POS'] as const)[Math.floor(r() * 4)]
  const hour = 7 + Math.floor(r() * 15), minute = Math.floor(r() * 60)
  const placed = new Date(`${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+07:00`)
  const now = new Date()
  if (placed > now) placed.setTime(now.getTime() - Math.floor(r() * 90 + 5) * 60000)
  const c = fakeCustomer(r, cur)
  const delivery = ago >= 4 ? pick(r, DELIVERY_OLD) : pick(r, DELIVERY_NEW)
  const carrier = pick(r, CARRIERS[cur])
  const state: DemoOrder['state'] = ago <= 1 && r() < 0.07 ? 'review' : 'accepted'
  return {
    uuid: `00000000-0000-4000-a000-${String(seq).padStart(12, '0')}`,
    code: `${team.code}${date.slice(2, 4)}${date.slice(5, 7)}${date.slice(8)}-${String(seq).padStart(4, '0')}`,
    version: 1, team_uuid: team.uuid, employee_uuid: p?.uuid ?? null, ads_code: p?.ads_code ?? null,
    placed_at: placed.toISOString(), date, source,
    landing: `https://${team.code.toLowerCase()}.thn-demo.vn/${SLUG[product]}?utm_source=${p && jobTitle(p) === 'Ads Google' ? 'google' : 'facebook'}&ads=${p?.ads_code ?? 'H1'}`,
    campaign: `${p?.ads_code ?? 'NEW'}_${SLUG[product]}_${date.slice(5).replace('-', '')}`,
    customer_name: c.name, customer_phone: c.phone, customer_address: c.address,
    product, quantity, unit_price: unit, currency: cur, value_vnd: unit * quantity * FX[cur],
    delivery, processing: delivery === 'Đã hủy' ? 'Đã hủy' : delivery === 'Chưa có dữ liệu giao hàng' ? 'Mới' : 'Đã xác nhận',
    payment: delivery === 'Giao thành công' ? 'Đã thu COD' : 'COD',
    waybill: delivery === 'Chưa có dữ liệu giao hàng' ? '' : `${carrier.slice(0, 3).toUpperCase().replace(/[^A-Z]/g, 'X')}${String(hash(`wb${seq}`)).slice(0, 10)}`,
    carrier: delivery === 'Chưa có dữ liệu giao hàng' ? '' : carrier,
    state, review_reason: state === 'review' ? pick(r, ['Trùng số điện thoại trong 24 giờ', 'Thiếu địa chỉ giao hàng', 'Giá đơn khác bảng giá combo']) : null,
    excluded_reason: null,
    history: [{ action: 'created', created_at: placed.toISOString(), reason: `Tự nhận từ ${source}`, before: {}, after: { source } }],
  }
}
export const ORDERS: DemoOrder[] = buildOrders()

/** Orders the system dropped on its own (duplicate, blacklist, POS canceled): shown in the review/history screens. */
export const BLACKLIST = [
  { uuid: '00000000-0000-4000-b000-000000000001', phone: '0900000913', team_uuid: TEAMS[0].uuid, reason: 'Bom hàng 3 lần', source: 'Sheet Danh sách đen', created_at: minutesAgo(60 * 24 * 12) },
  { uuid: '00000000-0000-4000-b000-000000000002', phone: '0900000488', team_uuid: TEAMS[0].uuid, reason: 'Đặt ảo', source: 'Thêm tay', created_at: minutesAgo(60 * 24 * 6) },
  { uuid: '00000000-0000-4000-b000-000000000003', phone: '0900000702', team_uuid: TEAMS[1].uuid, reason: 'Từ chối nhận hàng nhiều lần', source: 'Sheet Danh sách đen', created_at: minutesAgo(60 * 24 * 3) },
  { uuid: '00000000-0000-4000-b000-000000000004', phone: '0900000155', team_uuid: TEAMS[2].uuid, reason: 'Số điện thoại giả', source: 'Thêm tay', created_at: minutesAgo(60 * 30) },
]
