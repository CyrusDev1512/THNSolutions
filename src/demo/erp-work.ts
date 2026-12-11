// Làm việc: Quản lý Task (taskboard), Lịch, Ghi chú and the older "Giao việc & Tiến độ" (tasks/goals/recurrences).
import type { Goal, Recurrence, TaskOptions, WorkTask } from '../types'
import type { TbAssignee, TbComment, TbGroup, TbMember, TbPerson, TbStatus, TbTask, TbTaskDetail, TbType } from '../taskboard/types'
import type { CalendarEvent, CalendarPerson, CalendarType, EventBody } from '../calendar/types'
import type { Note, NoteFolder, NotePerson, NoteShare } from '../notes/api'
import { HttpError, del, get, page, patch, post, put, uid } from './server'
import { ME, TEAMS } from './org'
import { ALL, byName, dayFromToday, employee, hoursAgo, person, teamOfPerson } from './erp-base'
import type { DemoPerson } from './org'

const N = byName
const now = () => new Date().toISOString()

// ================================================================ Quản lý Task
const tbPerson = (p: DemoPerson): TbPerson => ({ id: p.uuid, full_name: p.name, username: p.username, position: employee(p).job_title, department_name: teamOfPerson(p), avatar: null })
const assignee = (p: DemoPerson, at = hoursAgo(48)): TbAssignee => ({ user_id: p.uuid, full_name: p.name, username: p.username, avatar: null, position: employee(p).job_title, assigned_at: at })

type G = TbGroup & { members: TbMember[]; types: TbType[] }
const member = (p: DemoPerson, role: 'owner' | 'member' = 'member'): TbMember => ({ user_id: p.uuid, role, full_name: p.name, username: p.username, avatar: null, employee_code: p.code, department_name: teamOfPerson(p) })
const type = (name: string, color: string, icon: string, require_approval = false, fields: TbType['fields_schema'] = []): TbType => ({ id: uid(), name, color, icon, description: '', fields_schema: fields, create_permission: 'all', require_approval, task_count: 0 })
const groups: G[] = [
  { id: uid(), name: 'Marketing Việt Nam', description: 'Camp, nội dung và test sản phẩm của hai Team Việt Nam', icon: '🚀', color: '#6366f1', category: 'work', created_by: N('Nguyễn Đức Long').uuid, creator_name: 'Nguyễn Đức Long', my_role: 'owner',
    members: [member(ME, 'owner'), member(N('Nguyễn Đức Long'), 'owner'), member(N('Bùi Thanh Tâm'), 'owner'), member(N('Võ Thị Mai')), member(N('Đặng Quốc Bảo')), member(N('Hoàng Gia Huy')), member(N('Ngô Phương Linh')), member(N('Đỗ Khánh Vy'))],
    types: [type('Camp quảng cáo', '#3b82f6', '📈', true, [{ key: 'budget', label: 'Ngân sách/ngày', type: 'number' }, { key: 'platform', label: 'Nền tảng', type: 'select', options: ['Facebook', 'Google', 'TikTok'] }]), type('Nội dung / Video', '#ec4899', '🎬'), type('Test sản phẩm', '#10b981', '🧪', true)] },
  { id: uid(), name: 'Thị trường quốc tế', description: 'Thái Lan và Malaysia', icon: '🌐', color: '#06b6d4', category: 'work', created_by: N('Trịnh Văn Khoa').uuid, creator_name: 'Trịnh Văn Khoa', my_role: 'owner',
    members: [member(ME, 'owner'), member(N('Trịnh Văn Khoa'), 'owner'), member(N('Phan Hải Yến'), 'owner'), member(N('Lý Bảo Ngọc')), member(N('Mai Anh Tuấn')), member(N('Cao Minh Đức')), member(N('Tạ Quỳnh Anh'))],
    types: [type('Camp quảng cáo', '#3b82f6', '📈', true), type('Landing page', '#f59e0b', '🎨')] },
  { id: uid(), name: 'Văn phòng & Nhân sự', description: 'Việc chung của Back Office', icon: '💼', color: '#10b981', category: 'work', created_by: N('Lê Thu Hà').uuid, creator_name: 'Lê Thu Hà', my_role: 'owner',
    members: [member(ME, 'owner'), member(N('Lê Thu Hà'), 'owner'), member(N('Kiều Anh Thư')), member(N('Phạm Minh Châu')), member(N('Dương Văn Hùng'))],
    types: [type('Tuyển dụng', '#8b5cf6', '👤'), type('Hành chính', '#64748b', '📋')] },
  { id: uid(), name: 'Việc cá nhân', description: 'Ghi nhớ của tôi', icon: '📌', color: '#f59e0b', category: 'personal', created_by: ME.uuid, creator_name: ME.name, my_role: 'owner', members: [member(ME, 'owner')], types: [] },
]
type T = TbTaskDetail & { assignees: TbAssignee[]; comments: TbComment[] }
const tasks: T[] = []
function task(g: number, typeIndex: number | null, title: string, status: TbStatus, priority: TbTask['priority'], due: number | null, creator: string, people: string[], ageHours: number, extra: Partial<T> = {}) {
  const grp = groups[g]
  const t = typeIndex === null ? null : grp.types[typeIndex]
  const by = N(creator)
  const row: T = {
    id: uid(), title, description: extra.description ?? null, status, priority, due_date: due === null ? null : dayFromToday(due), created_by: by.uuid, creator_name: by.name, creator_username: by.username,
    group_id: grp.id, type_id: t?.id ?? null, custom_fields: extra.custom_fields ?? {}, completed_at: status === 'done' ? hoursAgo(ageHours / 3) : null, created_at: hoursAgo(ageHours), updated_at: hoursAgo(ageHours / 2),
    assignees: people.map(n => assignee(N(n), hoursAgo(ageHours))), comments: extra.comments ?? [], attachments: [], is_subscribed: false,
    type_name: t?.name ?? null, type_color: t?.color ?? null, type_icon: t?.icon ?? null, type_fields_schema: t?.fields_schema ?? null, type_require_approval: t?.require_approval ?? false,
    group_name: grp.name, group_icon: grp.icon, group_color: grp.color, group_my_role: 'owner',
  }
  tasks.push(row)
  return row
}
const cmt = (who: string, content: string, h: number): TbComment => { const p = N(who); return { id: uid(), user_id: p.uuid, content, created_at: hoursAgo(h), full_name: p.name, username: p.username, avatar: null } }
task(0, 0, 'Nhân ngân sách camp mã M2 thêm 30%', 'in_progress', 'high', 1, 'Nguyễn Đức Long', ['Võ Thị Mai'], 20, { custom_fields: { budget: 15000000, platform: 'Facebook' }, description: 'Tăng dần 10%/ngày, theo dõi CPA không vượt 95.000đ.', comments: [cmt('Võ Thị Mai', 'Em đã tăng đợt 1, CPA đang 82.000đ ạ.', 6)] })
task(0, 2, 'Test 3 mẫu landing page cho nồi chiên không dầu', 'review', 'high', 0, 'Nguyễn Đức Long', ['Hoàng Gia Huy'], 50, { comments: [cmt('Hoàng Gia Huy', 'Mẫu B cho tỷ lệ chốt 11,8%, cao nhất ạ. Em gửi anh duyệt.', 3)] })
task(0, 1, 'Quay 5 video UGC 15 giây cho TikTok', 'in_progress', 'normal', 3, 'Bùi Thanh Tâm', ['Đỗ Khánh Vy', 'Ngô Phương Linh'], 30)
task(0, 0, 'Mở 2 nhóm từ khoá Google cho mã M2', 'done', 'normal', -2, 'Nguyễn Đức Long', ['Đặng Quốc Bảo'], 96)
task(0, 0, 'Báo cáo hiệu quả mã M2 tuần 2', 'review', 'urgent', 0, 'Trần Hoàng Nam', ['Nguyễn Đức Long'], 26)
task(0, 2, 'Nghiên cứu 10 sản phẩm tiềm năng mùa Tết', 'todo', 'normal', 6, 'Bùi Thanh Tâm', ['Hoàng Gia Huy', 'Ngô Phương Linh'], 8)
task(0, 1, 'Làm lại thumbnail video máy massage', 'todo', 'low', 5, 'Nguyễn Đức Long', ['Võ Thị Mai'], 4)
task(0, 0, 'Tắt các camp có ROAS < 1,5', 'done', 'high', -1, 'Bùi Thanh Tâm', ['Đỗ Khánh Vy'], 70)
task(1, 0, 'Mở camp Shopee Ads cho bộ dao kéo', 'in_progress', 'high', 2, 'Phan Hải Yến', ['Tạ Quỳnh Anh'], 40)
task(1, 1, 'Dịch landing page sang tiếng Thái', 'review', 'normal', 1, 'Trịnh Văn Khoa', ['Lý Bảo Ngọc'], 60)
task(1, 0, 'Đối soát COD Malaysia tháng 11', 'done', 'normal', -3, 'Phan Hải Yến', ['Cao Minh Đức'], 120)
task(1, 1, 'A/B test bảng so sánh giá trên landing', 'in_progress', 'normal', 4, 'Trịnh Văn Khoa', ['Mai Anh Tuấn', 'Lý Bảo Ngọc'], 18)
task(1, 0, 'Tạm dừng camp Google Thái do hết hàng', 'on_hold', 'normal', 7, 'Trịnh Văn Khoa', ['Mai Anh Tuấn'], 36)
task(2, 0, 'Đăng tin tuyển 2 nhân sự Ads Facebook', 'in_progress', 'high', 3, 'Lê Thu Hà', ['Lê Thu Hà'], 24)
task(2, 1, 'Chuẩn bị Year End Party 27/12', 'todo', 'high', 14, 'Trần Hoàng Nam', ['Kiều Anh Thư', 'Lê Thu Hà'], 10)
task(2, 1, 'Gia hạn hợp đồng thuê văn phòng 2027', 'in_progress', 'urgent', 3, 'Trần Hoàng Nam', ['Lê Thu Hà'], 30)
task(2, 1, 'Mua sắm văn phòng phẩm tháng 12', 'done', 'low', -4, 'Kiều Anh Thư', ['Dương Văn Hùng'], 140)
task(3, null, 'Chốt kế hoạch kinh doanh Q1/2027', 'in_progress', 'urgent', 5, 'Trần Hoàng Nam', ['Trần Hoàng Nam'], 12)
task(3, null, 'Gặp đối tác kho vận Malaysia', 'todo', 'normal', 8, 'Trần Hoàng Nam', ['Trần Hoàng Nam'], 2)
task(2, 1, 'Duyệt ngân sách quảng cáo tháng 1/2027', 'todo', 'high', 2, 'Phạm Minh Châu', ['Trần Hoàng Nam'], 6, { description: 'Kế toán đã tổng hợp đề xuất của 4 Team, anh xem và chốt giúp em.' })
task(1, 1, 'Phản hồi đề xuất mở thị trường Philippines', 'in_progress', 'normal', 6, 'Trịnh Văn Khoa', ['Trần Hoàng Nam', 'Trịnh Văn Khoa'], 30)
task(0, 2, 'Đánh giá mã test "Đèn ngủ cảm biến"', 'cancelled', 'low', -5, 'Nguyễn Đức Long', ['Hoàng Gia Huy'], 160)

const view = (t: T): TbTask => ({ ...t, comment_count: t.comments.length, attachment_count: t.attachments?.length ?? 0, is_creator: t.created_by === ME.uuid, is_assignee: t.assignees.some(a => a.user_id === ME.uuid) })
const findTask = (id: string) => tasks.find(t => t.id === id) ?? (() => { throw new HttpError(404, 'Không tìm thấy task.') })()
const findGroup = (id: string) => groups.find(g => g.id === id) ?? (() => { throw new HttpError(404, 'Không tìm thấy nhóm.') })()
const groupView = (g: G): TbGroup => ({ ...g, member_count: g.members.length, type_count: g.types.length, task_count: tasks.filter(t => t.group_id === g.id).length, types: g.types.map(t => ({ ...t, group_id: g.id, task_count: tasks.filter(x => x.type_id === t.id).length })) })
function applyTask(t: T, body: Record<string, unknown>) {
  for (const k of ['title', 'description', 'priority', 'due_date', 'custom_fields'] as const) if (body[k] !== undefined) (t as Record<string, unknown>)[k] = body[k]
  if (body.status && body.status !== t.status) { t.status = body.status as TbStatus; t.completed_at = t.status === 'done' ? now() : null }
  if (body.group_id !== undefined) { const g = groups.find(x => x.id === body.group_id); t.group_id = g?.id ?? null; t.group_name = g?.name ?? null; t.group_icon = g?.icon ?? null; t.group_color = g?.color ?? null }
  if (body.type_id !== undefined) { const ty = groups.flatMap(g => g.types).find(x => x.id === body.type_id); t.type_id = ty?.id ?? null; t.type_name = ty?.name ?? null; t.type_color = ty?.color ?? null; t.type_icon = ty?.icon ?? null; t.type_fields_schema = ty?.fields_schema ?? null; t.type_require_approval = ty?.require_approval ?? false }
  if (Array.isArray(body.assignee_ids)) t.assignees = (body.assignee_ids as string[]).map(id => person(id)).filter((p): p is DemoPerson => !!p).map(p => assignee(p, now()))
  t.updated_at = now()
}

const TB = '/api/v1/taskboard'
get(`${TB}/people/`, () => ALL.map(tbPerson))
get(`${TB}/tasks/`, () => tasks.map(view))
post(`${TB}/tasks/`, ({ body }) => {
  const t: T = { id: uid(), title: body.title, description: null, status: 'todo', priority: 'normal', due_date: null, created_by: ME.uuid, creator_name: ME.name, creator_username: ME.username, group_id: null, type_id: null, custom_fields: {}, created_at: now(), updated_at: now(), assignees: [], comments: [], attachments: [], group_my_role: 'owner' }
  applyTask(t, body); tasks.unshift(t); return t
})
get(`${TB}/tasks/:id/`, ({ params }) => view(findTask(params.id)) as TbTaskDetail)
put(`${TB}/tasks/:id/`, ({ params, body }) => { const t = findTask(params.id); applyTask(t, body); return view(t) })
del(`${TB}/tasks/:id/`, ({ params }) => { const i = tasks.findIndex(t => t.id === params.id); if (i >= 0) tasks.splice(i, 1) })
post(`${TB}/tasks/:id/assignees/`, ({ params, body }) => { const t = findTask(params.id); const p = person(body.user_id); if (p && !t.assignees.some(a => a.user_id === p.uuid)) t.assignees.push(assignee(p, now())); return view(t) })
del(`${TB}/tasks/:id/assignees/:user/`, ({ params }) => { const t = findTask(params.id); t.assignees = t.assignees.filter(a => a.user_id !== params.user); return view(t) })
post(`${TB}/tasks/:id/attachments/`, ({ params, body }) => { const t = findTask(params.id); const f = body.file as File | undefined; const a = { id: uid(), original_name: f?.name ?? 'tep.pdf', file_size: f?.size ?? 0, mime_type: f?.type ?? '', url: '#', uploaded_by: ME.uuid, uploader_name: ME.name, uploaded_at: now() }; t.attachments = [...(t.attachments ?? []), a]; return a })
del(`${TB}/tasks/:id/attachments/:att/`, ({ params }) => { const t = findTask(params.id); t.attachments = (t.attachments ?? []).filter(a => a.id !== params.att) })
post(`${TB}/tasks/:id/comments/`, ({ params, body }) => { const t = findTask(params.id); const c: TbComment = { id: uid(), user_id: ME.uuid, content: body.content, created_at: now(), full_name: ME.name, username: ME.username, avatar: null }; t.comments.push(c); return c })
post(`${TB}/tasks/:id/approve/`, ({ params }) => { const t = findTask(params.id); t.status = 'done'; t.completed_at = now(); return view(t) })
post(`${TB}/tasks/:id/reject/`, ({ params, body }) => { const t = findTask(params.id); t.status = 'in_progress'; if (body?.note) t.comments.push({ id: uid(), user_id: ME.uuid, content: `Yêu cầu làm lại: ${body.note}`, created_at: now(), full_name: ME.name, username: ME.username, avatar: null }); return view(t) })
post(`${TB}/tasks/:id/subscribe/`, ({ params }) => { findTask(params.id).is_subscribed = true; return { ok: true } })
del(`${TB}/tasks/:id/subscribe/`, ({ params }) => { findTask(params.id).is_subscribed = false; return { ok: true } })
get(`${TB}/groups/`, () => groups.map(groupView))
post(`${TB}/groups/`, ({ body }) => { const g: G = { id: uid(), ...body, created_by: ME.uuid, creator_name: ME.name, my_role: 'owner', members: [member(ME, 'owner')], types: [] }; groups.push(g); return groupView(g) })
get(`${TB}/groups/:id/`, ({ params }) => groupView(findGroup(params.id)))
put(`${TB}/groups/:id/`, ({ params, body }) => { const g = findGroup(params.id); Object.assign(g, body); return groupView(g) })
del(`${TB}/groups/:id/`, ({ params }) => { const i = groups.findIndex(g => g.id === params.id); if (i >= 0) groups.splice(i, 1) })
post(`${TB}/groups/:id/members/`, ({ params, body }) => { const g = findGroup(params.id); const p = person(body.user_id); if (p && !g.members.some(m => m.user_id === p.uuid)) g.members.push(member(p, body.role ?? 'member')); return { ok: true } })
put(`${TB}/groups/:id/members/:user/`, ({ params, body }) => { const m = findGroup(params.id).members.find(x => x.user_id === params.user); if (m) m.role = body.role; return { ok: true } })
del(`${TB}/groups/:id/members/:user/`, ({ params }) => { const g = findGroup(params.id); g.members = g.members.filter(m => m.user_id !== params.user); return { ok: true } })
post(`${TB}/groups/:id/types/`, ({ params, body }) => { const g = findGroup(params.id); const t: TbType = { id: uid(), ...body }; g.types.push(t); return t })
put(`${TB}/groups/:id/types/:type/`, ({ params, body }) => { const t = findGroup(params.id).types.find(x => x.id === params.type)!; Object.assign(t, body); return t })
del(`${TB}/groups/:id/types/:type/`, ({ params }) => { const g = findGroup(params.id); g.types = g.types.filter(t => t.id !== params.type) })
get(`${TB}/groups/:id/tasks/`, ({ params, query }) => tasks.filter(t => t.group_id === params.id
  && (!query.get('status') || t.status === query.get('status')) && (!query.get('type_id') || t.type_id === query.get('type_id'))
  && (!query.get('priority') || t.priority === query.get('priority')) && (!query.get('search') || t.title.toLowerCase().includes(query.get('search')!.toLowerCase()))).map(view))

// ================================================================ Lịch
const types: CalendarType[] = [
  { id: uid(), name: 'Họp', color: '#3b82f6' }, { id: uid(), name: 'Đào tạo', color: '#10b981' }, { id: uid(), name: 'Sự kiện công ty', color: '#ec4899' },
  { id: uid(), name: 'Đối tác', color: '#f59e0b' }, { id: uid(), name: 'Cá nhân', color: '#8b5cf6' },
]
const calPerson = (p: DemoPerson): CalendarPerson => ({ id: p.uuid, full_name: p.name, avatar: null, position: employee(p).job_title, department_name: teamOfPerson(p) })
const pad = (n: number) => String(n).padStart(2, '0')
/** Local "YYYY-MM-DDTHH:mm" for day offset k (from this week's Monday) at hh:mm. */
const weekday = (k: number, hh: number, mm = 0) => { const d = new Date(); const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - ((d.getDay() + 6) % 7)); monday.setDate(monday.getDate() + k); return `${monday.getFullYear()}-${pad(monday.getMonth() + 1)}-${pad(monday.getDate())}T${pad(hh)}:${pad(mm)}` }
type E = Omit<CalendarEvent, 'type_name' | 'type_color' | 'attendees' | 'my_status' | 'is_owner' | 'can_edit' | 'attachment_count'> & { attendees: { user_id: string; status: 'accepted' | 'declined' | 'pending' }[] }
const events: E[] = []
function ev(title: string, type: number, start: string, end: string, by: DemoPerson, people: DemoPerson[], extra: Partial<E> = {}) {
  events.push({ id: uid(), title, description: extra.description ?? null, type_id: types[type].id, start_at: start, end_at: end, all_day: extra.all_day ?? false, location: extra.location ?? null, meeting_link: extra.meeting_link ?? null, reminder_minutes: 15, created_by: by.uuid, creator_name: by.name, creator_avatar: null,
    attendees: people.map((p, i) => ({ user_id: p.uuid, status: p.uuid === by.uuid ? 'accepted' : i % 4 === 3 ? 'pending' : 'accepted' })), attachments: extra.attachments ?? [] })
}
const leaders = ['Nguyễn Đức Long', 'Bùi Thanh Tâm', 'Trịnh Văn Khoa', 'Phan Hải Yến'].map(N)
for (const w of [-7, 0, 7, 14]) {
  ev('Giao ban đầu tuần', 0, weekday(w, 9), weekday(w, 10), ME, [ME, ...leaders, N('Lê Thu Hà')], { location: 'Phòng họp lớn – tầng 5', description: 'Điểm lại số tuần trước, chốt kế hoạch và ngân sách tuần này.' })
  ev('Review camp Team Việt Nam', 0, weekday(w + 3, 14), weekday(w + 3, 15, 30), N('Nguyễn Đức Long'), [ME, N('Nguyễn Đức Long'), N('Bùi Thanh Tâm'), N('Võ Thị Mai'), N('Đặng Quốc Bảo'), N('Ngô Phương Linh')], { meeting_link: 'https://meet.example.com/thn-review' })
}
ev('Đào tạo: Tối ưu camp Advantage+', 1, weekday(1, 15), weekday(1, 17), N('Lê Thu Hà'), [N('Lê Thu Hà'), N('Võ Thị Mai'), N('Đặng Quốc Bảo'), N('Hoàng Gia Huy'), N('Đỗ Khánh Vy'), N('Lý Bảo Ngọc'), N('Cao Minh Đức')], { location: 'Phòng đào tạo', description: 'Chia sẻ kinh nghiệm cấu trúc camp, creative testing và đọc số liệu.' })
ev('Gặp đối tác kho vận Malaysia', 3, weekday(2, 10), weekday(2, 11, 30), ME, [ME, N('Phan Hải Yến'), N('Phạm Minh Châu')], { meeting_link: 'https://meet.example.com/thn-my-logistics' })
ev('Phỏng vấn ứng viên Ads Facebook', 0, weekday(3, 9, 30), weekday(3, 10, 30), N('Lê Thu Hà'), [N('Lê Thu Hà'), N('Nguyễn Đức Long')], { location: 'Phòng họp nhỏ' })
ev('Chốt số liệu tháng với Kế toán', 0, weekday(4, 16), weekday(4, 17), N('Phạm Minh Châu'), [ME, N('Phạm Minh Châu'), N('Hồ Minh Quân'), N('Vũ Thị Lan')])
ev('Onboarding Hoàng Gia Huy', 1, weekday(-6, 14), weekday(-6, 16), N('Lê Thu Hà'), [N('Lê Thu Hà'), N('Hoàng Gia Huy'), N('Nguyễn Đức Long')])
ev('Year End Party 2026', 2, weekday(18, 18), weekday(18, 22), N('Kiều Anh Thư'), ALL.slice(0, 16), { location: 'Nhà hàng Sen Tây Hồ', description: 'Tổng kết năm, trao giải Chiến binh của năm và bốc thăm may mắn 🎉' })
ev('Sinh nhật chị Lê Thu Hà 🎂', 2, weekday((new Date().getDay() + 6) % 7, 0), weekday((new Date().getDay() + 6) % 7, 23, 59), N('Kiều Anh Thư'), [N('Kiều Anh Thư'), N('Lê Thu Hà'), ME], { all_day: true })
ev('Workshop kịch bản video TikTok', 1, weekday(9, 9), weekday(9, 11), N('Bùi Thanh Tâm'), [N('Bùi Thanh Tâm'), N('Đỗ Khánh Vy'), N('Ngô Phương Linh'), N('Tạ Quỳnh Anh')])
ev('Họp chiến lược Q1/2027', 0, weekday(11, 9), weekday(11, 12), ME, [ME, ...leaders, N('Lê Thu Hà'), N('Phạm Minh Châu')], { location: 'Phòng họp lớn – tầng 5' })
ev('Tập gym', 4, weekday(0, 18, 30), weekday(0, 19, 30), ME, [ME])
ev('Tập gym', 4, weekday(2, 18, 30), weekday(2, 19, 30), ME, [ME])

const eventView = (e: E): CalendarEvent => {
  const t = types.find(x => x.id === e.type_id)
  return {
    ...e, type_name: t?.name ?? null, type_color: t?.color ?? null, attachment_count: e.attachments.length,
    attendees: e.attendees.map(a => ({ ...a, full_name: person(a.user_id)?.name ?? '', avatar: null })),
    is_owner: e.created_by === ME.uuid, can_edit: true, my_status: e.attendees.find(a => a.user_id === ME.uuid)?.status ?? null,
  }
}
const findEvent = (id: string) => events.find(e => e.id === id) ?? (() => { throw new HttpError(404, 'Không tìm thấy sự kiện.') })()
function applyEvent(e: E, b: EventBody) {
  Object.assign(e, { title: b.title, description: b.description || null, type_id: b.type_id, start_at: b.start_at, end_at: b.end_at, all_day: b.all_day, location: b.location || null, meeting_link: b.meeting_link || null, reminder_minutes: b.reminder_minutes })
  const ids = [...new Set([e.created_by, ...(b.attendee_ids ?? [])])]
  e.attendees = ids.map(id => e.attendees.find(a => a.user_id === id) ?? { user_id: id, status: id === ME.uuid ? 'accepted' : 'pending' })
  e.attachments = [...e.attachments.filter(a => !(b.removed_attachment_ids ?? []).includes(a.id)), ...(b.attachments_add ?? []).map(a => ({ id: uid(), kind: a.kind, title: a.title, url: a.kind === 'link' ? a.url : '#', document_id: a.kind === 'doc' ? a.document_id : null }))]
}
const CAL = '/api/v1/calendar'
get(`${CAL}/types/`, () => types)
post(`${CAL}/types/`, ({ body }) => { const t = { id: uid(), name: body.name, color: body.color }; types.push(t); return t })
put(`${CAL}/types/:id/`, ({ params, body }) => { const t = types.find(x => x.id === params.id)!; Object.assign(t, body); return t })
del(`${CAL}/types/:id/`, ({ params }) => { const i = types.findIndex(x => x.id === params.id); if (i >= 0) types.splice(i, 1) })
get(`${CAL}/people/`, () => ALL.map(calPerson))
get(`${CAL}/events/`, ({ query }) => { const from = query.get('from') ?? '0000', to = query.get('to') ?? '9999'; return events.filter(e => e.end_at.slice(0, 10) >= from.slice(0, 10) && e.start_at.slice(0, 10) <= to.slice(0, 10)).map(eventView) })
post(`${CAL}/events/`, ({ body }) => { const e: E = { id: uid(), title: '', description: null, type_id: null, start_at: '', end_at: '', all_day: false, location: null, meeting_link: null, reminder_minutes: 15, created_by: ME.uuid, creator_name: ME.name, creator_avatar: null, attendees: [], attachments: [] }; applyEvent(e, body); events.push(e); return eventView(e) })
get(`${CAL}/events/:id/`, ({ params }) => eventView(findEvent(params.id)))
put(`${CAL}/events/:id/`, ({ params, body }) => { const e = findEvent(params.id); applyEvent(e, body); return eventView(e) })
del(`${CAL}/events/:id/`, ({ params }) => { const i = events.findIndex(e => e.id === params.id); if (i >= 0) events.splice(i, 1) })
post(`${CAL}/events/:id/respond/`, ({ params, body }) => { const e = findEvent(params.id); const a = e.attendees.find(x => x.user_id === ME.uuid); if (a) a.status = body.status; else e.attendees.push({ user_id: ME.uuid, status: body.status }); return eventView(e) })
post(`${CAL}/events/:id/attachments/`, ({ params, body }) => { const e = findEvent(params.id); const f = body.files as File | undefined; if (f) e.attachments.push({ id: uid(), kind: 'file', title: f.name, url: '#', mime_type: f.type, size: f.size }); return eventView(e) })

// ================================================================ Ghi chú
const notePerson = (p: DemoPerson): NotePerson => ({ id: p.uuid, user_id: p.uuid, full_name: p.name, username: p.username, position: employee(p).job_title, avatar: null })
const share = (p: DemoPerson, permission: 'view' | 'edit'): NoteShare => ({ id: uid(), shared_with: p.uuid, permission, full_name: p.name, username: p.username, avatar: null })
const folders: NoteFolder[] = [
  { id: uid(), name: 'Kế hoạch kinh doanh', icon: '📈', color: '#6366f1', category: 'work', user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [share(N('Nguyễn Đức Long'), 'view'), share(N('Phạm Minh Châu'), 'edit')], created_at: hoursAgo(900), updated_at: hoursAgo(20) },
  { id: uid(), name: 'Họp & giao ban', icon: '📝', color: '#10b981', category: 'work', user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: hoursAgo(800), updated_at: hoursAgo(5) },
  { id: uid(), name: 'Ý tưởng sản phẩm', icon: '💡', color: '#f59e0b', category: 'work', user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: hoursAgo(700), updated_at: hoursAgo(50) },
  { id: uid(), name: 'Cá nhân', icon: '👤', color: '#ec4899', category: 'personal', user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: hoursAgo(600), updated_at: hoursAgo(70) },
]
const notes: Note[] = []
function note(title: string, content: string, folder: number | null, color: string, h: number, extra: Partial<Note> = {}) {
  notes.push({ id: uid(), title, content, color, is_pinned: 0, is_archived: 0, folder_id: folder === null ? null : folders[folder].id, user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: hoursAgo(h * 2), updated_at: hoursAgo(h), ...extra })
}
note('Mục tiêu Q1/2027', '<h2>Mục tiêu Q1/2027</h2><ul><li>Doanh số toàn công ty: <strong>8,5 tỷ</strong></li><li>%CPQC trung bình &lt; 27%</li><li>Mở thêm thị trường Philippines (thử nghiệm 1 Team)</li></ul><p>Ưu tiên: tuyển thêm 4 nhân sự Ads, chuẩn hoá quy trình test sản phẩm.</p>', 0, '#ffffff', 20, { is_pinned: 1 })
note('Giao ban tuần này', '<p><strong>VN1:</strong> mã M2 tăng tốt, nhân ngân sách 30%.</p><p><strong>VN2:</strong> video UGC CTR 3,8%, nhân rộng mẫu.</p><p><strong>Thái:</strong> landing bảng so sánh giá tăng chốt đơn.</p><p><strong>Malaysia:</strong> cán mốc 1.000 đơn.</p>', 1, '#ffffff', 5, { is_pinned: 1 })
note('Danh sách sản phẩm Tết', '<ol><li>Hộp quà hạt dinh dưỡng</li><li>Nồi lẩu điện mini</li><li>Đèn LED trang trí</li><li>Máy massage cầm tay</li></ol>', 2, '#ffffff', 50)
note('Ngân sách quảng cáo tháng 12', '<p>Tổng ngân sách: <strong>1,2 tỷ</strong>. VN1 35% · VN2 25% · Thái 22% · Malaysia 18%.</p><p>Dự phòng 5% cho mã test mới.</p>', 0, '#ffffff', 30, { shares: [share(N('Phạm Minh Châu'), 'edit')] })
note('Checklist Year End Party', '<ul data-type="taskList"><li data-type="taskItem" data-checked="true">Chốt địa điểm</li><li data-type="taskItem" data-checked="false">Chuẩn bị quà bốc thăm</li><li data-type="taskItem" data-checked="false">Kịch bản trao giải</li></ul>', 1, '#ffffff', 12)
note('Sách nên đọc', '<p>Good to Great · Atomic Habits · Hooked</p>', 3, '#ffffff', 70)
note('Ghi chú cuộc gọi đối tác kho', '<p>Phí lưu kho giảm 8% nếu ký 12 tháng. Hẹn gặp trực tiếp tuần sau.</p>', 1, '#ffffff', 90, { is_archived: 1 })
// One note a Leader shared with the CEO.
notes.push({ id: uid(), title: 'Báo cáo nhanh Team Thái Lan', content: '<p>Tuần này test 4 mẫu landing, mẫu bảng so sánh giá cho tỷ lệ chốt 12,5%.</p>', color: '#ffffff', is_pinned: 0, is_archived: 0, folder_id: null, user_id: N('Trịnh Văn Khoa').uuid, is_owner: 0, my_permission: 'view', shares: [], created_at: hoursAgo(80), updated_at: hoursAgo(40) })

const NB = '/api/v1/notes'
const findNote = (id: string) => notes.find(n => n.id === id) ?? (() => { throw new HttpError(404, 'Không tìm thấy ghi chú.') })()
const findFolder = (id: string) => folders.find(f => f.id === id) ?? (() => { throw new HttpError(404, 'Không tìm thấy thư mục.') })()
get(`${NB}/people/`, () => ALL.filter(p => p.uuid !== ME.uuid).map(notePerson))
get(`${NB}/folders/`, () => folders)
post(`${NB}/folders/`, ({ body }) => { const f: NoteFolder = { id: uid(), ...body, user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: now(), updated_at: now() }; folders.push(f); return f })
put(`${NB}/folders/:id/`, ({ params, body }) => { const f = findFolder(params.id); Object.assign(f, body, { updated_at: now() }); return f })
del(`${NB}/folders/:id/`, ({ params }) => { const i = folders.findIndex(f => f.id === params.id); if (i >= 0) folders.splice(i, 1); notes.forEach(n => { if (n.folder_id === params.id) n.folder_id = null }) })
post(`${NB}/folders/:id/share/`, ({ params, body }) => { const f = findFolder(params.id); const p = person(body.user_id); if (p) f.shares = [...(f.shares ?? []).filter(s => s.shared_with !== p.uuid), share(p, body.permission)]; return { ok: true, shares: f.shares ?? [] } })
del(`${NB}/folders/:id/share/:user/`, ({ params }) => { const f = findFolder(params.id); f.shares = (f.shares ?? []).filter(s => s.shared_with !== params.user); return { ok: true, shares: f.shares } })
get(`${NB}/`, ({ query }) => {
  const archived = query.get('archived') === '1'
  if (query.get('filter') === 'shared') return notes.filter(n => !n.is_owner && !n.is_archived)
  return notes.filter(n => n.is_owner && Boolean(n.is_archived) === archived && (!query.get('folder_id') || n.folder_id === query.get('folder_id')))
    .sort((a, b) => b.is_pinned - a.is_pinned || b.updated_at.localeCompare(a.updated_at))
})
post(`${NB}/`, ({ body }) => { const n: Note = { id: uid(), title: '', content: '', color: '#ffffff', is_pinned: 0, is_archived: 0, folder_id: null, user_id: ME.uuid, is_owner: 1, my_permission: 'edit', shares: [], created_at: now(), updated_at: now(), ...body }; notes.unshift(n); return n })
get(`${NB}/:id/`, ({ params }) => findNote(params.id))
put(`${NB}/:id/`, ({ params, body }) => { const n = findNote(params.id); Object.assign(n, body, { updated_at: now() }); return n })
del(`${NB}/:id/`, ({ params }) => { const i = notes.findIndex(n => n.id === params.id); if (i >= 0) notes.splice(i, 1) })
post(`${NB}/:id/share/`, ({ params, body }) => { const n = findNote(params.id); const p = person(body.user_id); if (p) n.shares = [...(n.shares ?? []).filter(s => s.shared_with !== p.uuid), share(p, body.permission)]; return { ok: true, shares: n.shares ?? [] } })
del(`${NB}/:id/share/:user/`, ({ params }) => { const n = findNote(params.id); n.shares = (n.shares ?? []).filter(s => s.shared_with !== params.user); return { ok: true, shares: n.shares } })

// ================================================================ Giao việc & Tiến độ (tasks / goals / recurrences)
const [VN1, VN2, TH, MY] = TEAMS
const goals: Goal[] = [
  ['Doanh số Team Việt Nam 1 đạt 2 tỷ', VN1, 'month', 72, 6], ['Giảm %CPQC Team Việt Nam 2 xuống 26%', VN2, 'month', 55, 4],
  ['Ra 2 mã win mới tại Thái Lan', TH, 'quarter', 40, 5], ['Malaysia 1.200 đơn trong tháng', MY, 'month', 85, 3],
].map(([title, t, period, progress, count]) => {
  const team = t as typeof VN1
  return { uuid: uid(), title: title as string, description: '', scope: 'team', team: team.uuid, team_name: team.name, period: period as Goal['period'], starts_on: dayFromToday(-8), ends_on: dayFromToday(22), created_by_name: ME.name, is_active: true, progress: progress as number, task_count: count as number, created_at: hoursAgo(200), updated_at: hoursAgo(10) }
})
goals.push({ uuid: uid(), title: 'Doanh số toàn công ty tăng 15%', description: 'Mục tiêu chung tháng này', scope: 'company', team: null, team_name: null, period: 'month', starts_on: dayFromToday(-8), ends_on: dayFromToday(22), created_by_name: ME.name, is_active: true, progress: 64, task_count: 12, created_at: hoursAgo(210), updated_at: hoursAgo(3) })
const workTasks: WorkTask[] = []
function wt(title: string, who: string, goal: number, status: WorkTask['status'], progress: number, due: number) {
  const p = N(who), team = TEAMS.find(t => t.uuid === p.team_uuid) ?? VN1
  const label = { in_progress: 'Đang làm', pending_review: 'Chờ duyệt', completed: 'Hoàn thành', rework: 'Làm lại' }[status]
  workTasks.push({ uuid: uid(), title, description: '', creator: ME.uuid, creator_name: ME.name, assignee: p.uuid, assignee_name: p.name, assignee_code: p.code, team: team.uuid, team_name: team.name, goal: goals[goal].uuid, goal_title: goals[goal].title,
    due_at: `${dayFromToday(due)}T10:00:00Z`, progress, status, status_label: label, review_note: '', recurrence: null, scheduled_for: null, version: 1, attachments: [], can_submit: false, can_review: status === 'pending_review', can_edit: true, can_add_brief: true, can_add_evidence: false, created_at: hoursAgo(100), updated_at: hoursAgo(8) })
}
wt('Tối ưu camp mã M2', 'Võ Thị Mai', 0, 'in_progress', 60, 3); wt('Mở rộng từ khoá Google', 'Đặng Quốc Bảo', 0, 'completed', 100, -2)
wt('Cắt camp ROAS thấp', 'Đỗ Khánh Vy', 1, 'pending_review', 100, 0); wt('Video UGC mới', 'Ngô Phương Linh', 1, 'in_progress', 40, 4)
wt('Test landing tiếng Thái', 'Lý Bảo Ngọc', 2, 'in_progress', 50, 5); wt('Camp Shopee bộ dao kéo', 'Tạ Quỳnh Anh', 3, 'rework', 30, 2)
const recurrences: Recurrence[] = [{ uuid: uid(), title: 'Báo cáo số liệu cuối ngày', description: '', creator_name: ME.name, assignee: N('Nguyễn Đức Long').uuid, assignee_name: 'Nguyễn Đức Long', team: VN1.uuid, team_name: VN1.name, goal: null, frequency: 'daily', frequency_label: 'Hằng ngày', interval: 1, start_at: hoursAgo(300), next_occurrence_at: `${dayFromToday(1)}T10:00:00Z`, deadline_offset_minutes: 480, end_date: null, status: 'active', status_label: 'Đang chạy', can_manage: true, created_at: hoursAgo(300) }]
get('/api/v1/tasks/tasks/', ({ query }) => page(workTasks, query))
get('/api/v1/tasks/tasks/assignment-options/', (): TaskOptions => ({ assignees: ALL.map(p => { const e = employee(p); return { uuid: e.uuid, display_name: e.display_name, employee_code: e.employee_code, team: e.team, team_name: e.team_name } }), teams: TEAMS.map(t => ({ uuid: t.uuid, name: t.name })) }))
post('/api/v1/tasks/tasks/', ({ body }) => { const p = person(body.assignee_uuid) ?? N('Võ Thị Mai'); wt(body.title, p.name, 0, 'in_progress', 0, 3); return workTasks.at(-1)! })
patch('/api/v1/tasks/tasks/:uuid/', ({ params, body }) => { const t = workTasks.find(x => x.uuid === params.uuid)!; Object.assign(t, body, { version: t.version + 1 }); return t })
post('/api/v1/tasks/tasks/:uuid/transition/', ({ params, body }) => { const t = workTasks.find(x => x.uuid === params.uuid)!; const to = body.action === 'submit' ? 'pending_review' : body.action === 'accept' ? 'completed' : 'rework'; Object.assign(t, { status: to, status_label: { pending_review: 'Chờ duyệt', completed: 'Hoàn thành', rework: 'Làm lại' }[to], can_review: to === 'pending_review', progress: to === 'completed' ? 100 : t.progress }); return t })
post('/api/v1/tasks/tasks/:uuid/attachments/', () => [])
get('/api/v1/tasks/goals/', ({ query }) => page(goals, query))
post('/api/v1/tasks/goals/', ({ body }) => { const g: Goal = { uuid: uid(), ...body, team_name: TEAMS.find(t => t.uuid === body.team_uuid)?.name ?? null, team: body.team_uuid, created_by_name: ME.name, is_active: true, progress: 0, task_count: 0, created_at: now(), updated_at: now() }; goals.push(g); return g })
get('/api/v1/tasks/recurrences/', ({ query }) => page(recurrences, query))
post('/api/v1/tasks/recurrences/:uuid/:command/', ({ params }) => { const r = recurrences.find(x => x.uuid === params.uuid)!; r.status = params.command === 'pause' ? 'paused' : params.command === 'stop' ? 'stopped' : 'active'; r.status_label = { paused: 'Tạm dừng', stopped: 'Đã dừng', active: 'Đang chạy' }[r.status]; return r })
