// Báo cáo chi phí, Quảng cáo, Đối soát COD, hiệu suất và bảng xếp hạng Ads (fake data).
// All figures come from dayCell() in crm-data.ts so every screen shows the same numbers.
import { get, post, put, patch, del, HttpError, page, uid } from './server'
import { TEAMS, PEOPLE, TODAY, ME, iso, daysAgo, rng, personOf, teamOf } from './org'
import type { DemoPerson } from './org'
import {
  ACCOUNTS, FX, ORDERS, PRODUCTS, dayCell, daysBetween, fixed2, hash, minutesAgo, monthBounds, productsOf, reportPeople, teamAccounts, teamCurrency,
} from './crm-data'

type Cell = { count: number; value: number; ad_cost: number }
const today = iso(TODAY)
const money = (n: number) => fixed2(n)
const cellOut = (c: Cell) => ({ count: c.count, value: money(c.value), ad_cost: money(c.ad_cost), ratio_applicable: c.value > 0 })
const add = (a: Cell, b: Cell) => { a.count += b.count; a.value += b.value; a.ad_cost += b.ad_cost }
const zero = (): Cell => ({ count: 0, value: 0, ad_cost: 0 })
const teamParam = (q: URLSearchParams) => (q.get('team') || '').split(':')[0]

// ---------------------------------------------------------------- manual cost rows (ADR-0112), counted in CPQC
type Manual = { uuid: string; version: number; team: string; date: string; product: string; employee_uuid: string; amount: string; currency: string; account_label: string; note: string; created_by: string }
const MANUAL: Manual[] = [
  { uuid: uid(), version: 1, team: TEAMS[0].uuid, date: iso(daysAgo(2)), product: 'Serum Sáng Da A1', employee_uuid: PEOPLE[4].uuid, amount: '1850000', currency: 'VND', account_label: 'Agency Hà Nội', note: 'AGENCY', created_by: PEOPLE[3].uuid },
  { uuid: uid(), version: 1, team: TEAMS[0].uuid, date: iso(daysAgo(4)), product: 'Máy Massage Cổ M3', employee_uuid: PEOPLE[5].uuid, amount: '920000', currency: 'VND', account_label: 'TikTok Ads', note: 'TIKTOK', created_by: PEOPLE[3].uuid },
]
const manualVnd = (m: Manual) => Number(m.amount) * (FX[m.currency] ?? 1)
function manualFor(person: string, date: string) { return MANUAL.filter(m => m.employee_uuid === person && m.date === date).reduce((s, m) => s + manualVnd(m), 0) }

/** One person's numbers for one day including typed costs. */
function personDay(p: DemoPerson, date: string): Cell | null {
  const c = dayCell(p, date), extra = manualFor(p.uuid, date)
  if (!c && !extra) return null
  return { count: c?.count ?? 0, value: c?.value ?? 0, ad_cost: (c?.ad_cost ?? 0) + extra }
}

// ---------------------------------------------------------------- freshness & sync batches (automation)
let published = Date.now() - 4 * 60000
let reportVersion = 1
type Batch = { uuid: string; team: string; from: string; to: string; started: number; expected: number; paused: boolean; done: boolean }
const BATCHES = new Map<string, Batch>()
function batchState(b: Batch) {
  const elapsed = (Date.now() - b.started) / 1000
  const fetched = Math.min(b.expected, Math.floor(elapsed / 1.0))
  const pub = Math.min(b.expected, Math.floor(elapsed / 1.3))
  if (!b.done && !b.paused && pub >= b.expected) { b.done = true; published = Date.now(); reportVersion++ }
  const status = b.done ? 'complete' : b.paused ? 'paused' : 'collecting'
  return { uuid: b.uuid, status, expected: b.expected, published: b.done ? b.expected : pub, fetched: b.done ? b.expected : fetched, from: b.from, to: b.to, selective: false, can_cancel: true, can_publish: true, retry_at: null }
}
const freshness = (q: URLSearchParams) => ({
  version: `v${reportVersion}`, enabled: true, mode: 'interval', state: 'complete',
  fetched_at: new Date(published - 40000).toISOString(), published_at: new Date(published).toISOString(),
  data_through: today, team: teamParam(q),
})
get('/api/v1/crm/reports/freshness/', ({ query }) => freshness(query))
get('/api/v1/crm/reports/webcake-version/', () => ({ version: `w${reportVersion}` }))

get('/api/v1/crm/campaigns/collections/', ({ query }) => {
  const b = [...BATCHES.values()].reverse().find(x => x.team === teamParam(query))
  return { collection: b ? batchState(b) : null, busy_elsewhere: false }
})
post('/api/v1/crm/campaigns/collections/', ({ body }) => {
  const team = String(body?.team || '').split(':')[0]
  const b: Batch = { uuid: uid(), team, from: body?.from || monthBounds().from, to: body?.to || today, started: Date.now(), expected: teamAccounts(team).length || 4, paused: false, done: false }
  BATCHES.set(b.uuid, b)
  return batchState(b)
})
post('/api/v1/crm/campaigns/collections/:uuid/action/', ({ params, body }) => {
  const b = BATCHES.get(params.uuid)
  if (!b) throw new HttpError(404, 'Không tìm thấy lượt lấy.')
  if (body?.action === 'pause') b.paused = true
  if (body?.action === 'resume') { b.paused = false; b.started = Date.now() }
  if (body?.action === 'cancel' || body?.action === 'publish') { b.done = true; published = Date.now(); reportVersion++ }
  return batchState(b)
})

// Schedule: 30-minute automatic reads of every ad account of the Team.
const SCHEDULES = new Map<string, { mode: 'daily' | 'interval' | 'selective'; enabled: boolean; time: string; version: number }>()
const scheduleOf = (team: string) => { if (!SCHEDULES.has(team)) SCHEDULES.set(team, { mode: 'interval', enabled: true, time: '02:00', version: 1 }); return SCHEDULES.get(team)! }
function nextHalfHour() { const d = new Date(); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() < 30 ? 30 : 60); return d.toISOString() }
get('/api/v1/crm/campaigns/schedule/', ({ query }) => {
  const team = teamParam(query), s = scheduleOf(team)
  if (query.get('check') === '1') {
    const totals = teamTotals(team, query.get('from') || monthBounds().from, query.get('to') || today)
    return { status: 'matched', source: money(totals.ad_cost), assigned: money(totals.ad_cost), unassigned: '0.00', excluded: '0.00', report: money(totals.ad_cost), difference: '0.00', coverage_complete: true, from: query.get('from'), to: query.get('to'), issues: [], note: 'Tổng CPQC trong báo cáo khớp với bản nguồn đã lưu của mọi tài khoản.' }
  }
  const accounts = teamAccounts(team)
  const runs = Array.from({ length: 8 }, (_, i) => {
    const at = new Date(published - i * 30 * 60000)
    return { uuid: `run-${team}-${i}`, created_at: new Date(at.getTime() - 70000).toISOString(), status: 'complete', accounts: accounts.length, published: accounts.length, kind: 'interval', elapsed_seconds: 58 + (i * 7) % 25, priority_seconds: 21 + (i * 3) % 9, collection_seconds: 41 + (i * 5) % 17, publication_seconds: 6 + i % 4, other_elapsed_seconds: 4, rows: accounts.length * 9, reader_requests: accounts.length * 2, pages: accounts.length, from: monthBounds().from, to: today }
  })
  return {
    ...s, state: s.enabled ? 'scheduled' : 'disabled', next_run_at: s.enabled ? nextHalfHour() : null,
    last_run_at: new Date(published - 70000).toISOString(), last_fetched_at: new Date(published - 40000).toISOString(), last_success_at: new Date(published).toISOString(),
    collection: null,
    selective: query.get('compact') ? undefined : {
      fresh_count: accounts.length, checked: accounts.length, expected: accounts.length, priority_checked: accounts.filter(a => a.status === 'active').length, priority_expected: accounts.filter(a => a.status === 'active').length, yesterday_checked: accounts.length,
      accounts: accounts.map((a, i) => ({ uuid: a.uuid, name: `${a.name} · ${a.account_id}`, priority: a.status === 'active', fresh: true, date: today, fetched_at: new Date(published - (i + 1) * 9000).toISOString(), state: 'fresh', error_code: '', retry_at: null })),
      history: runs, measurement_note: 'Mỗi lượt tự đọc toàn bộ tài khoản quảng cáo của Team, 30 phút một lần.',
    },
  }
})
post('/api/v1/crm/campaigns/schedule/', ({ body }) => {
  const team = String(body?.team || '').split(':')[0], s = scheduleOf(team)
  Object.assign(s, { mode: body?.mode ?? s.mode, enabled: !!body?.enabled, time: body?.time ?? s.time, version: s.version + 1 })
  return { ...s, state: s.enabled ? 'scheduled' : 'disabled', next_run_at: s.enabled ? nextHalfHour() : null, last_run_at: new Date(published - 70000).toISOString(), last_fetched_at: new Date(published - 40000).toISOString(), last_success_at: new Date(published).toISOString() }
})
get('/api/v1/crm/campaigns/reset-progress/', () => ({ collection: null }))

// ---------------------------------------------------------------- the MKT report
function teamTotals(team: string, from: string, to: string) {
  const t = zero()
  for (const p of reportPeople(team)) for (const d of daysBetween(from, to)) { const c = personDay(p, d); if (c) add(t, c) }
  return t
}
/** Spend of the Team's Ads codes nobody owns yet ("Chưa nhận diện"): small, VN teams only. */
function unknownDay(team: string, date: string): Cell | null {
  if (teamCurrency(team) !== 'VND' || date > today) return null
  const r = rng(hash(`unknown/${team}/${date}`))
  if (r() < 0.45) return null
  const count = 1 + Math.floor(r() * 2), value = count * 455000
  return { count, value, ad_cost: Math.round(value * (0.22 + r() * 0.08)) }
}

function salesReport(q: URLSearchParams) {
  const team = teamParam(q)
  const from = q.get('from') || monthBounds().from, to = q.get('to') || monthBounds().to
  const employee = q.get('employee') || '', account = q.get('account') || ''
  const accounts = teamAccounts(team)
  const days = daysBetween(from, to)
  let people = reportPeople(team)
  if (employee) people = people.filter(p => p.uuid === employee)
  const acct = account ? ACCOUNTS.find(a => a.uuid === account) : null
  if (acct) people = people.filter(p => p.uuid === acct.employee_uuid)
  const metrics = zero(), byDate = new Map<string, Cell>()
  const employee_uuid: Record<string, unknown>[] = [], employee_date: Record<string, unknown>[] = []
  const rows: { key: string; name: string; code: string; owner: string | null; cell: (d: string) => Cell | null }[] = people.map(p => ({ key: `${team}/${p.uuid}`, name: p.name, code: p.code, owner: p.uuid, cell: (d: string) => personDay(p, d) }))
  if (!employee && !acct) rows.push({ key: `${team}/__unassigned__`, name: 'Chưa nhận diện', code: '', owner: null, cell: (d: string) => unknownDay(team, d) })
  for (const row of rows) {
    const total = zero(); let any = false
    for (const d of days) {
      const c = row.cell(d); if (!c) continue
      any = true; add(total, c)
      const day = byDate.get(d) ?? zero(); add(day, c); byDate.set(d, day)
      employee_date.push({ key: row.key, date: d, ...cellOut(c) })
    }
    if (!any) continue
    add(metrics, total)
    employee_uuid.push({ key: row.key, name: row.name, employee_code: row.code, employee_uuid: row.owner, ...cellOut(total), delivered_count: Math.round(total.count * 0.82), delivered_value: money(total.value * 0.82), returned_count: Math.round(total.count * 0.06), cancelled_count: Math.round(total.count * 0.05), delivered_rate: '82', returned_rate: '6', cancelled_rate: '5', cost_per_order: total.count ? money(total.ad_cost / total.count) : null })
  }
  const date = [...byDate.entries()].sort().map(([key, c]) => ({ key, ...cellOut(c) }))
  const report: Record<string, unknown> = {
    source: 'facebook_sheet', issues: [],
    accounts: accounts.map(a => ({ uuid: a.uuid, account_id: a.account_id, name: a.name })), selected_account: account || null,
    coverage: { complete: true, missing: [], period_days: days.length },
    metrics: cellOut(metrics),
    groups: { employee_uuid, employee_date, date, team_uuid: [{ key: team, ...cellOut(metrics) }] },
    definitions: 'CPQC đọc tự động từ Facebook Ads và Google Ads theo từng tài khoản; doanh số và số đơn lấy từ đơn LadiPage/Webcake/POS đã ghi nhận, quy VND theo tỷ giá tháng.',
  }
  if (q.get('view') === 'product_day') report.product_costs = productCosts(team, from, to, people)
  return report
}

/** Split one person-day into product lines. */
function productSplit(p: DemoPerson, date: string, c: Cell) {
  const [a, b] = productsOf(p.uuid), share = 0.55 + rng(hash(`split/${p.uuid}/${date}`))() * 0.25
  const ca = Math.round(c.count * share)
  return [
    { product: a, count: ca, value: c.value * share, ad_cost: Math.round(c.ad_cost * share) },
    { product: b, count: c.count - ca, value: c.value * (1 - share), ad_cost: c.ad_cost - Math.round(c.ad_cost * share) },
  ]
}

function productCosts(team: string, from: string, to: string, people: DemoPerson[]) {
  const details: Record<string, unknown>[] = []
  const byProduct = new Map<string, Map<string, number>>()
  const addP = (product: string, date: string, v: number) => { const m = byProduct.get(product) ?? new Map(); m.set(date, (m.get(date) ?? 0) + v); byProduct.set(product, m) }
  const accounts = teamAccounts(team)
  for (const p of people) for (const d of daysBetween(from, to)) {
    const c = dayCell(p, d); if (!c) continue
    const acc = accounts.filter(a => a.employee_uuid === p.uuid)
    for (const part of productSplit(p, d, c)) {
      if (!part.ad_cost) continue
      const a = acc[hash(`${p.uuid}${d}${part.product}`) % Math.max(1, acc.length)]
      const cur = a?.currency ?? 'VND', rate = FX[cur] ?? 1
      details.push({ date: d, product: part.product, employee_uuid: p.uuid, employee_code: p.ads_code ?? p.code, employee_name: p.name, currency: cur, rate: String(rate), ad_cost: money(part.ad_cost), ads_spend: cur === 'VND' ? money(part.ad_cost) : (part.ad_cost / rate).toFixed(2), account_name: a ? `${a.name} · ${a.account_id}` : '', note: 'AGENCY', source_row: `${p.uuid}/${d}/${part.product}` })
      addP(part.product, d, part.ad_cost)
    }
  }
  for (const m of MANUAL.filter(x => x.team === team && x.date >= from && x.date <= to && people.some(p => p.uuid === x.employee_uuid))) {
    const p = personOf(m.employee_uuid)!
    details.push({ date: m.date, product: m.product, employee_uuid: p.uuid, employee_code: p.ads_code ?? p.code, employee_name: p.name, currency: m.currency, rate: String(FX[m.currency] ?? 1), ad_cost: money(manualVnd(m)), ads_spend: m.amount, account_name: m.account_label, note: m.note, manual: true, manual_uuid: m.uuid, created_by: m.created_by, version: m.version, source_row: `manual/${m.uuid}` })
    addP(m.product, m.date, manualVnd(m))
  }
  details.sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(a.product).localeCompare(String(b.product)))
  const days = daysBetween(from, to)
  const rows = [...byProduct.entries()].map(([name, m]) => ({ name, ad_cost: money([...m.values()].reduce((s, v) => s + v, 0)), days: days.map(d => ({ date: d, ad_cost: m.has(d) ? money(m.get(d)!) : null })) })).sort((a, b) => Number(b.ad_cost) - Number(a.ad_cost))
  const total = rows.reduce((s, r) => s + Number(r.ad_cost), 0)
  return {
    source_label: `Facebook Ads + Google Ads · đọc tự động lúc ${new Date(published).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}`,
    observed_at: new Date(published).toISOString(), unassigned_ad_cost: '0', unrecognized_codes: [],
    details, rows,
    days: days.map(d => { const v = rows.reduce((s, r) => s + Number(r.days.find(x => x.date === d)?.ad_cost ?? 0), 0); return { date: d, ad_cost: d <= today ? money(v) : null, complete: d < today } }),
    ad_cost: money(total), complete: true,
  }
}

get('/api/v1/crm/reports/', ({ query }) => {
  if (query.get('tab') === 'performance') return performance(query)
  if (!teamParam(query)) return { source: 'facebook_sheet', metrics: { count: null, value: null, ad_cost: null }, groups: {}, definitions: '' }
  return salesReport(query)
})

// ---------------------------------------------------------------- Tổng hợp sản phẩm (products of a Team / of one person)
const slug = (name: string) => `p${PRODUCTS.indexOf(name) + 1}`
get('/api/v1/crm/reports/products/', ({ query }) => {
  const team = teamParam(query), employee = query.get('employee') || ''
  const from = query.get('from') || monthBounds().from, to = query.get('to') || monthBounds().to
  const all = reportPeople(team), people = employee ? all.filter(p => p.uuid === employee) : all
  const metrics = zero(), teamMetrics = zero(), byProduct = new Map<string, Map<string, Cell>>(), byDate = new Map<string, Cell>()
  for (const p of all) for (const d of daysBetween(from, to)) {
    const c = dayCell(p, d); if (!c) continue
    add(teamMetrics, c)
    if (!people.includes(p)) continue
    for (const part of productSplit(p, d, c)) {
      const m = byProduct.get(part.product) ?? new Map<string, Cell>(), cell = m.get(d) ?? zero()
      add(cell, part); m.set(d, cell); byProduct.set(part.product, m)
      const day = byDate.get(d) ?? zero(); add(day, part); byDate.set(d, day)
      add(metrics, part)
    }
  }
  const employee_uuid = [...byProduct.entries()].map(([name, m]) => { const t = zero(); m.forEach(c => add(t, c)); return { key: `${team}/${slug(name)}`, name, employee_uuid: slug(name), employee_code: '', ...cellOut(t) } })
  const employee_date = [...byProduct.entries()].flatMap(([name, m]) => [...m.entries()].map(([date, c]) => ({ key: `${team}/${slug(name)}`, date, ...cellOut(c) })))
  return {
    source: 'facebook_sheet', metrics: cellOut(metrics), team_metrics: cellOut(teamMetrics), selected_employee: employee, team_uuid: team,
    ads: all.map(p => ({ uuid: p.uuid, code: p.ads_code ?? p.code, name: p.name })),
    groups: { employee_uuid, employee_date, date: [...byDate.entries()].sort().map(([key, c]) => ({ key, ...cellOut(c) })) },
    definitions: 'Doanh số theo sản phẩm của đơn đã ghi nhận; CPQC theo tên campaign chứa mã sản phẩm.',
  }
})
get('/api/v1/crm/reports/products/sources/', ({ query }) => {
  if (query.get('kind') === 'history') return { rows: [], count: 0 }
  const team = teamParam(query), product = PRODUCTS[Number((query.get('report_product') || 'p1').slice(1)) - 1] ?? PRODUCTS[0]
  const from = query.get('from') || monthBounds().from, to = query.get('to') || today, employee = query.get('employee') || ''
  const rows: Record<string, unknown>[] = []
  for (const p of reportPeople(team).filter(x => !employee || x.uuid === employee)) for (const d of daysBetween(from, to)) {
    const c = dayCell(p, d); if (!c) continue
    for (const part of productSplit(p, d, c).filter(x => x.product === product && x.ad_cost)) {
      const a = teamAccounts(team).find(x => x.employee_uuid === p.uuid), cur = a?.currency ?? 'VND'
      rows.push({ date: d, name: `${p.ads_code} | ${product} | Chuyển đổi`, account_id: a?.account_id ?? '', spend: cur === 'VND' ? String(part.ad_cost) : (part.ad_cost / FX[cur]).toFixed(2), currency: cur, amount: money(part.ad_cost) })
    }
  }
  rows.sort((a, b) => String(b.date).localeCompare(String(a.date)))
  const p = page(rows, query)
  return { rows: p.results, count: p.count, unassigned_ad_cost: '0' }
})
get('/api/v1/crm/reports/products/unknown/', ({ query }) => ({ team: teamParam(query), from: query.get('from'), to: query.get('to'), report: { count: 0, value: '0', gross: '0', ad_cost: '0' }, sales: { count: 0, amount: '0', groups: [], matches: true }, costs: { count: 0, amount: '0', groups: [], matches: true }, can_assign: true, products: PRODUCTS.map((name, i) => ({ uuid: `p${i + 1}`, name, version: 1 })) }))
post('/api/v1/crm/reports/products/aliases/', () => ({ detail: 'Đã gắn sản phẩm.' }))

// ---------------------------------------------------------------- CPQC trace (click a cost cell)
const CAMPAIGN_KIND = ['Chuyển đổi', 'Tin nhắn', 'Lead form', 'Retarget 7N']
get('/api/v1/crm/cpqc/trace/', ({ query }) => {
  const team = teamParam(query), date = query.get('date') || '', person = personOf(query.get('employee') || '')
  const accounts = teamAccounts(team).filter(a => !person || a.employee_uuid === person.uuid)
  const status = { expected: accounts.length, published: accounts.length, last_fetched_at: new Date(published - 40000).toISOString() }
  if (!person) return { calculation: null, count: 0, page: 1, issues: [], rows: [], can_refresh: true, source_status: status }
  const days = date ? [date] : daysBetween(monthBounds().from, today)
  const per = new Map<string, number>()
  for (const d of days) { const c = dayCell(person, d); if (c) for (const part of productSplit(person, d, c)) per.set(part.product, (per.get(part.product) ?? 0) + part.ad_cost) }
  const rows: Record<string, unknown>[] = []
  let i = 0
  for (const [product, cost] of per) {
    const r = rng(hash(`trace/${person.uuid}/${date}/${product}`)), n = 1 + Math.floor(r() * 2)
    let left = cost
    for (let k = 0; k < n; k++) {
      const part = k === n - 1 ? left : Math.round(cost * (0.5 + r() * 0.2)); left -= part
      const a = accounts[(i + k) % Math.max(1, accounts.length)], cur = a?.currency ?? 'VND', rate = FX[cur] ?? 1
      const spend = cur === 'VND' ? part : part / rate, leads = Math.max(1, Math.round(part / (70000 + r() * 30000)))
      rows.push({ account_id: a?.account_id ?? '', campaign_id: `2385${String(hash(product + k + i)).slice(0, 9)}`, name: `${person.ads_code} | ${product} | ${CAMPAIGN_KIND[(i + k) % 4]}`, currency: cur, spend: spend.toFixed(2), rate: String(rate), amount: money(part), website_leads: String(leads), cpa: (spend / leads).toFixed(2), snapshot: uid(), fetched_at: new Date(published - 40000).toISOString() })
    }
    i++
  }
  const total = rows.reduce((s, x) => s + Number(x.amount), 0) + days.reduce((s, d) => s + manualFor(person.uuid, d), 0)
  return { calculation: { ad_cost: money(total), policy_uuid: 'policy-demo', cost_complete: true }, count: rows.length, page: 1, currencies: [...new Set(rows.map(x => String(x.currency)))], issues: [], rows, can_refresh: true, source_status: status }
})
const REFRESH = new Map<string, { uuid: string; started: number; expected: number }>()
const refreshKey = (team: unknown, employee: unknown, date: unknown) => `${team}/${employee}/${date}`
get('/api/v1/crm/cpqc/refresh/', ({ query }) => {
  const r = REFRESH.get(refreshKey(query.get('team'), query.get('employee'), query.get('date'))); if (!r) return {}
  const n = Math.min(r.expected, Math.floor((Date.now() - r.started) / 1500))
  return { uuid: r.uuid, status: n >= r.expected ? 'complete' : 'collecting', published: n, expected: r.expected, checked: n, error: '', retry_at: null, known_only: true }
})
post('/api/v1/crm/cpqc/refresh/', ({ body }) => {
  const team = String(body?.team || '').split(':')[0]
  const expected = Math.max(1, teamAccounts(team).filter(a => a.employee_uuid === body?.employee).length)
  const r = { uuid: uid(), started: Date.now(), expected }; REFRESH.set(refreshKey(body?.team, body?.employee, body?.date), r)
  return { uuid: r.uuid, status: 'collecting', published: 0, expected, checked: 0, error: '', retry_at: null, known_only: true }
})
get('/api/v1/crm/cpqc/policies/', ({ query }) => ({ accounts: teamAccounts(teamParam(query)).filter(a => a.platform === 'facebook').map(a => ({ account_id: a.account_id, name: a.name, currency: a.currency, timezone: 'Asia/Ho_Chi_Minh' })) }))
post('/api/v1/crm/cpqc/policies/', ({ body }) => {
  const t = teamTotals(String(body?.team || ''), body?.from || monthBounds().from, body?.to || today)
  const m = cellOut(t)
  return { uuid: uid(), before: m, after: m, sheet: m, issues: [], people: reportPeople(String(body?.team || '')).map(p => ({ name: p.name, employee_code: p.code, sheet_ad_cost: null, difference: '0.00', ...m })) }
})
post('/api/v1/crm/cpqc/policies/:uuid/commit/', () => ({ detail: 'Đã áp dụng quy tắc.' }))

// ---------------------------------------------------------------- month side: target, %ADS, exchange rates
const FXSTORE = new Map<string, { rate: string; usd_rate: string; rates: Record<string, string>; version: number }>()
const TARGETS = new Map<string, { target: string | null; ads_percent: string | null; version: number }>()
const fxOf = (team: string, month: string) => {
  const key = `${team}/${month}`
  if (!FXSTORE.has(key)) { const cur = teamCurrency(team); FXSTORE.set(key, { rate: '', usd_rate: String(FX.USD), rates: cur === 'VND' ? {} : { [cur]: String(FX[cur]) }, version: 1 }) }
  const v = FXSTORE.get(key)!, cur = teamCurrency(team)
  return { rate: v.rate || undefined, usd_rate: v.usd_rate, usd_default: false, rates: v.rates, version: v.version, can_edit: true, currencies: cur === 'VND' ? ['VND', 'USD'] : [cur, 'USD'] }
}
const TARGET_DEFAULT: Record<string, number> = { VND: 3.2e9, THB: 1.8e9, MYR: 1.4e9 }
const targetOf = (team: string, month: string) => {
  const key = `${team}/${month}`
  if (!TARGETS.has(key)) TARGETS.set(key, { target: String(TARGET_DEFAULT[teamCurrency(team)] ?? 2e9), ads_percent: '28', version: 1 })
  return { ...TARGETS.get(key)!, can_edit: true }
}
get('/api/v1/crm/reports/sales-fx/', ({ query }) => fxOf(teamParam(query), query.get('month') || today.slice(0, 7)))
put('/api/v1/crm/reports/sales-fx/', ({ body }) => {
  const team = String(body?.team || ''), month = String(body?.month || today.slice(0, 7))
  fxOf(team, month); const v = FXSTORE.get(`${team}/${month}`)!
  if (body?.rate) v.rate = String(body.rate)
  if (body?.usd_rate) v.usd_rate = String(body.usd_rate)
  if (body?.rates) Object.assign(v.rates, body.rates)
  v.version++
  return fxOf(team, month)
})
get('/api/v1/crm/reports/sales-target/', ({ query }) => targetOf(teamParam(query), query.get('month') || today.slice(0, 7)))
put('/api/v1/crm/reports/sales-target/', ({ body }) => {
  const team = String(body?.team || ''), month = String(body?.month || today.slice(0, 7))
  targetOf(team, month); const v = TARGETS.get(`${team}/${month}`)!
  v.target = String(body?.target ?? v.target); v.ads_percent = String(body?.ads_percent ?? v.ads_percent); v.version++
  return targetOf(team, month)
})

// ---------------------------------------------------------------- tabs added by hand (ADR-0122)
const TABS: { tab_uuid: string; kind: 'employee'; value: string; team_uuid: string; uuid: string; tab_label: string; name: string; code: string }[] = []
const tabsPayload = (team: string, added?: string) => ({
  tabs: TABS.filter(t => t.team_uuid === team), can_edit: true, added,
  candidates: { people: PEOPLE.filter(p => p.team_uuid === team && p.rank === 'leader').map(p => ({ uuid: p.uuid, name: p.name, code: p.code, job_title: 'Leader', rank: p.rank, has_tab: TABS.some(t => t.uuid === p.uuid) })) },
})
get('/api/v1/crm/report-tabs/', ({ query }) => tabsPayload(teamParam(query)))
post('/api/v1/crm/report-tabs/', ({ body }) => {
  const team = String(body?.team || ''), p = personOf(String(body?.value || ''))
  if (!p) throw new HttpError(400, 'Chọn một nhân sự.')
  if (!TABS.some(t => t.uuid === p.uuid && t.team_uuid === team)) TABS.push({ tab_uuid: uid(), kind: 'employee', value: p.uuid, team_uuid: team, uuid: p.uuid, tab_label: p.ads_code ?? p.code, name: p.name, code: p.code })
  return tabsPayload(team, p.uuid)
})
del('/api/v1/crm/report-tabs/:id/', ({ params }) => {
  const i = TABS.findIndex(t => t.tab_uuid === params.id), team = TABS[i]?.team_uuid ?? ''
  if (i >= 0) TABS.splice(i, 1)
  return tabsPayload(team)
})

// ---------------------------------------------------------------- Quảng cáo: typed cost rows (ADR-0112)
get('/api/v1/crm/ads/manual-costs/', ({ query }) => ({
  can_add: true, level: 'manage', notes: ['AGENCY', 'TIKTOK', 'KOL', 'KHÁC'], currencies: ['VND', 'USD', 'THB', 'MYR'],
  people: reportPeople(teamParam(query)).map(p => ({ uuid: p.uuid, code: p.ads_code ?? p.code, name: p.name })),
}))
function manualFromBody(body: any, m: Partial<Manual> = {}): Manual {
  if (!body?.date || !body?.product || !body?.employee_uuid) throw new HttpError(400, 'Điền đủ ngày, sản phẩm và nhân sự.')
  if (!(Number(body.amount) > 0)) throw new HttpError(400, 'Số tiền phải lớn hơn 0.')
  return { uuid: m.uuid ?? uid(), version: (m.version ?? 0) + 1, team: String(body.team || m.team), date: body.date, product: body.product, employee_uuid: body.employee_uuid, amount: String(body.amount), currency: body.currency || 'VND', account_label: body.account_label || '', note: body.note || 'AGENCY', created_by: m.created_by ?? ME.uuid }
}
post('/api/v1/crm/ads/manual-costs/', ({ body }) => { const m = manualFromBody(body); MANUAL.push(m); reportVersion++; return { uuid: m.uuid, version: m.version } })
patch('/api/v1/crm/ads/manual-costs/:uuid/', ({ params, body }) => {
  const i = MANUAL.findIndex(m => m.uuid === params.uuid); if (i < 0) throw new HttpError(404, 'Không tìm thấy dòng.')
  MANUAL[i] = manualFromBody(body, MANUAL[i]); reportVersion++; return { uuid: MANUAL[i].uuid, version: MANUAL[i].version }
})
del('/api/v1/crm/ads/manual-costs/:uuid/', ({ params }) => { const i = MANUAL.findIndex(m => m.uuid === params.uuid); if (i >= 0) MANUAL.splice(i, 1); reportVersion++ })

// ---------------------------------------------------------------- monthly performance (Tổng kết hiệu suất)
const CONFIRMED = new Map<string, { target: string | null; version: number; confirmed_at: string | null }>()
function performanceRows(team: string, month: string) {
  const { from, to } = monthBounds(month)
  return PEOPLE.filter(p => p.team_uuid === team).map(p => {
    const t = zero(); for (const d of daysBetween(from, to)) { const c = personDay(p, d); if (c) add(t, c) }
    const key = `${p.uuid}_${month}`, saved = CONFIRMED.get(key)
    const target = saved?.target ?? (p.ads_code ? String(Math.round(t.value * 1.15 / 1e6) * 1e6) : null)
    const clearance = Math.round(t.value * 0.08)
    return {
      uuid: key, version: saved?.version ?? 1, employee_uuid: p.uuid, employee_name: p.name, employee_code: p.code,
      personal_sales: money(t.value), clearance_target: target ? money(Number(target) * 0.1) : null, clearance_sales: money(clearance), clearance_profit: money(clearance * 0.22), clearance_cost: money(clearance * 0.78),
      completion: target && Number(target) ? (clearance / (Number(target) * 0.1) * 100).toFixed(1) : null, rank: null as number | null,
      confirmed: !!saved?.confirmed_at || p.rank === 'leader', confirmed_at: saved?.confirmed_at ?? (p.rank === 'leader' ? minutesAgo(60 * 26) : null), confirmed_name: ME.name,
      computed: { count: t.count, value: money(t.value), delivered_count: Math.round(t.count * 0.82), delivered_value: money(t.value * 0.82), ad_cost: money(t.ad_cost), returned_count: Math.round(t.count * 0.06), cancelled_count: Math.round(t.count * 0.05), delivered_rate: '82', returned_rate: '6', cancelled_rate: '5', cost_per_order: t.count ? money(t.ad_cost / t.count) : null },
      source: 'crm', history: [],
    }
  })
}
function performance(q: URLSearchParams) {
  const team = teamParam(q), month = q.get('month') || today.slice(0, 7), metric = q.get('metric') || 'personal_sales'
  const results = performanceRows(team, month)
  const val = (r: (typeof results)[number]) => Number((r as Record<string, unknown>)[metric] ?? 0)
  ;[...results].filter(r => val(r) > 0).sort((a, b) => val(b) - val(a)).forEach((r, i) => { r.rank = i + 1 })
  results.sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
  const sum = (k: 'count' | 'value' | 'delivered_value' | 'ad_cost') => results.reduce((s, r) => s + Number(r.computed[k]), 0)
  return { month, team_uuid: team, metric, results, computed_totals: { count: sum('count'), value: money(sum('value')), delivered_value: money(sum('delivered_value')), ad_cost: money(sum('ad_cost')) }, unassigned: null, definitions: 'Số CRM tự tính từ đơn đã ghi nhận và CPQC đọc tự động; chỉ để tham khảo khi Leader xác nhận tổng kết.' }
}
get('/api/v1/crm/performance/', ({ query }) => performance(query))
get('/api/v1/crm/performance/:id/', ({ params }) => {
  const [person, month] = params.id.split('_')
  const p = personOf(person); if (!p) throw new HttpError(404, 'Không tìm thấy.')
  return performanceRows(p.team_uuid!, month || today.slice(0, 7)).find(r => r.employee_uuid === person)
})
post('/api/v1/crm/targets/', ({ body }) => {
  const key = `${body?.employee_uuid}_${body?.month}`, old = CONFIRMED.get(key)
  CONFIRMED.set(key, { target: body?.target ?? null, version: (old?.version ?? 1) + 1, confirmed_at: new Date().toISOString() })
  const p = personOf(String(body?.employee_uuid)); return performanceRows(p?.team_uuid ?? '', String(body?.month)).find(r => r.employee_uuid === body?.employee_uuid)
})

// ---------------------------------------------------------------- Bảng xếp hạng Ads (Đánh giá & Đổi thưởng, Bảng tin)
get('/api/v1/crm/rewards-leaderboard/', ({ query }) => {
  const month = query.get('month') || today.slice(0, 7)
  const { from } = monthBounds(month), to = month === today.slice(0, 7) ? today : monthBounds(month).to
  const rows = PEOPLE.filter(p => p.ads_code && p.rank === 'staff').map(p => {
    const t = zero(); for (const d of daysBetween(from, to)) { const c = personDay(p, d); if (c) add(t, c) }
    const team = teamOf(p.team_uuid)!
    return { employee_uuid: p.uuid, employee_code: p.code, display_name: p.name, team_name: team.name, rank: 0, sales: money(t.value), ad_cost: money(t.ad_cost), profit: money(t.value - t.ad_cost), ratio: t.value ? (t.ad_cost / t.value * 100).toFixed(2) : null, complete: true, teams: [{ team_uuid: team.uuid, team_name: team.name, sales: money(t.value), ad_cost: money(t.ad_cost) }] }
  }).filter(r => Number(r.sales) > 0).sort((a, b) => Number(b.sales) - Number(a.sales))
  rows.forEach((r, i) => { r.rank = i + 1 })
  return { results: query.get('top') ? rows.slice(0, Number(query.get('top'))) : rows, month }
})

// ---------------------------------------------------------------- Đối soát COD (settlements)
type Settlement = { uuid: string; code: string; version: number; date: string; team_uuid: string; waybill: string; carrier: string; period: string; order_uuid: string | null; collected: number; shipping_fee: number; return_fee: number; storage_fee: number; other_fee: number; confirmed_at: string | null }
const SETTLEMENTS: Settlement[] = ORDERS.filter(o => o.waybill && o.currency === 'VND' && ['Giao thành công', 'Hoàn hàng'].includes(o.delivery)).slice(0, 90).map((o, i) => {
  const returned = o.delivery === 'Hoàn hàng', collected = returned ? 0 : o.value_vnd
  const paidDay = new Date(`${o.date}T12:00:00`); paidDay.setDate(paidDay.getDate() + 3)
  const day = paidDay > TODAY ? TODAY : paidDay
  return { uuid: `00000000-0000-4000-c000-${String(i + 1).padStart(12, '0')}`, code: `DS-${o.code}`, version: 1, date: iso(day), team_uuid: o.team_uuid, waybill: o.waybill, carrier: o.carrier, period: `Kỳ ${iso(day).slice(8)}/${iso(day).slice(5, 7)}`, order_uuid: o.uuid, collected, shipping_fee: 22000 + (i % 4) * 3000, return_fee: returned ? 15000 : 0, storage_fee: 0, other_fee: i % 11 === 0 ? 5000 : 0, confirmed_at: i % 5 !== 0 ? minutesAgo(60 * (i + 2)) : null }
})
function settlementOut(s: Settlement, detail = false) {
  const o = ORDERS.find(x => x.uuid === s.order_uuid), team = teamOf(s.team_uuid)
  const fees = s.shipping_fee + s.return_fee + s.storage_fee + s.other_fee, received = s.collected - fees
  return {
    uuid: s.uuid, code: s.code, version: s.version, date: s.date, team_uuid: s.team_uuid, team_name: team?.name,
    waybill: s.waybill, carrier: s.carrier, period: s.period, order_code: s.confirmed_at ? o?.code ?? null : null,
    collected: money(s.collected), shipping_fee: money(s.shipping_fee), storage_fee: money(s.storage_fee), return_fee: money(s.return_fee), other_fee: money(s.other_fee), received: money(received),
    status: s.confirmed_at ? (s.collected ? 'Đã khớp tự động' : 'Đã khớp · Hoàn hàng') : 'Cần kiểm tra', confirmed_at: s.confirmed_at, can_confirm: !s.confirmed_at,
    ...(detail ? {
      candidates: o ? [{ uuid: o.uuid, code: o.code, value: money(o.value_vnd), team_name: team?.name ?? '' }] : [],
      reconciliation: { status: s.confirmed_at ? 'Khớp' : 'Chờ xác nhận', cod_due: money(s.collected ? o?.value_vnd ?? 0 : 0), collected: money(s.collected), fees: money(fees), received: money(received), transfer_gap: '0.00', collection_gap: '0.00' },
      history: [{ action: 'import.create', created_at: minutesAgo(60 * 30), reason: `Tự đọc file đối soát ${s.carrier}`, before: {}, after: { waybill: s.waybill, received: money(received) } }, ...(s.confirmed_at ? [{ action: 'settlement.confirm', created_at: s.confirmed_at, reason: 'Khớp duy nhất theo mã vận đơn', before: {}, after: { order: o?.code } }] : [])],
    } : {}),
  }
}
get('/api/v1/crm/settlements/', ({ query }) => {
  const search = (query.get('search') || '').toLowerCase(), team = query.get('team'), status = query.get('status'), from = query.get('from'), to = query.get('to')
  let rows = SETTLEMENTS.filter(s => (!team || s.team_uuid === team) && (!status || (status === 'pending' ? !s.confirmed_at : !!s.confirmed_at)) && (!from || s.date >= from) && (!to || s.date <= to) && (!search || `${s.code} ${s.waybill}`.toLowerCase().includes(search)))
  rows = [...rows].sort((a, b) => query.get('ordering') === 'date' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date))
  const p = page(rows, query)
  return { count: p.count, page: Number(query.get('page') || 1), page_size: 50, results: p.results.map(s => settlementOut(s)) }
})
get('/api/v1/crm/settlements/:uuid/', ({ params }) => { const s = SETTLEMENTS.find(x => x.uuid === params.uuid); if (!s) throw new HttpError(404, 'Không tìm thấy.'); return settlementOut(s, true) })
post('/api/v1/crm/settlements/:uuid/confirm/', ({ params }) => {
  const s = SETTLEMENTS.find(x => x.uuid === params.uuid); if (!s) throw new HttpError(404, 'Không tìm thấy.')
  s.confirmed_at = new Date().toISOString(); s.version++
  return settlementOut(s, true)
})
get('/api/v1/crm/costs/', ({ query }) => ({ count: 0, page: Number(query.get('page') || 1), page_size: 50, results: [] }))

// ---------------------------------------------------------------- Excel import preview (CRMImport, Sheet metrics)
post('/api/v1/crm/imports/', ({ body }) => {
  const kind = String(body?.kind || 'settlements')
  return { uuid: uid(), kind, filename: typeof body?.file === 'object' && body.file?.name ? body.file.name : 'du-lieu.xlsx', version: 1, errors: [], changes: SETTLEMENTS.slice(0, 5).map(s => ({ code: s.code, action: 'create', before: {}, after: { waybill: s.waybill, received: money(s.collected - s.shipping_fee) } })), committed_at: null, result: { create: 5, update: 0, unchanged: 0 }, source_available: true, rows: [] }
})
post('/api/v1/crm/imports/:uuid/commit/', () => ({ result: { create: 5, update: 0, unchanged: 0 }, version: 2, committed_at: new Date().toISOString() }))
get('/api/v1/crm/imports/:uuid/', ({ params }) => ({ uuid: params.uuid, kind: 'sheet_metrics', filename: 'sheet.xlsx', version: 1, errors: [], rows: [], changes: [], committed_at: null, result: {}, source_available: true }))
