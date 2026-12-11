// Nghỉ & Công, Tuyển dụng, Tài liệu: enough believable data that every screen has content.
import type { AttendanceRow, DocumentFolder, HiringRequest, InternalDocument, JobOpening, LeaveRequest, Phase3AudienceOptions, RecruitmentApplication } from '../types'
import { HttpError, get, page, patch, post, uid } from './server'
import { ME, PEOPLE, TEAMS, rng, type DemoPerson } from './org'
import { ALL, BACKOFFICE, ERP_TEAMS, HR, byName, dayFromToday, hoursAgo, leaderOfPerson, teamOfPerson, teamUuidOf, thisMonth } from './erp-base'

const N = byName
const now = () => new Date().toISOString()

// ================================================================ Nghỉ & Công
type L = LeaveRequest & { requester_uuid: string }
const leaves: L[] = []
function leave(who: string, start: number, end: number, reason: string, status: LeaveRequest['status'], h: number, note = '') {
  const p = N(who)
  const approver = leaderOfPerson(p) ?? ME
  leaves.push({
    uuid: uid(), requester_uuid: p.uuid, requester_code: p.code, requester_name: p.name, team_name: teamOfPerson(p), start_date: dayFromToday(start), end_date: dayFromToday(end),
    start_period: 'am', end_period: 'pm', reason, status, status_label: { pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối' }[status],
    reviewer_name: status === 'pending' ? null : approver.name, review_note: note, reviewed_at: status === 'pending' ? null : hoursAgo(h - 2),
    can_review: status === 'pending' && (approver.uuid === ME.uuid || p.rank === 'leader'), can_edit: p.uuid === ME.uuid && status === 'pending', version: 1, created_at: hoursAgo(h), updated_at: hoursAgo(h / 2),
    approver_uuid: approver.uuid, approver_name: approver.name,
  })
}
leave('Phan Hải Yến', 3, 3, 'Việc gia đình', 'pending', 5)
leave('Trịnh Văn Khoa', 8, 9, 'Đưa con đi khám định kỳ', 'pending', 20)
leave('Võ Thị Mai', -4, -4, 'Nghỉ ốm', 'approved', 110, 'Chúc em mau khoẻ.')
leave('Đỗ Khánh Vy', 6, 7, 'Về quê dự đám cưới', 'approved', 60)
leave('Lý Bảo Ngọc', -12, -11, 'Nghỉ phép năm', 'approved', 330)
leave('Đặng Quốc Bảo', 2, 2, 'Làm thủ tục giấy tờ cá nhân', 'rejected', 30, 'Tuần này đang chạy camp lớn, em dời sang tuần sau nhé.')
leave('Trần Hoàng Nam', 14, 15, 'Công tác Malaysia', 'approved', 48)

get('/api/v1/leave/requests/', ({ query }) => page(leaves.slice().sort((a, b) => b.created_at.localeCompare(a.created_at)), query))
get('/api/v1/leave/requests/approver-options/', () => ({ route: 'ceo' as const, approvers: [{ uuid: HR.uuid, employee_code: HR.code, display_name: HR.name }], default_approver_uuid: HR.uuid }))
get('/api/v1/leave/requests/:uuid/', ({ params }) => leaves.find(l => l.uuid === params.uuid) ?? (() => { throw new HttpError(404, 'Không tìm thấy đơn.') })())
post('/api/v1/leave/requests/', ({ body }) => {
  const row: L = { uuid: uid(), requester_uuid: ME.uuid, requester_code: ME.code, requester_name: ME.name, team_name: null, start_date: body.start_date, end_date: body.end_date, start_period: body.start_period ?? 'am', end_period: body.end_period ?? 'pm', reason: body.reason, status: 'pending', status_label: 'Chờ duyệt', reviewer_name: null, review_note: '', reviewed_at: null, can_review: false, can_edit: true, version: 1, created_at: now(), updated_at: now(), approver_uuid: HR.uuid, approver_name: HR.name }
  leaves.push(row); return row
})
patch('/api/v1/leave/requests/:uuid/', ({ params, body }) => { const l = leaves.find(x => x.uuid === params.uuid)!; const { expected_version: _v, approver_uuid: _a, ...rest } = body; Object.assign(l, rest, { version: l.version + 1, updated_at: now() }); return l })
post('/api/v1/leave/requests/:uuid/review/', ({ params, body }) => {
  const l = leaves.find(x => x.uuid === params.uuid)!
  Object.assign(l, { status: body.decision, status_label: body.decision === 'approved' ? 'Đã duyệt' : 'Từ chối', reviewer_name: ME.name, review_note: body.note ?? '', reviewed_at: now(), can_review: false, version: l.version + 1 })
  return l
})

/** Working days of the month up to today (Mon–Sat) with plausible punches. */
function attendanceOf(p: DemoPerson, month: string) {
  const [y, m] = month.split('-').map(Number)
  const today = new Date()
  const last = new Date(y, m, 0).getDate()
  const r = rng(p.code.charCodeAt(5) * 97 + m)
  const days = []
  for (let d = 1; d <= last; d++) {
    const date = new Date(y, m - 1, d)
    if (date > today || date.getDay() === 0) continue
    const iso = date.toLocaleDateString('sv-SE')
    const off = r() < 0.05
    const lateMin = !off && r() < 0.12 ? Math.round(5 + r() * 25) : 0
    const inAt = `08:${String(Math.min(59, Math.round(r() * 10) + lateMin)).padStart(2, '0')}`
    const outAt = `17:${String(30 + Math.round(r() * 25)).padStart(2, '0')}`
    days.push({
      date: iso, punches: off ? [] : [inAt, outAt], workdays: off ? '0' : date.getDay() === 6 ? '0.5' : '1', hours: off ? '0' : date.getDay() === 6 ? '4' : '8',
      late: lateMin ? String(lateMin) : null, early: null, overtime1: null, overtime2: null, overtime3: null,
      timing: off ? undefined : { first_in: inAt, last_out: outAt, late_minutes: lateMin ? String(lateMin) : null, early_minutes: null, missing_punch: false },
      hr_daily_mark: off ? 'p' : lateMin ? 'm' : 'x',
    })
  }
  const work = days.reduce((s, d) => s + Number(d.workdays), 0)
  const late = days.filter(d => d.late).length
  const teamUuid = teamUuidOf(p)
  return {
    uuid: p.uuid, code: p.code, name: p.name, team: teamOfPerson(p) ?? '', team_uuid: teamUuid ?? '', days, incomplete: false,
    totals: { workdays: String(work), hours: String(work * 8), late: String(late), early: '0', overtime1: null, overtime2: null, overtime3: null },
    total: String(work), max_workdays: '26', hr_month_total: String(work), hr_leave_days: String(days.filter(d => d.workdays === '0').length), has_hr_month_summary: true,
    month_summary: { workdays: String(work), leave_days: String(days.filter(d => d.workdays === '0').length), late_days: late, early_days: 0 }, summary_revision: 'r1', summary_overridden_fields: [],
  }
}
get('/api/v1/leave/actual-attendance/', ({ query }) => ({ employees: ALL.filter(p => p.rank !== 'ceo').map(p => attendanceOf(p, query.get('month') ?? thisMonth())), can_edit_summary: true }))
patch('/api/v1/leave/actual-attendance/:uuid/month-summary/', () => ({ ok: true }))
get('/api/v1/leave/attendance/', ({ query }): AttendanceRow[] => ALL.filter(p => p.rank !== 'ceo').map(p => ({ employee_uuid: p.uuid, employee_code: p.code, display_name: p.name, team_name: teamOfPerson(p), month: query.get('month') ?? thisMonth(), scheduled_workdays: 26, public_holiday_days: 0, approved_leave_days: 1, adjustment_days: 0, adjustment_reason: '', projected_workdays: 25 })))
post('/api/v1/leave/attendance/adjust/', ({ body }) => ({ ...body }))
get('/api/v1/leave/attendance-imports/options/', () => ERP_TEAMS.map(t => ({ uuid: t.uuid, name: t.name })))
get('/api/v1/leave/attendance-imports/pending/', () => [])
get('/api/v1/leave/attendance-imports/', () => [{ uuid: uid(), filename: `bang-cong-${thisMonth()}.xlsx`, month: thisMonth(), created_at: hoursAgo(30), committed_at: hoursAgo(29), row_count: 22, replaced_count: 0, imported_by: HR.name }])
post('/api/v1/leave/attendance-imports/preview/', () => { throw new HttpError(400, 'Bản demo không đọc file Excel thật.') })
const periods = (month: string) => [{ key: 'month', label: `Tháng ${Number(month.slice(5))}`, start_date: `${month}-01`, end_date: `${month}-28`, file_kind: 'sheet' as const }, ...[1, 2, 3, 4].map(w => ({ key: `w${w}`, label: `Tuần ${w}`, start_date: `${month}-${String(w * 7 - 6).padStart(2, '0')}`, end_date: `${month}-${String(w * 7).padStart(2, '0')}`, file_kind: 'image' as const }))]
get('/api/v1/leave/team-boards/options/', ({ query }) => ({ teams: ERP_TEAMS.map(t => ({ uuid: t.uuid, name: t.name, code: t.code })), can_publish: true, periods: periods(query.get('month') ?? thisMonth()) }))
get('/api/v1/leave/team-boards/roster/', ({ query }) => ALL.filter(p => teamUuidOf(p) === query.get('team_uuid')).map(p => { const a = attendanceOf(p, thisMonth()); return { code: a.code, name: a.name, days: a.days.map(d => ({ date: d.date, workdays: d.workdays })), total: a.total } }))
get('/api/v1/leave/team-boards/', () => [])
post('/api/v1/leave/team-boards/upload-preview/', () => { throw new HttpError(400, 'Bản demo không đọc file thật.') })

// ================================================================ Tuyển dụng
const [VN1, VN2, TH, MY] = TEAMS
const hiring: HiringRequest[] = []
const openings: JobOpening[] = []
function hire(team: typeof VN1 | typeof BACKOFFICE, title: string, headcount: number, status: HiringRequest['status'], h: number, open = false) {
  const r: HiringRequest = {
    uuid: uid(), team: team.uuid, team_name: team.name, title, headcount, justification: 'Mở rộng quy mô chạy Ads, khối lượng camp tăng 40%.', utilization_plan: 'Phụ trách 2 mã sản phẩm chủ lực ngay tháng đầu.',
    requester_name: (leaderOfPerson(PEOPLE.find(p => p.team_uuid === team.uuid)!) ?? HR).name, status, status_label: { draft: 'Nháp', pending: 'Chờ duyệt', approved: 'Đã duyệt', rejected: 'Từ chối', closed: 'Đã đóng' }[status],
    review_note: status === 'approved' ? 'Đồng ý tuyển.' : '', reviewed_at: status === 'approved' ? hoursAgo(h - 5) : null, opening_uuid: null, created_at: hoursAgo(h), updated_at: hoursAgo(h / 2),
    location: 'Hà Nội', employment_type: 'Toàn thời gian', description: `Phụ trách lên kế hoạch, triển khai và tối ưu quảng cáo cho ${team.name}.`, requirements: '• Ít nhất 1 năm chạy Ads\n• Đọc số liệu tốt\n• Chủ động, chịu áp lực doanh số', benefits: '• Lương cứng + thưởng doanh số\n• Thưởng sao đổi quà hằng tháng\n• Du lịch công ty', deadline: dayFromToday(25), jd_url: '',
  }
  hiring.push(r)
  if (open) {
    const o: JobOpening = { uuid: uid(), hiring_request: r.uuid, team: team.uuid, team_name: team.name, title, status: 'open', status_label: 'Đang tuyển', created_at: hoursAgo(h - 6), slug: title.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-'), published_at: hoursAgo(h - 6), closed_at: null, public_available: true, content: r, hiring_request_deadline: r.deadline, updated_at: hoursAgo(10) }
    openings.push(o); r.opening_uuid = o.uuid
  }
}
hire(VN1, 'Chuyên viên Ads Facebook', 2, 'approved', 240, true)
hire(MY, 'Chuyên viên Ads Shopee (thị trường Malaysia)', 1, 'approved', 300, true)
hire(TH, 'Chuyên viên Test sản phẩm', 1, 'pending', 20)
hire(VN2, 'Video Editor', 1, 'draft', 6)
const apps: RecruitmentApplication[] = []
const SOURCES = ['TopCV', 'Facebook', 'Giới thiệu nội bộ', 'LinkedIn', 'Website công ty']
const STAGE: Record<RecruitmentApplication['stage'], string> = { new: 'Mới', screening: 'Sàng lọc', interview: 'Phỏng vấn', hired: 'Đã tuyển', rejected: 'Không phù hợp' }
;([
  ['Nguyễn Thảo Vy', 0, 'new', 6], ['Trần Đức Anh', 0, 'new', 12], ['Phạm Gia Linh', 0, 'screening', 40], ['Lê Hoàng Phúc', 0, 'interview', 70],
  ['Vũ Minh Khang', 0, 'interview', 90], ['Đinh Ngọc Hân', 0, 'rejected', 120], ['Hà Quang Vinh', 1, 'new', 3], ['Mạc Thu Trang', 1, 'screening', 30],
  ['Tôn Nữ Mai Chi', 1, 'interview', 50], ['Lương Thế Hiển', 1, 'hired', 200],
] as const).forEach(([name, o, stage, h], i) => {
  const op = openings[o]
  apps.push({ uuid: uid(), candidate_name: name, candidate_email: `ungvien${i + 1}@example.com`, candidate_phone: `09${String(10000000 + i * 1234567).slice(0, 8)}`, candidate_source: SOURCES[i % SOURCES.length], opening: op.uuid, opening_title: op.title, team_uuid: op.team, team_name: op.team_name,
    stage, stage_label: STAGE[stage], converted_employee_uuid: null, version: 1, attachments: [{ uuid: uid(), original_name: `CV-${name.split(' ').at(-1)}.pdf`, content_type: 'application/pdf', size: 210_000, download_url: '#', created_at: hoursAgo(h) }],
    transitions: [], can_manage: true, can_convert: stage === 'hired', created_at: hoursAgo(h), updated_at: hoursAgo(h / 2), interview_at: stage === 'interview' ? `${dayFromToday(2)}T03:00:00Z` : null, interviewer_name: stage === 'interview' ? HR.name : '', recruiter_note: '', introduction: 'Có kinh nghiệm chạy quảng cáo ngành hàng gia dụng.' })
})
const options = () => ({ teams: ERP_TEAMS.map(t => ({ uuid: t.uuid, code: t.code, name: t.name })), positions: [] as { uuid: string; title: string; url: string; content: string }[] })
get('/api/v1/recruitment/options/', options)
get('/api/v1/recruitment/requests/', ({ query }) => page(hiring, query))
post('/api/v1/recruitment/requests/', ({ body }) => { const t = ERP_TEAMS.find(x => x.uuid === body.team_uuid) ?? VN1; hire(t, body.title, Number(body.headcount) || 1, body.submit ? 'pending' : 'draft', 0); return hiring.at(-1)! })
patch('/api/v1/recruitment/requests/:uuid/', ({ params, body }) => { const r = hiring.find(x => x.uuid === params.uuid)!; Object.assign(r, body, { updated_at: now() }); return r })
post('/api/v1/recruitment/requests/:uuid/submit/', ({ params }) => { const r = hiring.find(x => x.uuid === params.uuid)!; Object.assign(r, { status: 'pending', status_label: 'Chờ duyệt' }); return r })
post('/api/v1/recruitment/requests/:uuid/review/', ({ params, body }) => { const r = hiring.find(x => x.uuid === params.uuid)!; Object.assign(r, { status: body.decision, status_label: body.decision === 'approved' ? 'Đã duyệt' : 'Từ chối', review_note: body.note ?? '', reviewed_at: now() }); return r })
get('/api/v1/recruitment/openings/', ({ query }) => page(openings, query))
post('/api/v1/recruitment/openings/:uuid/close/', ({ params }) => { const o = openings.find(x => x.uuid === params.uuid)!; Object.assign(o, { status: 'closed', status_label: 'Đã đóng', closed_at: now() }); return o })
post('/api/v1/recruitment/openings/:uuid/renew/', ({ params }) => { const o = openings.find(x => x.uuid === params.uuid)!; Object.assign(o, { status: 'open', status_label: 'Đang tuyển', closed_at: null }); return o })
get('/api/v1/recruitment/applications/', ({ query }) => page(apps, query))
post('/api/v1/recruitment/applications/', ({ body }) => {
  const o = openings.find(x => x.uuid === body.opening_uuid) ?? openings[0]
  const a: RecruitmentApplication = { uuid: uid(), candidate_name: body.full_name, candidate_email: body.email, candidate_phone: body.phone, candidate_source: body.source || 'Khác', opening: o.uuid, opening_title: o.title, team_uuid: o.team, team_name: o.team_name, stage: 'new', stage_label: STAGE.new, converted_employee_uuid: null, version: 1, attachments: [], transitions: [], can_manage: true, can_convert: false, created_at: now(), updated_at: now() }
  apps.push(a); return a
})
post('/api/v1/recruitment/applications/:uuid/transition/', ({ params, body }) => {
  const a = apps.find(x => x.uuid === params.uuid)!
  a.transitions = [...a.transitions, { uuid: uid(), from_stage: a.stage, to_stage: body.stage, to_label: STAGE[body.stage as RecruitmentApplication['stage']], note: body.note ?? '', created_at: now() }]
  Object.assign(a, { stage: body.stage, stage_label: STAGE[body.stage as RecruitmentApplication['stage']], can_convert: body.stage === 'hired', version: a.version + 1, updated_at: now() }); return a
})
post('/api/v1/recruitment/applications/:uuid/interview/', ({ params, body }) => { const a = apps.find(x => x.uuid === params.uuid)!; Object.assign(a, body, { version: a.version + 1 }); return a })
post('/api/v1/recruitment/applications/:uuid/attachments/', () => [])
post('/api/v1/recruitment/applications/:uuid/convert-to-employee/', ({ params }) => { const a = apps.find(x => x.uuid === params.uuid)!; return { employee: { uuid: uid(), employee_code: 'THN099', display_name: a.candidate_name, job_title: '', team: a.team_uuid, team_name: a.team_name } } })
get('/api/v1/public/recruitment/openings/', ({ query }) => page(openings.filter(o => o.status === 'open'), query))
get('/api/v1/public/recruitment/openings/:slug/', ({ params }) => openings.find(o => o.slug === params.slug) ?? (() => { throw new HttpError(404, 'Tin tuyển dụng không còn.') })())
post('/api/v1/public/recruitment/openings/:slug/applications/', () => ({ ok: true }))

// ================================================================ Tài liệu
const folders: DocumentFolder[] = ['Quy định & chính sách', 'Biểu mẫu', 'Đào tạo', 'Hợp đồng mẫu'].map(name => ({ uuid: uid(), name, version: 1, document_count: 0 }))
const docs: InternalDocument[] = []
function doc(folder: number, title: string, category: string, file: string, scope: InternalDocument['scope'], h: number, description = '') {
  const f = folders[folder]
  docs.push({ uuid: uid(), folder: f.uuid, folder_name: f.name, title, description, category, owner: HR.uuid, owner_name: HR.name, scope, scope_label: { company: 'Toàn công ty', teams: 'Theo Team', employees: 'Theo người', hr_confidential: 'Bảo mật HR' }[scope],
    audience_teams: [], audience_team_names: [], audience_employees: [], audience_employee_names: [], external_url: '',
    versions: [{ uuid: uid(), number: 1, note: 'Bản đầu tiên', uploaded_by_name: HR.name, files: [{ uuid: uid(), original_name: file, content_type: 'application/pdf', size: 320_000, download_url: '#', created_at: hoursAgo(h) }], created_at: hoursAgo(h) }],
    can_manage: true, is_archived: false, archived_at: null, created_at: hoursAgo(h), updated_at: hoursAgo(h / 2) })
  f.document_count += 1
}
doc(0, 'Nội quy công ty 2026', 'Quy định', 'Noi-quy-2026.pdf', 'company', 2000, 'Giờ làm việc, trang phục, nghỉ phép và các quy định chung.')
doc(0, 'Quy chế thưởng doanh số', 'Chính sách', 'Quy-che-thuong.pdf', 'company', 900)
doc(0, 'Chính sách đổi quà bằng sao', 'Chính sách', 'Chinh-sach-sao.pdf', 'company', 400)
doc(1, 'Mẫu đề nghị thanh toán', 'Biểu mẫu', 'Mau-de-nghi-thanh-toan.docx', 'company', 700)
doc(1, 'Mẫu biên bản bàn giao thiết bị', 'Biểu mẫu', 'Bien-ban-ban-giao.docx', 'company', 650)
doc(2, 'Cẩm nang chạy Ads cho người mới', 'Đào tạo', 'Cam-nang-Ads.pdf', 'company', 300, 'Quy trình test sản phẩm, đặt tên camp, đọc số liệu CRM.')
doc(2, 'Bài giảng: Tối ưu camp Advantage+', 'Đào tạo', 'Advantage-plus.pdf', 'company', 60)
doc(3, 'Hợp đồng lao động mẫu', 'Hợp đồng', 'HDLD-mau.docx', 'hr_confidential', 1500)
get('/api/v1/documents/folders/', ({ query }) => page(folders, query))
post('/api/v1/documents/folders/', ({ body }) => { const f = { uuid: uid(), name: body.name, version: 1, document_count: 0 }; folders.push(f); return f })
patch('/api/v1/documents/folders/:uuid/', ({ params, body }) => { const f = folders.find(x => x.uuid === params.uuid)!; f.name = body.name; f.version += 1; return f })
get('/api/v1/documents/documents/', ({ query }) => page(docs.filter(d => (query.get('include_archived') === 'true' || !d.is_archived) && (!query.get('folder_uuid') || d.folder === query.get('folder_uuid'))), query))
post('/api/v1/documents/documents/', ({ body }) => { const i = Math.max(0, folders.findIndex(f => f.uuid === body.folder_uuid)); doc(i, body.title, body.category || 'Khác', `${body.title}.pdf`, body.scope || 'company', 0, body.description ?? ''); return docs.at(-1)! })
post('/api/v1/documents/documents/:uuid/archive/', ({ params }) => { const d = docs.find(x => x.uuid === params.uuid)!; Object.assign(d, { is_archived: true, archived_at: now() }); return d })
post('/api/v1/documents/documents/:uuid/restore/', ({ params }) => { const d = docs.find(x => x.uuid === params.uuid)!; Object.assign(d, { is_archived: false, archived_at: null }); return d })
get('/api/v1/documents/audience-options/', (): Phase3AudienceOptions => ({ employees: ALL.map(p => ({ uuid: p.uuid, employee_code: p.code, display_name: p.name, team_name: teamOfPerson(p) })), teams: ERP_TEAMS.map(t => ({ uuid: t.uuid, code: t.code, name: t.name })) }))
