// Bảng tin + thông báo (dashboard). Posts are kept in memory so posting, reacting and commenting work in the demo.
import type { DashboardData, DashboardNotification, FeedAudienceOptions, FeedComment, FeedHighlights, FeedPost, ReactionKind } from '../types'
import { HttpError, del, get, page, patch, post, put, uid } from './server'
import { ME, TEAMS, TODAY } from './org'
import { ALL, ERP_TEAMS, byName, employee, hoursAgo, minsAgo, teamOfPerson } from './erp-base'
import type { DemoPerson } from './org'

const KINDS: ReactionKind[] = ['like', 'love', 'celebrate', 'support', 'insightful']
const counts = (like = 0, love = 0, celebrate = 0, support = 0, insightful = 0) => ({ like, love, celebrate, support, insightful })

type Reacts = { counts: Record<ReactionKind, number>; mine: ReactionKind | null }
type C = { uuid: string; author: DemoPerson; content: string; at: string; parent: string | null; reacts: Reacts; deleted: boolean }
type P = {
  uuid: string; author: DemoPerson; content: string; at: string; official: boolean; pinned: boolean; company: boolean; teams: string[]
  reacts: Reacts; comments: C[]; files: { name: string; type: string; size: number }[]; edited: string | null; shared: string | null; deleted: boolean
}
const N = (name: string) => byName(name)
const comment = (author: string, content: string, minutes: number, likes = 0, parent: string | null = null): C =>
  ({ uuid: uid(), author: N(author), content, at: minsAgo(minutes), parent, reacts: { counts: counts(likes), mine: null }, deleted: false })

const [VN1, VN2, TH, MY] = TEAMS.map(t => t.uuid)
const posts: P[] = []
function add(p: Omit<P, 'uuid' | 'comments' | 'files' | 'edited' | 'shared' | 'deleted' | 'pinned' | 'official' | 'company' | 'teams'> & Partial<P>) {
  const row: P = { uuid: uid(), comments: [], files: [], edited: null, shared: null, deleted: false, pinned: false, official: false, company: true, teams: [], ...p }
  posts.push(row)
  return row
}

const month = TODAY.getMonth() + 1
add({
  author: ME, at: hoursAgo(26), official: true, pinned: true,
  content: `📣 Kế hoạch tháng ${month}/${TODAY.getFullYear()}\n\nCả nhà mình chốt 3 mục tiêu chung cho tháng này:\n1. Doanh số toàn công ty tăng 15% so với tháng trước.\n2. Giữ tỷ lệ chi phí quảng cáo (%CPQC) dưới 28% ở mọi Team.\n3. Mỗi Team ra tối thiểu 2 mã sản phẩm test mới.\n\nLeader các Team cập nhật tiến độ vào Quản lý Task trước 17h thứ Sáu hằng tuần. Cố lên cả nhà! 💪`,
  reacts: { counts: counts(14, 6, 4, 3, 2), mine: 'like' }, files: [{ name: `Ke-hoach-thang-${month}.pdf`, type: 'application/pdf', size: 482_133 }],
  comments: [comment('Nguyễn Đức Long', 'Team VN1 đã nhận mục tiêu, tuần này em gửi bảng phân bổ ngân sách ạ.', 25 * 60, 3), comment('Phan Hải Yến', 'Team Malaysia triển khai ngay ạ 🙌', 24 * 60, 2), comment('Trịnh Văn Khoa', 'Thái Lan sẽ đẩy mạnh 2 mã test mới từ thứ Hai.', 23 * 60, 1)],
})
add({
  author: N('Lê Thu Hà'), at: hoursAgo(3),
  content: '🎉 Chào mừng thành viên mới!\n\nCả nhà cùng chào đón Hoàng Gia Huy gia nhập Team Việt Nam 1 ở vị trí Chuyên viên Test sản phẩm. Huy có 2 năm kinh nghiệm nghiên cứu thị trường và rất mê làm landing page. Chúc Huy nhanh hoà nhập và có những mã win đầu tiên thật sớm nhé!',
  reacts: { counts: counts(9, 7, 11, 0, 0), mine: 'celebrate' },
  comments: [comment('Hoàng Gia Huy', 'Em cảm ơn chị Hà và cả nhà ạ! Rất vui được làm việc cùng mọi người 😊', 150, 6), comment('Nguyễn Đức Long', 'Welcome Huy! Chiều nay team mình onboarding nhé.', 140, 2), comment('Võ Thị Mai', 'Chào em, có gì cần cứ hỏi chị nha!', 120, 1)],
})
add({
  author: N('Nguyễn Đức Long'), at: hoursAgo(6), company: false, teams: [VN1],
  content: '🔥 Cập nhật Team Việt Nam 1 – tuần 2\n\n• Doanh số tuần: 486 triệu (+18% so với tuần trước)\n• %CPQC: 24,6% – thấp nhất từ đầu quý\n• Mã win mới: "Máy massage cổ M2" đạt ROAS 4,1\n\nCảm ơn Mai và Bảo đã tối ưu bộ camp Facebook cực tốt. Tuần sau mình nhân ngân sách mã M2 thêm 30%.',
  reacts: { counts: counts(8, 2, 5, 1, 3), mine: null },
  comments: [comment('Trần Hoàng Nam', 'Rất tốt! Giữ nhịp này nhé VN1.', 5 * 60, 4), comment('Đặng Quốc Bảo', 'Bên Google em cũng vừa mở thêm 2 nhóm từ khoá cho M2 ạ.', 4 * 60, 2)],
})
add({
  author: N('Lê Thu Hà'), at: hoursAgo(1.5), official: true,
  content: '🗓️ Thông báo lịch nghỉ Tết Dương lịch\n\nCông ty nghỉ Tết Dương lịch từ 01/01 đến hết 02/01. Các Team chạy Ads vui lòng sắp lịch trực camp và gửi danh sách người trực cho HR trước ngày 26/12. Bảng phân ca sẽ được cập nhật trong mục Lịch.',
  reacts: { counts: counts(12, 3, 0, 2, 0), mine: null },
  comments: [comment('Bùi Thanh Tâm', 'Team VN2 gửi danh sách trực trong tuần này ạ.', 60, 1)],
})
add({
  author: N('Phan Hải Yến'), at: hoursAgo(28), company: false, teams: [MY],
  content: 'Team Malaysia vừa cán mốc 1.000 đơn trong tháng 🇲🇾🎯 Sớm hơn kế hoạch 5 ngày! Cảm ơn Đức và Quỳnh Anh đã bám camp xuyên cuối tuần. Tối thứ Sáu team mình đi ăn lẩu nhé!',
  reacts: { counts: counts(10, 5, 12, 0, 0), mine: 'love' },
  comments: [comment('Cao Minh Đức', 'Yeahh 🎉 lẩu Thái nha chị!', 27 * 60, 3), comment('Tạ Quỳnh Anh', 'Em đặt bàn luôn ạ 😆', 26 * 60, 2), comment('Trần Hoàng Nam', 'Chúc mừng Team Malaysia! Bữa lẩu công ty mời nhé.', 25 * 60, 8)],
})
add({
  author: N('Đỗ Khánh Vy'), at: hoursAgo(30), company: false, teams: [VN2],
  content: 'Chia sẻ nhanh: mẫu video UGC 15 giây (quay dọc, mở đầu bằng câu hỏi) đang cho CTR 3,8% trên TikTok, gấp đôi mẫu cũ. Em để file mẫu kịch bản bên dưới, cả team tham khảo nhé.',
  reacts: { counts: counts(7, 1, 0, 1, 6), mine: 'insightful' }, files: [{ name: 'Kich-ban-UGC-15s.docx', type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', size: 58_214 }],
  comments: [comment('Ngô Phương Linh', 'Hay quá Vy, mai chị áp dụng cho mã nồi chiên.', 29 * 60, 1)],
})
add({
  author: N('Kiều Anh Thư'), at: hoursAgo(50),
  content: '☕ Góc văn phòng: máy pha cà phê mới đã lắp ở pantry tầng 5. Cả nhà dùng xong nhớ tráng cốc giúp nhau nhé. Hạt cà phê sẽ được bổ sung mỗi thứ Hai.',
  reacts: { counts: counts(15, 9, 2, 0, 0), mine: 'love' },
  comments: [comment('Mai Anh Tuấn', 'Tuyệt vời, buổi sáng có động lực hẳn ☕', 48 * 60, 2)],
})
add({
  author: N('Trịnh Văn Khoa'), at: hoursAgo(74), company: false, teams: [TH],
  content: 'Team Thái Lan tuần này test 4 mẫu landing page mới, mẫu có bảng so sánh giá cho tỷ lệ chốt đơn tăng từ 9% lên 12,5%. Ngọc tổng hợp kết quả và chia sẻ lại cho các Team khác nhé.',
  reacts: { counts: counts(6, 0, 2, 1, 4), mine: null },
  comments: [comment('Lý Bảo Ngọc', 'Dạ em sẽ gửi báo cáo chi tiết trong hôm nay ạ.', 73 * 60, 1)],
})
add({
  author: N('Phạm Minh Châu'), at: hoursAgo(98), official: true,
  content: 'Nhắc lịch kế toán: các đề nghị thanh toán chi phí quảng cáo tháng này vui lòng gửi qua mục Yêu cầu trước ngày 25. Đề nghị cần kèm hoá đơn hoặc ảnh chụp giao dịch. Cảm ơn cả nhà!',
  reacts: { counts: counts(9, 0, 0, 2, 1), mine: null },
})
add({
  author: N('Bùi Thanh Tâm'), at: hoursAgo(122), company: false, teams: [VN2],
  content: 'Chúc mừng Linh đạt danh hiệu "Chiến binh tháng" của Team Việt Nam 2 🏆 với doanh số cá nhân cao nhất team và tỷ lệ hoàn đơn thấp nhất. Phần thưởng 50 sao đã được cấp, Linh đổi quà nhé!',
  reacts: { counts: counts(11, 4, 9, 0, 0), mine: 'celebrate' },
  comments: [comment('Ngô Phương Linh', 'Em cảm ơn anh Tâm và cả team ạ 🥰', 120 * 60, 3)],
})

// ---------------------------------------------------------------- serialisers
const name = (p: DemoPerson) => p.name
function toComment(c: C, all: C[], viewer = ME.uuid): FeedComment {
  return {
    uuid: c.uuid, author_name: c.deleted ? '' : name(c.author), author_code: c.author.code, parent: c.parent, content: c.deleted ? '' : c.content,
    deleted_at: c.deleted ? c.at : null, deletion_mode: c.deleted ? 'author' : '', reaction_summary: { counts: { ...c.reacts.counts }, mine: c.reacts.mine },
    replies: all.filter(r => r.parent === c.uuid).map(r => toComment(r, all, viewer)), can_delete: c.author.uuid === viewer || true, created_at: c.at,
  }
}
function toPost(p: P): FeedPost {
  const shared = p.shared ? posts.find(x => x.uuid === p.shared) : null
  return {
    uuid: p.uuid, author: p.author.uuid, author_name: p.author.name, author_code: p.author.code, content: p.content,
    company_scope: p.company, audience_employees: [], audience_employee_names: [], audience_teams: p.teams,
    audience_team_names: p.teams.map(t => ERP_TEAMS.find(x => x.uuid === t)?.name.replace(/^Team /, '') ?? ''), is_official: p.official,
    shared_post: shared ? { uuid: shared.uuid, author_name: shared.author.name, content: shared.content, available: !shared.deleted, created_at: shared.at } : null,
    attachments: p.files.map((f, i) => ({ uuid: `${p.uuid}-f${i}`, original_name: f.name, content_type: f.type, size: f.size, download_url: '#' })),
    comments: p.comments.filter(c => !c.parent).map(c => toComment(c, p.comments)), reaction_summary: { counts: { ...p.reacts.counts }, mine: p.reacts.mine },
    deleted_at: null, deletion_mode: '', can_delete: true, pinned: p.pinned, can_pin: true, can_edit: p.author.uuid === ME.uuid, edited_at: p.edited, created_at: p.at,
  }
}
const visible = () => posts.filter(p => !p.deleted).sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.at.localeCompare(a.at))
const findPost = (uuid: string) => posts.find(p => p.uuid === uuid && !p.deleted) ?? (() => { throw new HttpError(404, 'Bài viết không còn.') })()
const findComment = (uuid: string) => { for (const p of posts) { const c = p.comments.find(x => x.uuid === uuid); if (c) return c } throw new HttpError(404, 'Bình luận không còn.') }
function react(r: Reacts, kind: ReactionKind | null) {
  if (r.mine) r.counts[r.mine] = Math.max(0, r.counts[r.mine] - 1)
  r.mine = kind
  if (kind) r.counts[kind] += 1
}

get('/api/v1/feed/posts/', ({ query }) => {
  const filter = query.get('filter') ?? ''
  const rows = visible().filter(p => filter === 'official' ? p.official : filter === 'team' ? !p.company : true)
  return page(rows.map(toPost), query, 8)
})
post('/api/v1/feed/posts/', ({ body }) => {
  const parse = (v: unknown) => { try { return JSON.parse(String(v ?? '[]')) as string[] } catch { return [] } }
  const company = String(body?.company_scope) !== 'false'
  const file = body?.attachments instanceof File ? body.attachments as File : null
  const p = add({ author: ME, at: new Date().toISOString(), content: String(body?.content ?? ''), official: String(body?.is_official) === 'true', company, teams: company ? [] : parse(body?.team_uuids), reacts: { counts: counts(), mine: null }, files: file ? [{ name: file.name, type: file.type, size: file.size }] : [] })
  return toPost(p)
})
patch('/api/v1/feed/posts/:uuid/', ({ params, body }) => { const p = findPost(params.uuid); p.content = body.content; p.edited = new Date().toISOString(); return toPost(p) })
del('/api/v1/feed/posts/:uuid/', ({ params }) => { findPost(params.uuid).deleted = true })
put('/api/v1/feed/posts/:uuid/pin/', ({ params }) => { const p = findPost(params.uuid); if (posts.filter(x => x.pinned && !x.deleted).length >= 3) throw new HttpError(400, 'Chỉ ghim tối đa 3 bài.'); p.pinned = true; return toPost(p) })
del('/api/v1/feed/posts/:uuid/pin/', ({ params }) => { findPost(params.uuid).pinned = false })
put('/api/v1/feed/posts/:uuid/reaction/', ({ params, body }) => { react(findPost(params.uuid).reacts, KINDS.includes(body.kind) ? body.kind : 'like') })
del('/api/v1/feed/posts/:uuid/reaction/', ({ params }) => { react(findPost(params.uuid).reacts, null) })
post('/api/v1/feed/posts/:uuid/comments/', ({ params, body }) => {
  const p = findPost(params.uuid)
  const c: C = { uuid: uid(), author: ME, content: body.content, at: new Date().toISOString(), parent: body.parent_uuid ?? null, reacts: { counts: counts(), mine: null }, deleted: false }
  p.comments.push(c)
  return toComment(c, p.comments)
})
post('/api/v1/feed/posts/:uuid/share/', ({ params, body }) => {
  const src = findPost(params.uuid)
  return toPost(add({ author: ME, at: new Date().toISOString(), content: body.content ?? '', shared: src.uuid, company: body.company_scope, teams: body.team_uuids ?? [], reacts: { counts: counts(), mine: null } }))
})
del('/api/v1/feed/comments/:uuid/', ({ params }) => { findComment(params.uuid).deleted = true })
put('/api/v1/feed/comments/:uuid/reaction/', ({ params, body }) => { react(findComment(params.uuid).reacts, body.kind ?? 'like') })
del('/api/v1/feed/comments/:uuid/reaction/', ({ params }) => { react(findComment(params.uuid).reacts, null) })

get('/api/v1/feed/audience-options/', (): FeedAudienceOptions => ({
  employees: ALL.map(p => { const e = employee(p); return { uuid: p.uuid, employee_code: p.code, display_name: p.name, team_uuid: e.team, team_name: e.team_name } }),
  teams: ERP_TEAMS.map(t => ({ uuid: t.uuid, code: t.code, name: t.name })),
}))
get('/api/v1/feed/highlights/', (): FeedHighlights => {
  const m = TODAY.getMonth() + 1, d = TODAY.getDate()
  const birthdays = ALL.filter(p => Number(p.birthday.slice(5, 7)) === m && Number(p.birthday.slice(8, 10)) >= d)
    .map(p => ({ employee_uuid: p.uuid, display_name: p.name, team_name: teamOfPerson(p)?.replace(/^Team /, '') ?? null, job_title: employee(p).job_title, day: Number(p.birthday.slice(8, 10)), month: m, is_today: Number(p.birthday.slice(8, 10)) === d }))
    .sort((a, b) => a.day - b.day)
  const newest = [...ALL].sort((a, b) => b.joined_on.localeCompare(a.joined_on))[0]
  return { birthdays, newcomers: [{ employee_uuid: newest.uuid, display_name: newest.name, team_name: teamOfPerson(newest)?.replace(/^Team /, '') ?? null, job_title: employee(newest).job_title === 'Test' ? 'Chuyên viên Test' : employee(newest).job_title, joined_on: newest.joined_on }] }
})

// ---------------------------------------------------------------- notifications (bell) and dashboard
const notes: DashboardNotification[] = ([
  ['approval', 'Yêu cầu', 'Đề nghị thanh toán chờ bạn duyệt', 'Thanh toán chi phí quảng cáo Facebook tuần 2 – Team Việt Nam 1 · 185.000.000 ₫', 'approval', 18, false],
  ['approval', 'Yêu cầu', 'Duyệt chủ trương chờ bạn duyệt', 'Mua 3 màn hình 27 inch cho Team Thái Lan · 12.600.000 ₫', 'approval', 42, false],
  ['feed', 'Bảng tin', 'Lê Thu Hà đăng thông báo chính thức', 'Thông báo lịch nghỉ Tết Dương lịch', 'post', 90, false],
  ['task', 'Quản lý Task', 'Nguyễn Đức Long gửi Task chờ duyệt', 'Báo cáo hiệu quả mã M2 tuần 2', 'taskboard_task', 160, false],
  ['leave', 'Nghỉ & Công', 'Đơn nghỉ mới chờ duyệt', 'Phan Hải Yến xin nghỉ 1 ngày (12/12)', 'leave', 300, true],
  ['recognition', 'Ghi nhận', 'Bạn được nhắc trong một ghi nhận', 'Team Malaysia cán mốc 1.000 đơn', 'recognition', 26 * 60, true],
  ['calendar', 'Lịch', 'Lời mời họp: Giao ban tuần', 'Thứ Hai 09:00 · Phòng họp lớn', 'calendar', 30 * 60, true],
] as const).map(([kind, kind_label, title, body, target_type, minutes, read]) => ({
  uuid: uid(), kind: kind === 'calendar' ? 'feed' : kind, kind_label, title, body, target_type, target_uuid: null, is_read: read, read_at: read ? minsAgo(minutes - 5) : null, created_at: minsAgo(minutes),
}))

get('/api/v1/dashboard/', (): DashboardData => ({
  general: {
    guides: [{ id: 'profile', title: 'Cập nhật hồ sơ', body: 'Kiểm tra ngày sinh và địa chỉ để HR gửi lời chúc đúng ngày.', target: 'profile' }],
    company_posts: visible().filter(p => p.company).slice(0, 4).map(p => ({ uuid: p.uuid, author_name: p.author.name, content: p.content, is_official: p.official, attachment_count: p.files.length, created_at: p.at })),
  },
  private: { notifications: notes, unread_count: notes.filter(n => !n.is_read).length, warnings: [] },
}))
post('/api/v1/dashboard/notifications/read-all/', () => { notes.forEach(n => { n.is_read = true; n.read_at = new Date().toISOString() }) })
post('/api/v1/dashboard/notifications/:uuid/read/', ({ params }) => { const n = notes.find(x => x.uuid === params.uuid); if (n) { n.is_read = true; n.read_at = new Date().toISOString() } })

export { VN1, VN2, TH, MY }
