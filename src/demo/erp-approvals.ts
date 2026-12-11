// Yêu cầu chính thức (ADR-0093/0100/0104): Duyệt chủ trương, Đề nghị thanh toán, Trình ký — each request walks its
// approval path in memory, so approving in the demo moves it to the next step exactly like the real flow.
import type {
  ApprovalArchive, ApprovalCategory, ApprovalDecision, ApprovalFile, ApprovalFormOptions, ApprovalKind, ApprovalLevel, ApprovalLinked,
  ApprovalPositions, ApprovalQuote, ApprovalRequest, ApprovalRequestDetail, ApprovalResourceType, ApprovalRouteStep, ApprovalStatus,
} from '../types'
import { HttpError, del, get, patch, post, put, uid } from './server'
import { ME, type DemoPerson } from './org'
import {
  ALL, ASSISTANT, BUYER, CHIEF_ACC, GENERAL_ACC, PAY_ACC, PURCHASE_HEAD, TREASURER, byName, dayFromToday, leaderOfPerson, person, ref, teamOfPerson,
} from './erp-base'

type Flow = 'purchase' | 'payment' | 'legacy'
const FLOWS: Record<Flow, [string, string][]> = {
  legacy: [['leader', 'Leader xác nhận'], ['treasurer', 'Thủ quỹ kiểm tra'], ['ceo', 'CEO đồng ý'], ['chief', 'Kế toán trưởng duyệt cuối']],
  purchase: [['leader', 'Leader nhận xét'], ['buyer', 'Bộ phận mua gửi báo giá'], ['leader_quote', 'Leader xác nhận báo giá'],
    ['purchase_head', 'Trưởng bộ phận mua xác nhận'], ['ceo', 'CEO duyệt chủ trương'], ['receive', 'Kế toán nhận, chuẩn bị nguồn tiền']],
  payment: [['leader', 'Leader bộ phận'], ['purchase_head', 'Trưởng bộ phận mua xác nhận'], ['payment_acc', 'Kế toán thanh toán kiểm chứng từ'],
    ['general_acc', 'Kế toán tổng hợp kiểm tra'], ['chief', 'Kế toán trưởng duyệt'], ['assistant', 'Trợ lý kiểm tra'],
    ['ceo', 'CEO duyệt thanh toán'], ['cashier', 'Thủ quỹ chi tiền'], ['lock', 'Kế toán trưởng khoá hoàn tất']],
}
const RETURNABLE: Record<Flow, Set<string>> = { legacy: new Set(['leader', 'treasurer', 'ceo', 'chief']), purchase: new Set(), payment: new Set(['leader', 'payment_acc']) }
const KIND_LABEL: Record<ApprovalKind, string> = { purchase: 'Duyệt chủ trương', payment: 'Đề nghị thanh toán', payment_request: 'Đề nghị chi tiền', payment_approval: 'Phê duyệt thanh toán', signature: 'Trình ký', other: 'Khác' }
const STATUS_LABEL: Record<ApprovalStatus, string> = { in_review: 'Đang duyệt', rejected: 'Bị từ chối · chờ bổ sung', approved: 'Đã duyệt', cancelled: 'Đã huỷ', refused: 'Không duyệt' }
const flowOf = (kind: ApprovalKind): Flow => kind === 'purchase' ? 'purchase' : kind === 'payment' ? 'payment' : 'legacy'

// ---------------------------------------------------------------- settings
const categories: ApprovalCategory[] = [
  { uuid: uid(), name: 'Thiết bị văn phòng', buyer: ref(BUYER), is_active: true },
  { uuid: uid(), name: 'Văn phòng phẩm', buyer: ref(BUYER), is_active: true },
  { uuid: uid(), name: 'Nội thất', buyer: ref(PURCHASE_HEAD), is_active: true },
  { uuid: uid(), name: 'Phần mềm & tài khoản', buyer: ref(BUYER), is_active: true },
]
const resourceTypes: ApprovalResourceType[] = ['Tài khoản quảng cáo', 'Tên miền', 'Sim điện thoại', 'Hosting landing page'].map((name, i) => ({ uuid: uid(), code: `R${i + 1}`, name, is_active: true, sort: i }))
let positions = {
  treasurers: [TREASURER], payment_accountant: PAY_ACC as DemoPerson | null, chief_accountant: CHIEF_ACC as DemoPerson | null,
  assistants: [ASSISTANT], general_accountant: GENERAL_ACC as DemoPerson | null, purchase_head: PURCHASE_HEAD as DemoPerson | null,
}
let delegation: ApprovalPositions['delegation'] = null

// ---------------------------------------------------------------- requests
type R = {
  uuid: string; number: number; kind: ApprovalKind; requester: DemoPerson; content: string; amount: number | null; due_date: string | null; level: ApprovalLevel | null
  category: ApprovalCategory | null; parent: string | null; status: ApprovalStatus; current_step: number; round: number; rejected_step: number | null
  decisions: ApprovalDecision[]; quotes: ApprovalQuote[]; files: ApprovalFile[]; sent_at: string; closed_at: string | null; voucher_no: string
  version: number; step_started_at: string | null; handlers: Record<string, DemoPerson[]>
}
const store: R[] = []
let counter = 200

const skipsLeader = (r: Pick<R, 'requester'>) => r.requester.rank === 'leader' || r.requester.rank === 'ceo' || !leaderOfPerson(r.requester)
function actors(r: R, key: string): DemoPerson[] {
  if (r.handlers[key]?.length) return r.handlers[key]
  const leader = leaderOfPerson(r.requester)
  switch (key) {
    case 'leader': return leader ? [leader] : []
    case 'leader_quote': return skipsLeader(r) ? [r.requester] : leader ? [leader] : []
    case 'buyer': return [r.category?.buyer ? person(r.category.buyer.uuid) ?? BUYER : BUYER]
    case 'purchase_head': return positions.purchase_head ? [positions.purchase_head] : []
    case 'ceo': return [ME]
    case 'receive': case 'chief': case 'lock': return positions.chief_accountant ? [positions.chief_accountant] : []
    case 'payment_acc': return positions.payment_accountant ? [positions.payment_accountant] : []
    case 'general_acc': return positions.general_accountant ? [positions.general_accountant] : []
    case 'assistant': return positions.assistants
    case 'cashier': case 'treasurer': return positions.treasurers
    default: return []
  }
}
const steps = (r: R) => FLOWS[flowOf(r.kind)]
const keyAt = (r: R, i: number) => steps(r)[i]?.[0] ?? ''
const skipOf = (r: R, key: string) => key === 'leader' && skipsLeader(r) ? (r.requester.rank === 'leader' ? 'Người tạo là Leader của Team' : 'Người tạo không thuộc Team có Leader') : null

function decision(r: R, step: number, action: ApprovalDecision['action'], actor: DemoPerson | null, note: string, at: string): ApprovalDecision {
  return { round: r.round, step, step_label: steps(r)[step]?.[1] ?? 'Trình lại', action, via: 'direct', delegation_day: null, actor: actor ? ref(actor) : null, note, created_at: at }
}
/** Move past steps that are skipped (adds a skip line), then mark the step start. */
function settle(r: R, at = new Date().toISOString()) {
  while (r.current_step < steps(r).length && skipOf(r, keyAt(r, r.current_step))) {
    r.decisions.push(decision(r, r.current_step, 'skip', null, skipOf(r, keyAt(r, r.current_step))!, at))
    r.current_step += 1
  }
  if (r.current_step >= steps(r).length) { r.status = 'approved'; r.closed_at = at; r.step_started_at = null }
  else r.step_started_at = at
}

type Seed = {
  kind: ApprovalKind; by: string; content: string; amount?: number | null; due: number; level: ApprovalLevel; category?: number; parent?: number
  step: number; status?: ApprovalStatus; hours: number; quotes?: [string, string, number, boolean][]; files?: string[]; voucher?: string
  notes?: Record<number, string>; reject?: { step: number; note: string }
}
function seed(s: Seed): R {
  counter += 1
  const sent = Date.now() - s.hours * 3600e3
  const r: R = {
    uuid: uid(), number: counter, kind: s.kind, requester: byName(s.by), content: s.content, amount: s.amount ?? null, due_date: dayFromToday(s.due), level: s.level,
    category: s.category !== undefined ? categories[s.category] : null, parent: s.parent !== undefined ? store[s.parent].uuid : null,
    status: 'in_review', current_step: 0, round: 1, rejected_step: null, decisions: [], quotes: [], files: [], sent_at: new Date(sent).toISOString(),
    closed_at: null, voucher_no: s.voucher ?? '', version: 3, step_started_at: null, handlers: {},
  }
  r.quotes = (s.quotes ?? []).map(([vendor, description, price, chosen]) => ({ uuid: uid(), vendor, description, price, file: null, chosen }))
  r.files = (s.files ?? []).map(name => ({ uuid: uid(), name, size: 180_000 + name.length * 4000, content_type: name.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg', round: 1, download_url: '#', preview_url: null }))
  const target = s.status === 'approved' ? steps(r).length : s.reject ? s.reject.step : s.step
  // Spread the decisions between the send time and now.
  const gap = (Date.now() - sent) / (target + 1.5)
  for (let i = 0; i < target; i++) {
    const at = new Date(sent + gap * (i + 1)).toISOString()
    const key = keyAt(r, i)
    const skip = skipOf(r, key)
    if (skip) r.decisions.push(decision(r, i, 'skip', null, skip, at))
    else r.decisions.push(decision(r, i, 'approve', actors(r, key)[0], s.notes?.[i] ?? '', at))
  }
  r.current_step = target
  if (s.status === 'approved') { r.status = 'approved'; r.closed_at = r.decisions.at(-1)!.created_at }
  else if (s.reject) {
    r.status = 'rejected'; r.rejected_step = s.reject.step; r.closed_at = null
    r.decisions.push(decision(r, s.reject.step, 'reject', actors(r, keyAt(r, s.reject.step))[0], s.reject.note, new Date(sent + gap * (target + 1)).toISOString()))
  } else if (s.status === 'refused') { r.status = 'refused' }
  else r.step_started_at = new Date(sent + gap * (target + 0.5)).toISOString()
  store.push(r)
  return r
}

// Purchases (Duyệt chủ trương)
seed({ kind: 'purchase', by: 'Ngô Phương Linh', category: 2, content: 'Mua 6 ghế công thái học cho Team Việt Nam 2\nGhế hiện tại đã hỏng tay vịn, ngồi lâu đau lưng. Đề xuất mẫu có tựa đầu, lưới thoáng.', amount: 15_600_000, due: -6, level: 'medium', step: 6, status: 'approved', hours: 14 * 24,
  quotes: [['Nội thất Hoà Phát Demo', 'Ghế lưới GL-310 × 6', 15_600_000, true], ['Ergo Home', 'Ghế E-Pro × 6', 18_900_000, false]], notes: { 0: 'Cần thiết, ghế cũ đã hỏng 3 chiếc.' } })
seed({ kind: 'purchase', by: 'Lý Bảo Ngọc', category: 0, content: 'Mua 3 màn hình 27 inch cho Team Thái Lan\nPhục vụ dựng video và theo dõi camp song song, thay màn 22 inch đã cũ.', amount: 12_600_000, due: 4, level: 'high', step: 4, hours: 52,
  quotes: [['Phong Vũ Demo', 'Màn LG 27" IPS 2K × 3', 12_600_000, true], ['An Phát Demo', 'Màn Dell 27" 2K × 3', 14_850_000, false], ['GearVN Demo', 'Màn ViewSonic 27" × 3', 11_400_000, false]],
  notes: { 0: 'Đồng ý, team đang thiếu màn hình để dựng video.', 2: 'Chọn LG vì bảo hành 3 năm.' } })
seed({ kind: 'purchase', by: 'Đặng Quốc Bảo', category: 0, content: 'Mua 4 bàn phím cơ không dây cho Team Việt Nam 1', due: 9, level: 'low', step: 1, hours: 20,
  quotes: [['GearVN Demo', 'Keychron K8 × 4', 7_960_000, false]], notes: { 0: 'Ok, ưu tiên loại kết nối được 2 máy.' } })
seed({ kind: 'purchase', by: 'Kiều Anh Thư', category: 1, content: 'Văn phòng phẩm tháng 12 cho toàn công ty\nGiấy in, bút, sổ tay, băng keo, file hồ sơ theo danh sách đính kèm.', amount: 3_450_000, due: 2, level: 'medium', step: 3, hours: 30,
  quotes: [['Văn phòng phẩm Hồng Hà Demo', 'Combo VPP tháng 12', 3_450_000, true], ['Fahasa Demo', 'Combo VPP tháng 12', 3_890_000, false]], files: ['Danh-sach-VPP-T12.xlsx'] })
// Payments (Đề nghị thanh toán)
seed({ kind: 'payment', by: 'Nguyễn Đức Long', content: 'Thanh toán chi phí quảng cáo Facebook tuần 2 – Team Việt Nam 1\nNạp tiền cho 4 tài khoản quảng cáo đang chạy mã M2 và nồi chiên.', amount: 185_000_000, due: 1, level: 'high', step: 6, hours: 28,
  files: ['Hoa-don-Meta-tuan-2.pdf', 'Bang-ke-tai-khoan-QC.xlsx'], notes: { 2: 'Chứng từ khớp số tiền.', 4: 'Đồng ý chi.' } })
seed({ kind: 'payment', by: 'Phạm Minh Châu', content: 'Thanh toán tiền thuê kho hàng tháng 12\nKho Long Biên, hợp đồng số 12/2026-KHO.', amount: 42_000_000, due: 3, level: 'medium', step: 5, hours: 22, files: ['Hop-dong-thue-kho.pdf', 'De-nghi-thanh-toan-kho-T12.pdf'] })
seed({ kind: 'payment', by: 'Cao Minh Đức', content: 'Thanh toán phí vận chuyển COD Malaysia tháng 11', amount: 68_350_000, due: 5, level: 'medium', step: 2, hours: 9, files: ['Doi-soat-COD-MY-T11.xlsx'] })
seed({ kind: 'payment', by: 'Ngô Phương Linh', parent: 0, content: 'Thanh toán 6 ghế công thái học (theo chủ trương đã duyệt)', amount: 15_600_000, due: 0, level: 'medium', step: 7, hours: 70, files: ['Hoa-don-VAT-ghe.pdf'] })
seed({ kind: 'payment', by: 'Bùi Thanh Tâm', content: 'Thanh toán in ấn tờ rơi và standee sự kiện cuối năm', amount: 9_800_000, due: 6, level: 'low', step: 2, hours: 40, files: ['Bao-gia-in-an.jpg'], reject: { step: 2, note: 'Thiếu hoá đơn VAT, anh bổ sung giúp em nhé.' } })
seed({ kind: 'payment', by: 'Trịnh Văn Khoa', content: 'Thanh toán Google Ads tháng 11 – Team Thái Lan', amount: 96_400_000, due: -8, level: 'high', step: 9, status: 'approved', hours: 12 * 24, voucher: 'PC-118', files: ['Google-Ads-invoice-T11.pdf'] })
seed({ kind: 'payment', by: 'Phan Hải Yến', content: 'Thanh toán thuê KOC review sản phẩm – Team Malaysia', amount: 24_000_000, due: 2, level: 'high', step: 6, hours: 6, files: ['Hop-dong-KOC.pdf', 'Bien-ban-nghiem-thu.pdf'] })
// Trình ký
seed({ kind: 'signature', by: 'Lê Thu Hà', content: 'Trình ký hợp đồng thuê văn phòng năm 2027\nGia hạn hợp đồng tầng 5, giữ nguyên đơn giá, thêm 1 phòng họp nhỏ.', due: 3, level: 'high', step: 2, hours: 26, files: ['Hop-dong-thue-VP-2027.pdf'] })
seed({ kind: 'signature', by: 'Lê Thu Hà', content: 'Trình ký quy chế thưởng Tết 2027', due: -3, level: 'medium', step: 4, status: 'approved', hours: 8 * 24, files: ['Quy-che-thuong-Tet-2027.pdf'] })
seed({ kind: 'other', by: 'Kiều Anh Thư', content: 'Đề xuất tổ chức Year End Party ngày 27/12\nĐịa điểm: nhà hàng Sen Tây Hồ, dự kiến 30 người.', due: 7, level: 'medium', step: 2, hours: 4, files: ['Ke-hoach-YEP.pdf'] })

// ---------------------------------------------------------------- serialisers
const find = (uuid: string) => store.find(r => r.uuid === uuid) ?? (() => { throw new HttpError(404, 'Không tìm thấy yêu cầu.') })()
const code = (r: R) => `YC-${String(r.number).padStart(4, '0')}`
const title = (r: R) => r.content.trim().split('\n')[0] || KIND_LABEL[r.kind]
const linked = (r: R): ApprovalLinked => ({ uuid: r.uuid, code: code(r), title: title(r), amount: r.amount, status: r.status, status_label: STATUS_LABEL[r.status] })
const canDecide = (r: R) => r.status === 'in_review' && actors(r, keyAt(r, r.current_step)).some(p => p.uuid === ME.uuid)

function summary(r: R): ApprovalRequest {
  const parent = r.parent ? store.find(x => x.uuid === r.parent) : null
  return {
    uuid: r.uuid, code: code(r), title: title(r), kind: r.kind, kind_label: KIND_LABEL[r.kind], group: null, group_label: null, resource_type: null, quantity: null,
    amount: r.amount, due_date: r.due_date, level: r.level, content: r.content, requester: ref(r.requester), team_name: teamOfPerson(r.requester), status: r.status,
    status_label: STATUS_LABEL[r.status], current_step: r.current_step, category_name: r.category?.name ?? null, parent_code: parent ? code(parent) : null,
    step_key: r.status === 'in_review' ? keyAt(r, r.current_step) : '', step_label: r.status === 'in_review' ? steps(r)[r.current_step][1] : STATUS_LABEL[r.status],
    round: r.round, rejected_step: r.rejected_step, sent_at: r.sent_at, closed_at: r.closed_at, version: r.version, file_count: r.files.length,
  }
}
function detail(r: R): ApprovalRequestDetail {
  const flow = flowOf(r.kind)
  const key = keyAt(r, r.current_step)
  const decide = canDecide(r)
  const mine = r.requester.uuid === ME.uuid
  return {
    ...summary(r), files: r.files, decisions: r.decisions, actors: r.status === 'in_review' ? actors(r, key).map(ref) : [],
    can_decide: decide, can_resubmit: mine && r.status === 'rejected', can_cancel: mine && (r.status === 'in_review' || r.status === 'rejected'), can_delete: r.status !== 'in_review',
    my_decision: [...r.decisions].reverse().find(d => d.actor?.uuid === ME.uuid && d.round === r.round) ?? null, blocked_by_other_step: false,
    sla_used_minutes: r.step_started_at ? Math.round((Date.now() - new Date(r.step_started_at).getTime()) / 60000) : 0, sla_limit_minutes: 24 * 60, next_reminder_at: null,
    can_return: decide && RETURNABLE[flow].has(key), can_refuse: decide && flow === 'purchase' && (key === 'leader' || key === 'ceo'),
    can_add_quote: decide && key === 'buyer' && r.quotes.length < 3, can_pay: r.kind === 'purchase' && r.status === 'approved',
    step_labels: steps(r).map(([, label]) => label), step_actors: steps(r).map(([k]) => actors(r, k).map(ref)), step_skips: steps(r).map(([k]) => skipOf(r, k)),
    step_started_at: r.step_started_at, category: r.category, parent: r.parent ? linked(find(r.parent)) : null,
    payments: store.filter(x => x.parent === r.uuid).map(linked), quotes: r.quotes, max_quotes: 3, voucher_no: r.voucher_no,
  }
}
const ordered = () => [...store].sort((a, b) => b.sent_at.localeCompare(a.sent_at))
const todo = () => ordered().filter(r => canDecide(r) || (r.requester.uuid === ME.uuid && r.status === 'rejected'))

get('/api/v1/approvals/requests/', ({ query }) => {
  const scope = query.get('scope')
  const rows = scope === 'todo' ? todo() : scope === 'mine' ? ordered().filter(r => r.requester.uuid === ME.uuid) : ordered()
  return { count: rows.length, next: null, previous: null, results: rows.map(summary) }
})
get('/api/v1/approvals/requests/:uuid/', ({ params }) => detail(find(params.uuid)))
post('/api/v1/approvals/requests/', ({ body }) => {
  counter += 1
  const kind = (body.kind ?? 'other') as ApprovalKind
  const handlers: Record<string, DemoPerson[]> = {}
  if (kind === 'payment' && body.handlers) {
    try { for (const [row, ids] of Object.entries(JSON.parse(body.handlers) as Record<string, string[]>)) handlers[row] = ids.map(id => person(id)).filter((p): p is DemoPerson => !!p) } catch { /* keep defaults */ }
  }
  const file = body.files instanceof File ? body.files as File : null
  const r: R = {
    uuid: uid(), number: counter, kind, requester: ME, content: String(body.content ?? ''), amount: body.amount ? Number(body.amount) : null, due_date: body.due_date || null,
    level: body.level || null, category: categories.find(c => c.uuid === body.category) ?? null, parent: body.parent || null, status: 'in_review', current_step: 0, round: 1,
    rejected_step: null, decisions: [], quotes: [], files: file ? [{ uuid: uid(), name: file.name, size: file.size, content_type: file.type, round: 1, download_url: '#', preview_url: null }] : [],
    sent_at: new Date().toISOString(), closed_at: null, voucher_no: '', version: 1, step_started_at: null, handlers,
  }
  settle(r)
  store.push(r)
  return detail(r)
})
post('/api/v1/approvals/requests/:uuid/decide/', ({ params, body }) => {
  const r = find(params.uuid)
  if (!canDecide(r)) throw new HttpError(403, 'Chưa tới lượt bạn duyệt yêu cầu này.')
  const now = new Date().toISOString()
  const key = keyAt(r, r.current_step)
  r.version += 1
  if (body.decision === 'reject') { r.decisions.push(decision(r, r.current_step, 'reject', ME, body.note ?? '', now)); r.status = 'rejected'; r.rejected_step = r.current_step; return detail(r) }
  if (body.decision === 'refuse') { r.decisions.push(decision(r, r.current_step, 'refuse', ME, body.note ?? '', now)); r.status = 'refused'; r.closed_at = now; return detail(r) }
  if (key === 'leader_quote' && body.quote) { r.quotes.forEach(q => { q.chosen = q.uuid === body.quote }); r.amount = r.quotes.find(q => q.chosen)?.price ?? r.amount }
  if (key === 'cashier' && body.voucher_no) r.voucher_no = body.voucher_no
  r.decisions.push(decision(r, r.current_step, 'approve', ME, body.note ?? '', now))
  r.current_step += 1
  settle(r, now)
  return detail(r)
})
post('/api/v1/approvals/requests/:uuid/quotes/', ({ params, body }) => {
  const r = find(params.uuid)
  const file = body.file instanceof File ? body.file as File : null
  r.quotes.push({ uuid: uid(), vendor: body.vendor, description: body.description ?? '', price: Number(body.price), chosen: false, file: file ? { uuid: uid(), name: file.name, size: file.size, content_type: file.type, round: r.round, download_url: '#', preview_url: null } : null })
  r.version += 1
  return detail(r)
})
post('/api/v1/approvals/requests/:uuid/quotes/:quote/delete/', ({ params }) => { const r = find(params.uuid); r.quotes = r.quotes.filter(q => q.uuid !== params.quote); r.version += 1; return detail(r) })
post('/api/v1/approvals/requests/:uuid/resubmit/', ({ params, body }) => {
  const r = find(params.uuid)
  const now = new Date().toISOString()
  r.round += 1
  r.decisions.push({ ...decision(r, r.rejected_step ?? 0, 'resubmit', ME, body.note ?? '', now) })
  r.current_step = r.rejected_step ?? 0
  r.status = 'in_review'; r.rejected_step = null; r.version += 1
  settle(r, now)
  return detail(r)
})
post('/api/v1/approvals/requests/:uuid/cancel/', ({ params }) => { const r = find(params.uuid); r.status = 'cancelled'; r.closed_at = new Date().toISOString(); r.version += 1; return detail(r) })
post('/api/v1/approvals/requests/:uuid/delete/', ({ params }) => { const i = store.findIndex(r => r.uuid === params.uuid); if (i >= 0) store.splice(i, 1) })

get('/api/v1/approvals/form-options/', (): ApprovalFormOptions => {
  const draft = (kind: ApprovalKind): R => ({ kind, requester: ME, handlers: {}, category: null } as unknown as R)
  const route = (kind: ApprovalKind): ApprovalRouteStep[] => FLOWS[flowOf(kind)].map(([key, label], step) => ({ step, key, label, people: actors(draft(kind), key).map(ref), skipped: !!skipOf(draft(kind), key) }))
  const routes = Object.fromEntries((['purchase', 'payment', 'signature', 'other'] as ApprovalKind[]).map(k => [k, route(k)]))
  const row = (r: string, label: string, people: DemoPerson[], most = 1) => ({ row: r, label, skipped: false, most, people: people.map(ref) })
  return {
    resource_types: resourceTypes, route: routes.purchase, missing: [], routes, missing_by_kind: {}, categories: categories.filter(c => c.is_active),
    payable: store.filter(r => r.kind === 'purchase' && r.status === 'approved').map(linked), pending_lock: 0, team_name: null, stock_connected: false,
    can_view_archive: true, can_manage_settings: true, can_delegate: true, todo_count: todo().length, sees_others: true,
    missing_steps_by_kind: {}, stand_in_people: ALL.filter(p => p.uuid !== ME.uuid).map(ref),
    payment_rows: [row('purchase_head', 'Trưởng bộ phận mua', positions.purchase_head ? [positions.purchase_head] : []), row('payment_acc', 'Kế toán thanh toán', positions.payment_accountant ? [positions.payment_accountant] : []),
      row('general_acc', 'Kế toán tổng hợp', positions.general_accountant ? [positions.general_accountant] : []), row('chief', 'Kế toán trưởng', positions.chief_accountant ? [positions.chief_accountant] : []),
      row('assistant', 'Trợ lý', positions.assistants, 3), row('cashier', 'Thủ quỹ', positions.treasurers, 2)],
  }
})

get('/api/v1/approvals/archive/', ({ query }): ApprovalArchive => {
  const y = Number(query.get('year')), m = query.get('month') ? Number(query.get('month')) : null, d = query.get('day') ? Number(query.get('day')) : null
  const kind = query.get('kind'), status = query.get('status'), q = (query.get('q') ?? '').toLocaleLowerCase('vi')
  const inPeriod = (r: R) => { const s = new Date(r.sent_at); return s.getFullYear() === y && (m === null || s.getMonth() + 1 === m) && (d === null || s.getDate() === d) }
  const rows = ordered().filter(r => inPeriod(r) && (!kind || r.kind === kind) && (!status || r.status === status) && (!q || `${code(r)} ${title(r)} ${r.requester.name}`.toLocaleLowerCase('vi').includes(q)))
  const kinds = [...new Set(rows.map(r => r.kind))]
  const cal = new Map<number, { count: number; tone: 'ok' | 'open' | 'bad' }>()
  for (const r of ordered().filter(x => new Date(x.sent_at).getFullYear() === y && (m === null || new Date(x.sent_at).getMonth() + 1 === m))) {
    const s = new Date(r.sent_at); const k = m === null ? s.getMonth() + 1 : s.getDate()
    const prev = cal.get(k) ?? { count: 0, tone: 'ok' as const }
    cal.set(k, { count: prev.count + 1, tone: r.status === 'rejected' || r.status === 'refused' ? 'bad' : r.status === 'in_review' || prev.tone === 'open' ? 'open' : prev.tone })
  }
  return {
    summary: { by_kind: kinds.map(k => ({ kind: k, label: KIND_LABEL[k], count: rows.filter(r => r.kind === k).length, amount: rows.filter(r => r.kind === k).reduce((s, r) => s + (r.amount ?? 0), 0) || null })), by_group: [], resources: [], years: [new Date().getFullYear() - 1, new Date().getFullYear()] },
    calendar: [...cal].map(([key, v]) => ({ key, ...v })), results: rows.map(summary), truncated: false,
  }
})
get('/api/v1/approvals/archive/zip/', () => new Response('demo', { headers: { 'Content-Type': 'application/zip' } }))

// ---------------------------------------------------------------- settings endpoints
const positionsView = (): ApprovalPositions => ({
  treasurers: positions.treasurers.map(ref), payment_accountant: positions.payment_accountant && ref(positions.payment_accountant), chief_accountant: positions.chief_accountant && ref(positions.chief_accountant),
  assistants: positions.assistants.map(ref), general_accountant: positions.general_accountant && ref(positions.general_accountant), purchase_head: positions.purchase_head && ref(positions.purchase_head),
  ceo: [ref(ME)], candidates: ALL.filter(p => p.uuid !== ME.uuid).map(ref), accountant_candidates: ALL.filter(p => p.rank !== 'ceo' && (p.rank === 'accountant' || /Kế toán|Thủ quỹ/.test(p.title))).map(ref), delegation,
})
get('/api/v1/approvals/settings/positions/', positionsView)
put('/api/v1/approvals/settings/positions/', ({ body }) => {
  const one = (id: string | null) => id ? person(id) : null
  positions = { treasurers: (body.treasurers as string[] ?? []).map(person).filter((x): x is DemoPerson => !!x), payment_accountant: one(body.payment_accountant), chief_accountant: one(body.chief_accountant), assistants: (body.assistants as string[] ?? []).map(person).filter((x): x is DemoPerson => !!x), general_accountant: one(body.general_accountant), purchase_head: one(body.purchase_head) }
  return positionsView()
})
get('/api/v1/approvals/settings/categories/', () => categories)
post('/api/v1/approvals/settings/categories/', ({ body }) => { const c: ApprovalCategory = { uuid: uid(), name: body.name, buyer: body.buyer_uuid && person(body.buyer_uuid) ? ref(person(body.buyer_uuid)!) : null, is_active: true }; categories.push(c); return c })
patch('/api/v1/approvals/settings/categories/:uuid/', ({ params, body }) => {
  const c = categories.find(x => x.uuid === params.uuid) ?? (() => { throw new HttpError(404, 'Không tìm thấy nhóm hàng.') })()
  if (body.name !== undefined) c.name = body.name
  if (body.is_active !== undefined) c.is_active = body.is_active
  if (body.buyer_uuid !== undefined) c.buyer = body.buyer_uuid && person(body.buyer_uuid) ? ref(person(body.buyer_uuid)!) : null
  return c
})
get('/api/v1/approvals/settings/resource-types/', () => resourceTypes)
post('/api/v1/approvals/settings/resource-types/', ({ body }) => { const t = { uuid: uid(), code: `R${resourceTypes.length + 1}`, name: body.name, is_active: true, sort: resourceTypes.length }; resourceTypes.push(t); return t })
patch('/api/v1/approvals/settings/resource-types/:uuid/', ({ params, body }) => { const t = resourceTypes.find(x => x.uuid === params.uuid)!; t.is_active = body.is_active; return t })
post('/api/v1/approvals/settings/delegation/', ({ body }) => { const p = person(body.delegate_uuid); if (!p) throw new HttpError(400, 'Chọn người được uỷ quyền.'); delegation = { day: new Date().toLocaleDateString('sv-SE'), delegate: ref(p) }; return { delegation } })
del('/api/v1/approvals/settings/delegation/', () => { delegation = null })

/** For other fixtures (notifications, dashboard): requests waiting for the CEO. */
export const approvalsWaiting = () => todo().map(summary)
export const approvalSample = () => ordered().slice(0, 3).map(r => ({ code: code(r), title: title(r), amount: r.amount }))
