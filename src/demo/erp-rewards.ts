// Đánh giá & Đổi thưởng: sao, quà, đổi quà, hạn mức Team, bảng xếp hạng (Ads/Test), ghi nhận và đánh giá KPI tháng.
import type { LeaderboardRow, Recognition, RewardAudienceMember, StarLedgerEntry } from '../types'
import { HttpError, get, page, patch, post, uid } from './server'
import { ME, PEOPLE, TEAMS, rng, type DemoPerson } from './org'
import { ALL, HR, byName, hoursAgo, person, teamOfPerson, thisMonth } from './erp-base'

const N = byName
const now = () => new Date().toISOString()
const ads = PEOPLE.filter(p => p.ads_code)               // Leaders + Ads staff (13 people)
const teamShort = (p: DemoPerson) => teamOfPerson(p)?.replace(/^Team /, '') ?? null

// ---------------------------------------------------------------- stars
const ledger: StarLedgerEntry[] = []
function grant(to: DemoPerson, amount: number, reason: string, by: DemoPerson, h: number) {
  ledger.push({ uuid: uid(), employee: to.uuid, employee_name: to.name, amount, entry_type: 'grant', entry_type_label: 'Cấp sao', reason, actor_name: by.name, created_at: hoursAgo(h) })
}
const R = rng(7)
const reasons = ['Hoàn thành KPI tuần vượt 120%', 'Ra mã win mới', 'Hỗ trợ đồng đội onboarding', 'Tối ưu camp giảm CPA 15%', 'Video UGC đạt CTR cao nhất tuần', 'Đi làm đầy đủ, đúng giờ cả tháng', 'Báo cáo số liệu chính xác, đúng hạn']
for (const p of ALL.filter(x => x.rank !== 'ceo')) {
  const times = 1 + Math.floor(R() * 4)
  for (let i = 0; i < times; i++) {
    const leader = PEOPLE.find(x => x.rank === 'leader' && x.team_uuid === p.team_uuid && x.uuid !== p.uuid)
    grant(p, [5, 10, 10, 15, 20, 30][Math.floor(R() * 6)], reasons[Math.floor(R() * reasons.length)], leader ?? HR, 20 + R() * 600)
  }
}
grant(N('Ngô Phương Linh'), 50, 'Chiến binh tháng Team Việt Nam 2', N('Bùi Thanh Tâm'), 122)
grant(N('Cao Minh Đức'), 30, 'Team Malaysia cán mốc 1.000 đơn', N('Phan Hải Yến'), 28)
grant(N('Tạ Quỳnh Anh'), 30, 'Team Malaysia cán mốc 1.000 đơn', N('Phan Hải Yến'), 28)
grant(ME, 120, 'Sao thưởng ban lãnh đạo quý IV', HR, 300)
grant(ME, 60, 'Hoàn thành kế hoạch tháng 11', HR, 200)
const balanceOf = (uuid: string) => ledger.filter(l => l.employee === uuid).reduce((s, l) => s + l.amount, 0)

get('/api/v1/rewards/leaderboard/', (): LeaderboardRow[] => {
  const rows = ALL.filter(p => p.rank !== 'ceo').map(p => ({ p, stars: ledger.filter(l => l.employee === p.uuid && l.amount > 0 && Date.now() - new Date(l.created_at).getTime() < 31 * 864e5).reduce((s, l) => s + l.amount, 0) }))
    .filter(r => r.stars > 0).sort((a, b) => b.stars - a.stars)
  return rows.map((r, i) => ({ rank: i + 1, employee_uuid: r.p.uuid, display_name: r.p.name, employee_code: r.p.code, team_name: teamShort(r.p), stars: r.stars }))
})
get('/api/v1/rewards/stars/me/', () => ({ balance: balanceOf(ME.uuid) - held(), held: held(), ledger: ledger.filter(l => l.employee === ME.uuid).sort((a, b) => b.created_at.localeCompare(a.created_at)) }))
get('/api/v1/rewards/stars/history/', ({ query }) => page([...ledger].sort((a, b) => b.created_at.localeCompare(a.created_at)), query, 25))
post('/api/v1/rewards/stars/grant/', ({ body }) => {
  const p = person(body.employee_uuid)
  if (!p) throw new HttpError(400, 'Chọn nhân sự.')
  grant(p, Number(body.amount), body.reason, ME, 0)
  return ledger.at(-1)
})
get('/api/v1/rewards/audience-options/', (): RewardAudienceMember[] => ALL.filter(p => p.uuid !== ME.uuid).map(p => ({ uuid: p.uuid, employee_code: p.code, display_name: p.name, team_name: teamOfPerson(p) })))

// ---------------------------------------------------------------- gifts + redemptions
type Gift = { uuid: string; title: string; description: string; category: string; cost: number; stock: number; updated_at: string; active: boolean }
const gifts: Gift[] = [
  ['Voucher giảm giá đồ ăn', 'Ăn uống', 'Voucher 200.000đ dùng tại các chuỗi nhà hàng đối tác.', 40, 20],
  ['Đồ uống tự chọn', 'Ăn uống', 'Một ly đồ uống bất kỳ tại quán cà phê gần công ty.', 10, 50],
  ['Vé xem phim', 'Giải trí', '2 vé xem phim 2D cuối tuần.', 25, 30],
  ['Một ngày nghỉ', 'Nghỉ ngơi', 'Một ngày nghỉ có lương, thống nhất lịch với Leader.', 120, 10],
  ['Sách tự chọn', 'Học tập', 'Một cuốn sách giá đến 250.000đ.', 30, 25],
  ['Tai nghe', 'Thiết bị', 'Tai nghe bluetooth chống ồn.', 150, 5],
  ['Khóa học chuyên môn', 'Học tập', 'Hỗ trợ 1 khoá học online về marketing đến 1.500.000đ.', 200, 6],
  ['Chuyến đi du lịch', 'Du lịch', 'Hỗ trợ chuyến du lịch 2 ngày 1 đêm cho 2 người.', 500, 2],
].map(([title, category, description, cost, stock]) => ({ uuid: uid(), title: title as string, category: category as string, description: description as string, cost: cost as number, stock: stock as number, updated_at: hoursAgo(300), active: true }))
gifts.push({ uuid: uid(), title: 'Bàn phím', category: 'Thiết bị', description: 'Bàn phím cơ không dây (tạm hết hàng).', cost: 180, stock: 0, updated_at: hoursAgo(200), active: false })
type Red = { uuid: string; employee: string; employee_name: string; gift_title: string; cost: number; status: string; status_label: string; note: string; created_at: string }
const LABEL: Record<string, string> = { pending: 'Chờ duyệt', approved: 'Đã duyệt · chờ trao', fulfilled: 'Đã trao', rejected: 'Từ chối', cancelled: 'Đã huỷ' }
const reds: Red[] = ([
  ['Ngô Phương Linh', 'Vé xem phim', 'pending', 5], ['Cao Minh Đức', 'Voucher giảm giá đồ ăn', 'pending', 20], ['Võ Thị Mai', 'Sách tự chọn', 'approved', 50],
  ['Lý Bảo Ngọc', 'Đồ uống tự chọn', 'fulfilled', 140], ['Đặng Quốc Bảo', 'Vé xem phim', 'fulfilled', 300], ['Trần Hoàng Nam', 'Đồ uống tự chọn', 'pending', 3],
] as const).map(([who, gift, status, h]) => { const p = N(who); const g = gifts.find(x => x.title === gift)!; return { uuid: uid(), employee: p.uuid, employee_name: p.name, gift_title: g.title, cost: g.cost, status, status_label: LABEL[status], note: '', created_at: hoursAgo(h) } })
const held = () => reds.filter(r => r.employee === ME.uuid && r.status === 'pending').reduce((s, r) => s + r.cost, 0)

get('/api/v1/rewards/gifts/', () => gifts)
post('/api/v1/rewards/gifts/', ({ body }) => { const g: Gift = { uuid: uid(), title: body.title, description: body.description ?? '', category: body.category ?? 'Khác', cost: Number(body.cost), stock: Number(body.stock), active: !!body.active, updated_at: now() }; gifts.push(g); return g })
patch('/api/v1/rewards/gifts/:uuid/', ({ params, body }) => { const g = gifts.find(x => x.uuid === params.uuid)!; const { updated_at: _u, ...rest } = body; Object.assign(g, rest, { updated_at: now() }); return g })
get('/api/v1/rewards/redemptions/', ({ query }) => page([...reds].sort((a, b) => b.created_at.localeCompare(a.created_at)), query))
post('/api/v1/rewards/redemptions/', ({ body }) => {
  const g = gifts.find(x => x.uuid === body.gift_uuid)
  if (!g) throw new HttpError(404, 'Không tìm thấy quà.')
  if (balanceOf(ME.uuid) - held() < g.cost) throw new HttpError(400, 'Không đủ sao để đổi quà này.')
  const r: Red = { uuid: uid(), employee: ME.uuid, employee_name: ME.name, gift_title: g.title, cost: g.cost, status: 'pending', status_label: LABEL.pending, note: '', created_at: now() }
  reds.push(r); g.stock = Math.max(0, g.stock - 1); return r
})
post('/api/v1/rewards/redemptions/:uuid/decision/', ({ params, body }) => {
  const r = reds.find(x => x.uuid === params.uuid)!
  const next = body.action === 'approve' ? 'approved' : body.action === 'fulfill' ? 'fulfilled' : body.action === 'cancel' ? 'cancelled' : 'rejected'
  if (next === 'fulfilled') { const p = person(r.employee); if (p) ledger.push({ uuid: uid(), employee: p.uuid, employee_name: p.name, amount: -r.cost, entry_type: 'adjustment', entry_type_label: 'Đổi quà', reason: r.gift_title, actor_name: ME.name, created_at: now() }) }
  Object.assign(r, { status: next, status_label: LABEL[next], note: body.note ?? '' }); return r
})
const allowances = TEAMS.map((t, i) => ({ team_uuid: t.uuid, team_name: t.name, month: thisMonth(), limit: [300, 250, 200, 200][i], used: [185, 120, 95, 140][i] }))
get('/api/v1/rewards/allowances/', () => ({ teams: TEAMS.map(t => ({ uuid: t.uuid, name: t.name })), allowances }))
post('/api/v1/rewards/allowances/', ({ body }) => {
  const t = TEAMS.find(x => x.uuid === body.team_uuid)
  if (!t) throw new HttpError(400, 'Chọn Team.')
  const row = allowances.find(a => a.team_uuid === t.uuid && a.month === body.month)
  if (row) row.limit = Number(body.limit); else allowances.push({ team_uuid: t.uuid, team_name: t.name, month: body.month, limit: Number(body.limit), used: 0 })
  return { ok: true }
})

// ---------------------------------------------------------------- recognitions
const recognitions: Recognition[] = ([
  ['Phan Hải Yến', ['Cao Minh Đức', 'Tạ Quỳnh Anh'], 'Tinh thần đồng đội', 'Bám camp xuyên cuối tuần để Team Malaysia cán mốc 1.000 đơn sớm 5 ngày.', 28],
  ['Bùi Thanh Tâm', ['Ngô Phương Linh'], 'Chiến binh tháng', 'Doanh số cá nhân cao nhất Team và tỷ lệ hoàn đơn thấp nhất.', 122],
  ['Nguyễn Đức Long', ['Võ Thị Mai', 'Đặng Quốc Bảo'], 'Tối ưu hiệu quả', 'Giảm %CPQC xuống 24,6%, thấp nhất từ đầu quý.', 6],
  ['Trịnh Văn Khoa', ['Lý Bảo Ngọc'], 'Sáng tạo', 'Mẫu landing bảng so sánh giá giúp tỷ lệ chốt tăng lên 12,5%.', 74],
  ['Lê Thu Hà', ['Kiều Anh Thư'], 'Hỗ trợ đồng nghiệp', 'Tổ chức onboarding chu đáo cho nhân sự mới.', 200],
  ['Bùi Thanh Tâm', ['Đỗ Khánh Vy'], 'Chia sẻ kiến thức', 'Chia sẻ mẫu kịch bản UGC cho cả Team.', 30],
] as const).map(([from, to, category, message, h]) => { const s = N(from); const r = to.map(n => N(n)); return { uuid: uid(), sender: s.uuid, sender_name: s.name, sender_code: s.code, recipients: r.map(p => p.uuid), recipient_names: r.map(p => p.name), category, message, created_at: hoursAgo(h) } })
get('/api/v1/rewards/recognitions/', ({ query }) => {
  const who = query.get('employee_uuid'), month = query.get('month')
  return page(recognitions.filter(r => (!who || r.recipients.includes(who)) && (!month || r.created_at.slice(0, 7) === month)).sort((a, b) => b.created_at.localeCompare(a.created_at)), query)
})
post('/api/v1/rewards/recognitions/', ({ body }) => {
  const r = (body.recipient_uuids as string[]).map(id => person(id)).filter((p): p is DemoPerson => !!p)
  const row: Recognition = { uuid: uid(), sender: ME.uuid, sender_name: ME.name, sender_code: ME.code, recipients: r.map(p => p.uuid), recipient_names: r.map(p => p.name), category: body.category, message: body.message, created_at: now() }
  recognitions.push(row); return row
})

// ---------------------------------------------------------------- rankings (Ads revenue + Test wins)
function adsRanking(month: string) {
  const r = rng(Number(month.replace('-', '')))
  const rows = ads.map(p => {
    const lead = p.rank === 'leader'
    const sales = Math.round((lead ? 380 : 220 + r() * 420) * 1e6 / 1e5) * 1e5
    const cost = Math.round(sales * (0.21 + r() * 0.12) / 1e5) * 1e5
    const t = TEAMS.find(x => x.uuid === p.team_uuid)!
    return { employee_uuid: p.uuid, employee_code: p.code, display_name: p.name, rank: 0 as number | null, sales: String(sales), ad_cost: String(cost), profit: String(sales - cost), ratio: String(Math.round(cost / sales * 10000) / 100), complete: month < thisMonth(), teams: [{ team_uuid: t.uuid, team_name: t.name, sales: String(sales), ad_cost: String(cost) }] }
  }).sort((a, b) => Number(b.sales) - Number(a.sales))
  rows.forEach((row, i) => { row.rank = i + 1 })
  return { results: rows }
}
function testRanking(month: string) {
  const r = rng(Number(month.replace('-', '')) + 3)
  const testers = ads.filter(p => p.rank !== 'leader')
  const rows = testers.map(p => { const wins = Math.floor(r() * 7); const t = TEAMS.find(x => x.uuid === p.team_uuid)!; return { employee_uuid: p.uuid, employee_code: p.code, display_name: p.name, rank: 0, win_count: wins, teams: [{ team_uuid: t.uuid, team_name: t.name, win_count: wins }] } })
    .filter(x => x.win_count > 0).sort((a, b) => b.win_count - a.win_count)
  rows.forEach((row, i) => { row.rank = i + 1 })
  return { results: rows, configured: true, pending_count: 2, total_wins: rows.reduce((s, x) => s + x.win_count, 0), updated_at: hoursAgo(1) }
}
get('/api/v1/rewards/ranking-snapshot/', ({ query }) => {
  const month = query.get('month') ?? thisMonth()
  return { data: query.get('kind') === 'test' ? testRanking(month) : adsRanking(month), updated_at: hoursAgo(0.5), revision: 1, pending: false, stale: false }
})
get('/api/v1/rewards/test-leaderboard/', ({ query }) => testRanking(query.get('month') ?? thisMonth()))

// ---------------------------------------------------------------- performance (Đánh giá nhân sự)
type KPI = { title: string; description: string; weight: string; completion: string | null; comment: string }
type Review = { uuid: string; employee: string; employee_name: string; employee_code: string; team_name: string; leader_name: string; month: string; status: string; status_label: string; total_score: string | null; leader_comment: string; employee_feedback: string; version: number; kpis: KPI[]; can_edit: boolean; can_reopen: boolean; can_acknowledge: boolean; revisions: unknown[] }
const STATUS: Record<string, string> = { draft: 'Bản nháp', finalized: 'Đã chốt', acknowledged: 'Nhân sự đã xác nhận' }
const score = (kpis: KPI[]) => { const w = kpis.reduce((s, k) => s + Number(k.weight || 0), 0); if (!w || kpis.some(k => k.completion === null)) return null; return (kpis.reduce((s, k) => s + Number(k.weight) * Number(k.completion), 0) / w).toFixed(1) }
const reviews: Review[] = []
function monthOffset(k: number) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + k); return d.toLocaleDateString('sv-SE').slice(0, 7) }
const kpiSet = (p: DemoPerson, r: () => number, done: boolean): KPI[] => [
  { title: 'Doanh số cá nhân', description: 'Theo báo cáo CRM, đã trừ đơn hoàn', weight: '50', completion: done ? String(Math.round(80 + r() * 40)) : null, comment: done ? 'Vượt mục tiêu tuần 2 và 3.' : '' },
  { title: '%CPQC dưới 28%', description: 'Chi phí quảng cáo / doanh số', weight: '30', completion: done ? String(Math.round(70 + r() * 35)) : null, comment: '' },
  { title: p.rank === 'leader' ? 'Phát triển đội ngũ' : 'Ra mã test mới', description: '', weight: '20', completion: done ? String(Math.round(60 + r() * 50)) : null, comment: '' },
]
for (const p of ads.concat(N('Lê Thu Hà'), N('Kiều Anh Thư'))) {
  const r = rng(p.code.charCodeAt(5) * 31)
  const leader = PEOPLE.find(x => x.rank === 'leader' && x.team_uuid === p.team_uuid && x.uuid !== p.uuid) ?? ME
  for (const k of [-2, -1, 0]) {
    if (k === 0 && r() < 0.35) continue
    const status = k < 0 ? 'acknowledged' : r() < 0.5 ? 'finalized' : 'draft'
    const kpis = kpiSet(p, r, k < 0 || status !== 'draft' || r() < 0.5)
    reviews.push({ uuid: uid(), employee: p.uuid, employee_name: p.name, employee_code: p.code, team_name: teamOfPerson(p) ?? '', leader_name: leader.name, month: monthOffset(k), status, status_label: STATUS[status], total_score: score(kpis),
      leader_comment: status === 'draft' ? '' : 'Hoàn thành tốt, cần duy trì nhịp test mã mới.', employee_feedback: status === 'acknowledged' ? 'Em cảm ơn anh/chị, tháng sau em sẽ cải thiện %CPQC.' : '', version: 1, kpis,
      can_edit: status === 'draft', can_reopen: status !== 'draft', can_acknowledge: false, revisions: [] })
  }
}
const findReview = (uuid: string) => reviews.find(r => r.uuid === uuid) ?? (() => { throw new HttpError(404, 'Không tìm thấy phiếu.') })()
get('/api/v1/performance/reviews/', ({ query }) => {
  const month = query.get('month'), who = query.get('employee_uuid')
  return page(reviews.filter(r => (!month || r.month === month) && (!who || r.employee === who)).sort((a, b) => b.month.localeCompare(a.month) || a.employee_name.localeCompare(b.employee_name, 'vi')), query, 100)
})
get('/api/v1/performance/options/', () => ALL.filter(p => p.uuid !== ME.uuid).map(p => ({ uuid: p.uuid, display_name: p.name, employee_code: p.code, team_name: teamOfPerson(p) ?? '' })))
get('/api/v1/performance/context/', ({ query }) => { const p = person(query.get('employee_uuid') ?? ''); return p ? [
  { uuid: uid(), title: 'Tối ưu camp mã chủ lực', due_at: hoursAgo(-48), progress: 60, status: 'in_progress' },
  { uuid: uid(), title: 'Báo cáo số liệu tuần', due_at: hoursAgo(72), progress: 100, status: 'completed' },
] : [] })
get('/api/v1/performance/reviews/kpi-source/', ({ query }) => {
  const prev = reviews.filter(r => r.employee === query.get('employee_uuid') && r.month < (query.get('month') ?? thisMonth())).sort((a, b) => b.month.localeCompare(a.month))[0]
  return { month: prev?.month ?? monthOffset(-1), kpis: (prev?.kpis ?? []).map(k => ({ ...k, completion: null, comment: '' })) }
})
post('/api/v1/performance/reviews/', ({ body }) => {
  const p = person(body.employee_uuid)!
  const r: Review = { uuid: uid(), employee: p.uuid, employee_name: p.name, employee_code: p.code, team_name: teamOfPerson(p) ?? '', leader_name: ME.name, month: body.month, status: 'draft', status_label: STATUS.draft, total_score: null, leader_comment: '', employee_feedback: '', version: 1, kpis: [], can_edit: true, can_reopen: false, can_acknowledge: false, revisions: [] }
  reviews.push(r); return r
})
patch('/api/v1/performance/reviews/:uuid/', ({ params, body }) => { const r = findReview(params.uuid); r.kpis = body.kpis ?? r.kpis; r.leader_comment = body.leader_comment ?? r.leader_comment; r.total_score = score(r.kpis); r.version += 1; return r })
post('/api/v1/performance/reviews/:uuid/finalize/', ({ params }) => { const r = findReview(params.uuid); Object.assign(r, { status: 'finalized', status_label: STATUS.finalized, can_edit: false, can_reopen: true, version: r.version + 1 }); return r })
post('/api/v1/performance/reviews/:uuid/reopen/', ({ params, body }) => { const r = findReview(params.uuid); r.revisions = [...r.revisions, { uuid: uid(), event: 'reopen', reason: body.reason ?? '', snapshot: { total_score: r.total_score, leader_comment: r.leader_comment, employee_feedback: r.employee_feedback, kpis: r.kpis }, created_at: now() }]; Object.assign(r, { status: 'draft', status_label: STATUS.draft, can_edit: true, can_reopen: false, version: r.version + 1 }); return r })
post('/api/v1/performance/reviews/:uuid/acknowledge/', ({ params, body }) => { const r = findReview(params.uuid); Object.assign(r, { status: 'acknowledged', status_label: STATUS.acknowledged, employee_feedback: body.employee_feedback ?? '', can_acknowledge: false, version: r.version + 1 }); return r })

// Mốc KPI tháng (doanh số → thưởng)
const milestoneRows = () => {
  const ranking = adsRanking(thisMonth()).results
  return ads.filter(p => p.rank !== 'leader').map((p, i) => {
    const row = ranking.find(x => x.employee_uuid === p.uuid)!
    const target = [210, 300, 130, 210, 300, 130, 210, 400, 300][i % 9] * 1e6
    const actual = Number(row.sales) - Number(row.ad_cost)
    const status = ['approved', 'approved', 'pending', 'approved', 'none', 'approved', 'pending', 'approved', 'approved'][i % 9]
    return { uuid: status === 'none' ? null : `ms-${p.uuid}`, employee_uuid: p.uuid, employee_code: p.code, employee_name: p.name, team_name: teamOfPerson(p) ?? '', target: status === 'none' ? null : String(target), status, version: 1, note: '', reason: '',
      sales: row.sales, cpqc: row.ad_cost, actual: String(actual), rate: '3', bonus: status === 'approved' && actual >= target ? String(Math.round(actual * 0.03)) : null, provisional: true,
      met: status === 'approved' ? actual >= target : null, shortfall: status === 'approved' && actual < target ? String(target - actual) : null, can_decide: status === 'pending', updated_at: hoursAgo(30), approver: status === 'approved' ? leaderName(p) : null }
  })
}
const leaderName = (p: DemoPerson) => PEOPLE.find(x => x.rank === 'leader' && x.team_uuid === p.team_uuid)?.name ?? ME.name
const milestoneState = new Map<string, { status: string; reason: string }>()
get('/api/v1/performance/milestones/', () => ({ can_register: false, overview: milestoneRows().map(r => { const s = r.uuid ? milestoneState.get(r.uuid) : undefined; return s ? { ...r, ...s, can_decide: s.status === 'pending' } : r }) }))
patch('/api/v1/performance/milestones/', ({ body }) => { if (body.uuid) milestoneState.set(body.uuid, { status: body.action === 'return' ? 'returned' : 'approved', reason: body.reason ?? '' }); return { ok: true } })
post('/api/v1/performance/milestones/', () => ({ ok: true }))
