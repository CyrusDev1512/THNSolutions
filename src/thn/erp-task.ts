// @ts-nocheck
// "Quản lý Task": the HR app's task page. Left: Tất cả / Cá nhân / Được chỉ định and the task groups (Cá nhân, Công
// việc, Được chia sẻ). Right: status chips, filters, then a Kanban of six columns (cards drag between them) or a list;
// a group opens its own panel with its types. A task opens a drawer: status, approval, people, files, comments.
import css from './erp-task.css?inline'
import { TODAY, NOW, dOf, fd, esc, ico, I } from './erp-kit'

const NOWT = `${TODAY}T${NOW}`
const ST = { todo: ['Cần làm', '#64748B'], in_progress: ['Đang làm', '#2563EB'], review: ['Chờ duyệt', '#D97706'], done: ['Hoàn thành', '#059669'], on_hold: ['Tạm ngừng', '#EA580C'], cancelled: ['Đã hủy', '#DC2626'] }
const PR = { low: ['↓', 'Thấp', 'gray'], normal: ['→', 'Bình thường', 'blue'], high: ['↑', 'Cao', 'orange'], urgent: ['🔥', 'Khẩn', 'red'] }
const COLORS = ['#6366f1', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#ec4899', '#84cc16', '#64748b'], ICONS = ['📋', '💼', '🎯', '📣', '💰', '🎉', '🧾', '🛠️', '📦', '⭐']
const days = (a, b) => Math.round((dOf(a) - dOf(b)) / 864e5)
const ago = t => { const m = (Date.parse(NOWT) - Date.parse(t)) / 60000; return m < 1 ? 'vừa xong' : m < 60 ? `${Math.floor(m)} phút trước` : m < 1440 ? `${Math.floor(m / 60)} giờ trước` : `${Math.floor(m / 1440)} ngày trước` }
const fdt = t => `${fd(t)} ${t.slice(11, 16)}`

export function mountTask(k) {
  const { R, $, ME, PEOPLE, who, face, fold, badge } = k
  k.css(css)
  R.querySelector('.z-layer').insertAdjacentHTML('beforeend', '<div id="tkDrawer"></div>')
  const GROUPS = [
    { id: 1, name: 'Việc riêng', icon: '⭐', color: '#6366f1', kind: 'personal', owner: 'THN001', members: [], types: [] },
    { id: 2, name: 'Điều hành công ty', icon: '💼', color: '#3b82f6', kind: 'work', owner: 'THN001', members: ['THN004', 'THN012', 'THN017', 'THN022', 'THN002', 'THN003'], types: [{ id: 21, name: 'Báo cáo tuần', approve: 1, who: 'all', fields: [['Tuần', 'Số']] }, { id: 22, name: 'Ngân sách', approve: 1, who: 'all', fields: [['Số tiền', 'Tiền'], ['Tháng', 'Số']] }, { id: 23, name: 'Tuyển dụng', approve: 0, who: 'all', fields: [] }] },
    { id: 3, name: 'Year End Party', icon: '🎉', color: '#ec4899', kind: 'work', owner: 'THN001', members: ['THN002', 'THN022', 'THN021'], types: [] },
    { id: 4, name: 'Marketing Việt Nam', icon: '📣', color: '#10b981', kind: 'work', owner: 'THN004', members: ['THN001', 'THN005', 'THN006', 'THN007', 'THN008', 'THN010', 'THN011'], types: [{ id: 41, name: 'Mẫu quảng cáo', approve: 1, who: 'all', fields: [] }, { id: 42, name: 'Tối ưu tài khoản', approve: 0, who: 'all', fields: [] }] },
    { id: 5, name: 'Kế toán', icon: '🧾', color: '#f59e0b', kind: 'work', owner: 'THN003', members: ['THN001', 'THN009', 'THN021'], types: [] },
  ]
  const C = (by, at, text) => ({ by, at, text })
  const TASKS = [
    { id: 1, title: 'Chốt ngân sách quảng cáo tháng 1/2027', desc: 'Tổng hợp đề xuất của 3 Team, so với kết quả tháng 12.', status: 'in_progress', pri: 'urgent', due: '2026-12-11T17:00', group: 2, type: 22, by: 'THN001', to: ['THN003', 'THN022'], files: ['Ngan-sach-T1.xlsx'], at: '2026-12-07T09:10', up: '2026-12-11T08:40', comments: [C('THN003', '2026-12-10T16:20', 'Team Việt Nam và Malaysia đã gửi, còn chờ Thái Lan.'), C('THN022', '2026-12-11T08:40', 'Em đã nhắc chị Ngọc, trước 14:00 có.')] },
    { id: 2, title: 'Báo cáo tuần 50 — Team Việt Nam', desc: 'Doanh số, %CPQC, 3 mã vượt ngưỡng.', status: 'review', pri: 'high', due: '2026-12-11T12:00', group: 2, type: 21, by: 'THN001', to: ['THN004'], files: ['Bao-cao-tuan-50-VN.pdf'], at: '2026-12-08T08:00', up: '2026-12-11T09:32', comments: [C('THN004', '2026-12-11T09:32', 'Em gửi báo cáo, nhờ anh duyệt.')] },
    { id: 3, title: 'Báo cáo tuần 50 — Team Thái Lan', desc: '', status: 'review', pri: 'normal', due: '2026-12-11T12:00', group: 2, type: 21, by: 'THN001', to: ['THN012'], files: ['Bao-cao-tuan-50-TH.pdf'], at: '2026-12-08T08:00', up: '2026-12-11T09:50', comments: [] },
    { id: 4, title: 'Báo cáo tuần 50 — Team Malaysia', desc: '', status: 'in_progress', pri: 'normal', due: '2026-12-11T12:00', group: 2, type: 21, by: 'THN001', to: ['THN017'], files: [], at: '2026-12-08T08:00', up: '2026-12-10T17:15', comments: [] },
    { id: 5, title: 'Tuyển 2 nhân sự Ads Facebook', desc: 'Đăng tin, lọc hồ sơ, xếp lịch phỏng vấn tuần 51.', status: 'in_progress', pri: 'high', due: '2026-12-18T18:00', group: 2, type: 23, by: 'THN001', to: ['THN002'], files: [], at: '2026-12-01T10:00', up: '2026-12-10T11:00', comments: [C('THN002', '2026-12-10T11:00', 'Đã có 14 hồ sơ, 5 hồ sơ đạt vòng đầu.')] },
    { id: 6, title: 'Đối soát COD tháng 11 với đơn vị vận chuyển', desc: '', status: 'in_progress', pri: 'high', due: '2026-12-09T18:00', group: 5, type: 0, by: 'THN003', to: ['THN009', 'THN001'], files: ['COD-T11.xlsx', 'Bien-ban-doi-soat.docx'], at: '2026-12-02T09:00', up: '2026-12-10T15:45', comments: [C('THN009', '2026-12-10T15:45', 'Còn lệch 12 đơn, đang chờ bên vận chuyển trả lời.')] },
    { id: 7, title: 'Duyệt mẫu quảng cáo tháng 1', desc: '6 mẫu video, 4 mẫu ảnh.', status: 'todo', pri: 'normal', due: '2026-12-12T17:00', group: 4, type: 41, by: 'THN004', to: ['THN001'], files: ['Mau-QC-T1.zip'], at: '2026-12-10T14:00', up: '2026-12-10T14:00', comments: [] },
    { id: 8, title: 'Chọn địa điểm Year End Party', desc: '', status: 'done', pri: 'normal', due: '2026-12-05T17:00', group: 3, type: 0, by: 'THN001', to: ['THN002'], files: [], at: '2026-11-25T09:00', up: '2026-12-04T16:10', done_at: '2026-12-04T16:10', comments: [C('THN002', '2026-12-04T16:10', 'Đã đặt cọc nhà hàng Riverside, 27/12.')] },
    { id: 9, title: 'Lên chương trình và quà Year End Party', desc: '', status: 'todo', pri: 'normal', due: '2026-12-20T17:00', group: 3, type: 0, by: 'THN001', to: ['THN002', 'THN022'], files: [], at: '2026-12-05T09:00', up: '2026-12-05T09:00', comments: [] },
    { id: 10, title: 'Gia hạn hợp đồng thuê văn phòng 2027', desc: 'Bản nháp ở Tài liệu › Hợp đồng.', status: 'todo', pri: 'high', due: '2026-12-15T17:00', group: 2, type: 0, by: 'THN001', to: ['THN002'], files: [], at: '2026-12-09T10:30', up: '2026-12-09T10:30', comments: [] },
    { id: 11, title: 'Đọc lại kế hoạch Q1/2027', desc: '', status: 'todo', pri: 'low', due: '2026-12-13T20:00', group: 1, type: 0, by: 'THN001', to: [], files: [], at: '2026-12-10T21:00', up: '2026-12-10T21:00', comments: [] },
    { id: 12, title: 'Gọi lại đối tác GiaoNhanh về phí tuyến Malaysia', desc: '', status: 'todo', pri: 'normal', due: '2026-12-11T15:00', group: 1, type: 0, by: 'THN001', to: [], files: [], at: '2026-12-10T11:40', up: '2026-12-10T11:40', comments: [] },
    { id: 13, title: 'Tối ưu tài khoản Google Việt Nam', desc: '3 tài khoản %CPQC trên 35%.', status: 'in_progress', pri: 'high', due: '2026-12-14T18:00', group: 4, type: 42, by: 'THN004', to: ['THN006'], files: [], at: '2026-12-08T09:00', up: '2026-12-10T10:00', comments: [] },
    { id: 14, title: 'Mở thị trường Philippines: khảo sát', desc: '', status: 'on_hold', pri: 'low', due: '', group: 2, type: 0, by: 'THN001', to: ['THN017'], files: [], at: '2026-11-10T09:00', up: '2026-11-28T09:00', comments: [C('THN001', '2026-11-28T09:00', 'Tạm dừng tới hết Q1.')] },
    { id: 15, title: 'Đổi nhà cung cấp hộp đóng gói', desc: '', status: 'cancelled', pri: 'normal', due: '2026-11-30T17:00', group: 2, type: 0, by: 'THN001', to: ['THN022'], files: [], at: '2026-11-12T09:00', up: '2026-11-26T14:00', comments: [] },
    { id: 16, title: 'Quyết toán thuế quý 4: chuẩn bị hồ sơ', desc: '', status: 'todo', pri: 'normal', due: '2026-12-25T17:00', group: 5, type: 0, by: 'THN003', to: ['THN009'], files: [], at: '2026-12-09T08:30', up: '2026-12-09T08:30', comments: [] },
    { id: 18, title: 'Đề xuất ngân sách Team Malaysia tháng 1', desc: 'Tăng 12% so với tháng 12, thêm 2 tài khoản.', status: 'review', pri: 'high', due: '2026-12-11T17:00', group: 2, type: 22, by: 'THN001', to: ['THN017'], files: ['De-xuat-MY-T1.xlsx'], at: '2026-12-08T09:20', up: '2026-12-11T09:05', comments: [] },
    { id: 19, title: 'Cập nhật bảng mã Ads cho người mới', desc: '', status: 'todo', pri: 'normal', due: '2026-12-12T12:00', group: 4, type: 0, by: 'THN004', to: ['THN007'], files: [], at: '2026-12-10T09:00', up: '2026-12-10T09:00', comments: [] },
    { id: 20, title: 'Kiểm lại 3 tài khoản Google đang tắt', desc: '', status: 'in_progress', pri: 'urgent', due: '2026-12-11T16:00', group: 4, type: 42, by: 'THN001', to: ['THN006', 'THN004'], files: [], at: '2026-12-11T08:10', up: '2026-12-11T09:40', comments: [C('THN006', '2026-12-11T09:40', 'Hai tài khoản đã bật lại, còn một tài khoản chờ xác minh.')] },
    { id: 21, title: 'Đặt quà Tết cho đối tác', desc: '', status: 'todo', pri: 'low', due: '2026-12-22T17:00', group: 2, type: 0, by: 'THN001', to: ['THN022'], files: [], at: '2026-12-09T15:00', up: '2026-12-09T15:00', comments: [] },
    { id: 17, title: 'Tổng kết tháng 11 gửi toàn công ty', desc: '', status: 'done', pri: 'normal', due: '2026-12-03T17:00', group: 2, type: 0, by: 'THN001', to: ['THN022'], files: ['Tong-ket-T11.pdf'], at: '2026-11-30T09:00', up: '2026-12-03T15:20', done_at: '2026-12-03T15:20', comments: [] },
  ]
  let nav = 'all', gid = 0, tid = 0, view = 'kanban', q = '', from = '', to = '', creator = '', sort = 'new', pri = '', open = 0, seq = 60, f = null, fq = '', g = null, ty = null, drag = 0
  const st = new Set()
  const task = id => TASKS.find(t => t.id === id), group = id => GROUPS.find(x => x.id === id), typeOf = t => group(t.group)?.types.find(x => x.id === t.type)
  const openSt = t => !['done', 'cancelled'].includes(t.status)
  const scope = () => gid ? TASKS.filter(t => t.group === gid && (!tid || t.type === tid) && (!pri || t.pri === pri)) : TASKS.filter(t => nav === 'all' || (nav === 'mine' ? t.by === ME.code : t.to.includes(ME.code)))
  const filtered = () => { const s = fold(q.trim()); return scope().filter(t => (!s || fold(t.title).includes(s)) && (!from || t.at.slice(0, 10) >= from) && (!to || t.at.slice(0, 10) <= to) && (!creator || t.by === creator)).sort((a, b) => (sort === 'new' ? -1 : 1) * a.at.localeCompare(b.at)) }
  const due = t => { if (!t.due) return ''; const n = days(t.due, TODAY), d = `${t.due.slice(8, 10)}/${t.due.slice(5, 7)}`
    return !openSt(t) ? `<span class="tk-due">${d}</span>` : n < 0 ? `<span class="tk-due bad">Trễ ${-n}d</span>` : n === 0 ? '<span class="tk-due warn">Hôm nay</span>' : n <= 2 ? `<span class="tk-due soon">Còn ${n}d</span>` : `<span class="tk-due">${d}</span>` }
  const stack = (codes, n = 3) => codes.length ? `<span class="cl-stack">${codes.slice(0, n).map(c => `<span class="face" title="${who(c).name}">${k.ini(who(c).name)}</span>`).join('')}${codes.length > n ? `<i>+${codes.length - n}</i>` : ''}</span>` : ''
  const prio = t => `<span class="tk-pr ${PR[t.pri][2]}" title="${PR[t.pri][1]}">${PR[t.pri][0]}</span>`
  const stDot = s => `<i class="tk-dot" style="background:${ST[s][1]}"></i>`
  const stBadge = s => `<span class="tk-st" style="color:${ST[s][1]};background:color-mix(in srgb, ${ST[s][1]} 12%, #fff)">${stDot(s)}${ST[s][0]}</span>`

  /* ── Page ── */
  function side() {
    const n = key => TASKS.filter(t => key === 'all' || (key === 'mine' ? t.by === ME.code : t.to.includes(ME.code))).length
    const item = (key, icon, label) => `<button aria-pressed="${!gid && nav === key}" data-tk="nav:${key}">${ico(I[icon], 'sm')}<b>${label}</b><small>${n(key)}</small></button>`
    const sec = (title, list, add) => `<h4>${title}${add ? `<button data-tk="gnew:${add}" title="Tạo nhóm mới">${ico(I.plus, 'xs')}</button>` : ''}</h4>${list.map(x => `<button class="grp" aria-pressed="${gid === x.id}" data-tk="group:${x.id}"><span class="tile" style="background:${x.color}">${x.icon}</span><span><b>${esc(x.name)}</b><small>${x.kind === 'personal' ? '' : `${x.members.length + 1} thành viên · `}${TASKS.filter(t => t.group === x.id).length} task</small></span></button>`).join('') || '<p>Chưa có nhóm</p>'}`
    return `<aside class="tk-side"><h3>Quản lý Task</h3><nav>${item('all', 'list', 'Tất cả')}${item('mine', 'star', 'Cá nhân')}${item('assigned', 'flag', 'Được chỉ định')}</nav>
      <div class="groups">${sec('Cá nhân', GROUPS.filter(x => x.kind === 'personal'), 'personal')}${sec('Công việc', GROUPS.filter(x => x.kind === 'work' && x.owner === ME.code), 'work')}${sec('Được chia sẻ', GROUPS.filter(x => x.owner !== ME.code))}</div></aside>`
  }
  function card(t) {
    return `<article class="tk-card" draggable="true" data-tk-drag="${t.id}" data-tk="open:${t.id}"><div class="top">${prio(t)}<b>${esc(t.title)}</b></div>${t.desc ? `<p>${esc(t.desc)}</p>` : ''}
      <div class="foot">${stack(t.to)}<span class="z-grow"></span>${t.files.length ? `<span>${ico(I.clip, 'xs')}${t.files.length}</span>` : ''}${t.comments.length ? `<span>${ico(I.msg, 'xs')}${t.comments.length}</span>` : ''}${due(t)}</div></article>`
  }
  const kanban = list => `<div class="tk-board">${Object.entries(ST).filter(([s]) => !st.size || st.has(s)).map(([s, [l, c]]) => { const col = list.filter(t => t.status === s)
    return `<section class="tk-col" data-tk-col="${s}"><header>${stDot(s)}<b>${l}</b><small>${col.length}</small></header><div class="list">${col.map(card).join('') || '<p class="empty"><span>Trống</span><span class="drop">+ Thả vào đây</span></p>'}</div></section>` }).join('')}</div>`
  const row = (t, own) => `<div class="tk-row" data-tk="open:${t.id}"><button class="circ ${t.status}" style="--c:${ST[t.status][1]}" data-tk="tick:${t.id}" title="${ST[t.status][0]}">${t.status === 'done' ? ico(I.check, 'xs') : ''}</button>
      <div class="z-grow"><b class="${t.status === 'done' ? 'done' : ''}">${esc(t.title)}</b><small>${prio(t)} ${PR[t.pri][1]}${group(t.group) && !gid ? ` · ${group(t.group).icon} ${esc(group(t.group).name)}` : ''}${typeOf(t) ? ` · 📌 ${esc(typeOf(t).name)}` : ''}${t.due ? ` · 🗓 ${fdt(t.due)}` : ''}${t.done_at ? ` · ✅ ${fdt(t.done_at)}` : ''}</small></div>
      ${own && t.status === 'review' ? `<button class="z-link ok line" data-tk="approve:${t.id}">✅ Duyệt</button><button class="z-link bad line" data-tk="reject:${t.id}">↩ Từ chối</button>` : ''}${stack(t.to)}${stBadge(t.status)}${due(t)}</div>`
  const listView = (list, own) => `<div class="z-card flush tk-list">${list.filter(t => !st.size || st.has(t.status)).map(t => row(t, own)).join('') || '<p class="z-none">Chưa có task nào</p>'}</div>`
  function main() {
    const all = filtered(), x = group(gid), own = x?.owner === ME.code, any = q || from || to || creator || st.size
    const chips = `<div class="tk-chips">${Object.entries(ST).map(([s, [l, c]]) => `<button aria-pressed="${st.has(s)}" style="--c:${c}" data-tk="st:${s}">${stDot(s)}${l}<small>${all.filter(t => t.status === s).length}</small></button>`).join('')}<label class="z-find">${ico(I.search, 'sm')}<input id="tkFind" value="${esc(q)}" placeholder="Tìm task..." aria-label="Tìm task"></label></div>`
    const filters = `<div class="tk-filters"><label>Từ<input class="z-in auto sm" type="date" value="${from}" data-tk-f="from"></label><label>Đến<input class="z-in auto sm" type="date" value="${to}" data-tk-f="to"></label>
        <select class="z-in auto sm" data-tk-f="creator"><option value="">👤 Tất cả người tạo</option>${[...new Set(TASKS.map(t => t.by))].map(c => `<option value="${c}" ${creator === c ? 'selected' : ''}>${who(c).name}</option>`).join('')}</select>
        ${x ? `<select class="z-in auto sm" data-tk-f="pri"><option value="">Tất cả ưu tiên</option>${Object.entries(PR).map(([v, p]) => `<option value="${v}" ${pri === v ? 'selected' : ''}>${p[0]} ${p[1]}</option>`).join('')}</select>` : ''}
        <button class="btn sm" data-tk="sort">${sort === 'new' ? '↓ Mới nhất' : '↑ Cũ nhất'}</button>${any ? '<button class="z-link bad" data-tk="clear">Xóa bộ lọc</button>' : ''}</div>`
    const toggle = `<div class="z-toggle soft"><button aria-pressed="${view === 'kanban'}" data-tk="view:kanban" title="Kanban">${ico(I.grid, 'sm')}</button><button aria-pressed="${view === 'list'}" data-tk="view:list" title="Danh sách">${ico(I.list, 'sm')}</button></div>`
    const head = x ? `<header class="tk-head grp"><span class="tile lg" style="background:${x.color}">${x.icon}</span><div class="z-grow"><h2>${esc(x.name)}</h2><p>${x.kind === 'personal' ? '' : `<span>👥 ${x.members.length + 1}</span>`}<span>📌 ${x.types.length}</span><span>📋 ${TASKS.filter(t => t.group === x.id && openSt(t)).length} mở</span>${own ? '' : `<span>Owner: ${who(x.owner).name}</span>`}</p></div>
          ${x.kind === 'personal' ? '' : `<button class="btn sm" data-tk="members">👥 Thành viên</button>`}${own ? `<button class="btn sm" data-tk="types">📌 Phân loại</button><button class="btn ghost icon sm" data-tk="gedit" title="Cài đặt nhóm">${ico(I.gear, 'sm')}</button><button class="btn ghost icon sm" data-tk="gdel" title="Xóa nhóm">${ico(I.trash, 'sm')}</button>` : ''}${toggle}<button class="btn" style="background:${x.color};border-color:${x.color};color:#fff;font-weight:600" data-tk="new">+ Tạo task</button></header>`
      : `<header class="tk-head"><div class="z-grow"><h2>${{ all: 'Tất cả Task', mine: 'Cá nhân', assigned: 'Được chỉ định' }[nav]}</h2><p>${all.length} task · ${all.filter(openSt).length} đang mở</p></div>${toggle}<button class="btn dark" data-tk="new">${ico(I.plus, 'sm')}Tạo task</button></header>`
    const types = x?.types.length ? `<aside class="tk-types"><h4>Phân loại</h4><button aria-pressed="${!tid}" data-tk="type:0">Tất cả<small>${TASKS.filter(t => t.group === gid).length}</small></button>${x.types.map(y => `<button aria-pressed="${tid === y.id}" data-tk="type:${y.id}">📌 ${esc(y.name)}${y.approve ? '<i title="Cần Owner duyệt">✔</i>' : ''}<small>${TASKS.filter(t => t.type === y.id).length}</small></button>`).join('')}</aside>` : ''
    return `${types}<section class="tk-main">${head}${chips}${filters}<div class="tk-area">${view === 'kanban' ? kanban(all) : listView(all, own)}</div></section>`
  }
  function draw() { const sx = $('.tk-board')?.scrollLeft; $('#p-task').innerHTML = `<div class="z"><div class="tk">${side()}${main()}</div></div>`; if (sx && $('.tk-board')) $('.tk-board').scrollLeft = sx; if (open) drawer() }

  /* ── Status and approval ── */
  function setStatus(t, s) {
    const x = group(t.group), ty = typeOf(t)
    if (s === 'done' && ty?.approve && x.owner !== ME.code) { t.status = 'review'; t.up = NOWT; draw(); return k.toast('Task chuyển sang Chờ duyệt — Owner nhóm sẽ xác nhận') }
    t.status = s; t.up = NOWT; t.done_at = s === 'done' ? NOWT : ''; draw(); k.toast('Đã cập nhật trạng thái')
  }
  const approve = t => { t.status = 'done'; t.done_at = t.up = NOWT; t.comments.push(C(ME.code, NOWT, '✅ Đã duyệt hoàn thành')); draw(); k.toast('Đã duyệt hoàn thành!') }
  const reject = t => k.prompt('Lý do từ chối:', why => { t.status = 'in_progress'; t.up = NOWT; t.comments.push(C(ME.code, NOWT, `❌ Từ chối: ${why}`)); draw(); k.toast('Đã từ chối — task quay lại Đang làm') }, 'Nhập lý do...', true, 'Từ chối', 'bad')

  /* ── The drawer of one task ── */
  function drawer() {
    const t = task(open); if (!t) { open = 0; return void ($('#tkDrawer').innerHTML = '') }
    const x = group(t.group), own = x?.owner === ME.code, can = t.by === ME.code || own, typing = $('#tkSay')?.value ?? ''
    $('#tkDrawer').innerHTML = `<div class="z-over" data-tk="shut"></div><aside class="tk-drawer" role="dialog" aria-label="${esc(t.title)}"><header><span class="z-badge ${PR[t.pri][2]}">${PR[t.pri][0]} ${PR[t.pri][1]}</span>${stBadge(t.status)}<span class="z-grow"></span>
        <button class="z-x ${t.follow ? 'on' : ''}" data-tk="follow" title="${t.follow ? 'Bỏ theo dõi' : 'Theo dõi'}">${ico(I.bell, 'sm')}</button>${can ? `<button class="z-x" data-tk="edit:${t.id}" title="Chỉnh sửa">${ico(I.pen, 'sm')}</button><button class="z-x" data-tk="del:${t.id}" title="Xóa">${ico(I.trash, 'sm')}</button>` : ''}<button class="z-x" data-tk="shut" aria-label="Đóng">${ico(I.x)}</button></header>
      <div class="body"><h3>${esc(t.title)}</h3><p class="meta">Tạo bởi <b>${who(t.by).name}</b> · ${ago(t.at)}${x ? ` · ${x.icon} ${esc(x.name)}` : ''}${typeOf(t) ? ` · 📌 ${esc(typeOf(t).name)}` : ''}</p>
        ${t.status === 'review' ? `<div class="tk-approve"><b>⏳ Task đang chờ duyệt hoàn thành</b>${own ? `<span class="z-row"><button class="btn good sm" data-tk="approve:${t.id}">✅ Duyệt hoàn thành</button><button class="btn sm" data-tk="reject:${t.id}">↩ Từ chối</button></span>` : `<small>Owner nhóm (${who(x.owner).name}) sẽ xác nhận</small>`}</div>` : ''}
        <section><h4>Trạng thái</h4><div class="tk-sts">${Object.entries(ST).map(([s, [l, c]]) => `<button aria-pressed="${t.status === s}" style="--c:${c}" data-tk="status:${s}">${l}</button>`).join('')}</div></section>
        <section class="two"><div><h4>Hạn chót</h4><p>${t.due ? `${fdt(t.due)} ${due(t)}` : '—'}</p></div><div><h4>Cập nhật</h4><p>${ago(t.up)}</p></div></section>
        ${t.desc ? `<section><h4>Mô tả</h4><p class="desc">${esc(t.desc)}</p></section>` : ''}
        <section><h4>Người thực hiện (${t.to.length})</h4><div class="tk-people">${t.to.map(c => `<span>${face(who(c).name)}${who(c).name}</span>`).join('') || '<p class="z-mute">Chưa giao cho ai</p>'}</div></section>
        <section><h4>Tài liệu đính kèm (${t.files.length})<button class="z-link pri" data-tk="attach">+ Đính kèm</button></h4>${t.files.map((x, i) => `<div class="tk-file">${ico(I.file, 'sm')}<span class="z-grow">${esc(x)}</span>${can ? `<button class="z-x" data-tk="unfile:${i}" aria-label="Gỡ">${ico(I.x, 'xs')}</button>` : ''}</div>`).join('')}</section>
        <section><h4>Bình luận (${t.comments.length})</h4><div class="tk-cm">${t.comments.map(c => `<div>${face(who(c.by).name)}<div><b>${who(c.by).name}</b><small>${ago(c.at)}</small><p>${esc(c.text).replace(/@([^\s@][^@,.]*?)(?=\s{2}|$|[,.])/g, '<span class="at">@$1</span>')}</p></div></div>`).join('') || '<p class="z-mute z-xs">Chưa có bình luận</p>'}</div></section></div>
      <footer><div id="tkAt" class="dc-drop" hidden></div><textarea class="z-in" id="tkSay" placeholder="Viết bình luận... dùng @ để tag người dùng">${esc(typing)}</textarea><button class="btn pri icon" data-tk="say" aria-label="Gửi">${k.icon('send', 'sm')}</button></footer></aside>`
  }

  /* ── Create / edit a task ── */
  function form() {
    const x = group(f.group), found = fq.trim() ? PEOPLE.filter(p => !f.to.includes(p.code) && fold(p.name).includes(fold(fq.trim()))).slice(0, 6) : []
    return `<div><label class="z-lbl">Tiêu đề *</label><input class="z-in" id="tkTitle" value="${esc(f.title)}" placeholder="Tên công việc..."></div>
      <div><label class="z-lbl">Mô tả</label><textarea class="z-in" id="tkDesc" placeholder="Mô tả chi tiết...">${esc(f.desc)}</textarea></div>
      <div class="z-cols"><div><label class="z-lbl">Mức độ ưu tiên</label><select class="z-in" id="tkPri">${Object.entries(PR).map(([v, p]) => `<option value="${v}" ${f.pri === v ? 'selected' : ''}>${p[0]} ${p[1]}</option>`).join('')}</select></div><div><label class="z-lbl">Hạn hoàn thành</label><input class="z-in" type="datetime-local" id="tkDue" value="${f.due}"></div>
        <div><label class="z-lbl">Nhóm tác vụ</label><select class="z-in" id="tkGroup"><option value="0">— Không có —</option>${GROUPS.map(y => `<option value="${y.id}" ${f.group === y.id ? 'selected' : ''}>${y.icon} ${esc(y.name)}</option>`).join('')}</select></div>
        ${x?.types.length ? `<div><label class="z-lbl">Phân loại</label><select class="z-in" id="tkType"><option value="0">— Không có —</option>${x.types.map(y => `<option value="${y.id}" ${f.type === y.id ? 'selected' : ''}>📌 ${esc(y.name)}${y.approve ? ' (cần duyệt)' : ''}</option>`).join('')}</select></div>` : ''}</div>
      ${f.id ? `<div><label class="z-lbl">Trạng thái</label><div class="tk-sts">${Object.entries(ST).map(([s, [l, c]]) => `<button aria-pressed="${f.status === s}" style="--c:${c}" data-tk="fstatus:${s}">${l}</button>`).join('')}</div></div>` : ''}
      <div class="dc-inv"><label class="z-lbl">Người thực hiện</label>${f.to.length ? `<div class="z-row wrap" style="margin-bottom:8px">${f.to.map(c => `<span class="cl-pp">${who(c).name}<button data-tk="funto:${c}" aria-label="Bỏ">${ico(I.x, 'xs')}</button></span>`).join('')}</div>` : ''}
        <input class="z-in" id="tkWho" value="${esc(fq)}" placeholder="Tìm nhân viên để thêm..." autocomplete="off">${found.length ? `<div class="dc-drop">${found.map(p => `<button data-tk="fto:${p.code}">${face(p.name)}<span><b>${p.name}</b><small>${p.role} · ${p.team}</small></span></button>`).join('')}</div>` : ''}</div>
      <div class="z-foot"><button class="btn" data-z-close>Hủy</button><button class="btn pri" data-tk="fsave">${f.id ? 'Lưu thay đổi' : 'Tạo task'}</button></div>`
  }
  const keep = () => { if (!$('#tkTitle')) return; Object.assign(f, { title: $('#tkTitle').value, desc: $('#tkDesc').value, pri: $('#tkPri').value, due: $('#tkDue').value, group: +$('#tkGroup').value, type: +($('#tkType')?.value ?? 0) }); fq = $('#tkWho').value }
  function openForm(t) { f = t ? { ...t, to: [...t.to] } : { id: 0, title: '', desc: '', pri: 'normal', due: '', group: gid, type: tid, to: [], status: 'todo' }; fq = ''; k.modal(t ? 'Chỉnh sửa task' : 'Tạo task mới', form(), 'lg'); setTimeout(() => $('#tkTitle')?.focus(), 30) }

  /* ── Groups, members, types ── */
  const groupBody = () => `<div class="z-row" style="align-items:flex-start;gap:14px"><span class="tile lg" style="background:${g.color}">${g.icon}</span><div class="z-grow"><label class="z-lbl">Tên nhóm *</label><input class="z-in" id="tgName" value="${esc(g.name)}" placeholder="VD: Marketing, Dự án A..."></div></div>
      <div><label class="z-lbl">Icon</label><div class="tk-icons">${ICONS.map(i => `<button aria-pressed="${g.icon === i}" data-tk="gicon:${i}">${i}</button>`).join('')}</div></div>
      <div><label class="z-lbl">Màu sắc</label><div class="dc-sws">${COLORS.map(c => `<button style="background:${c}" aria-pressed="${g.color === c}" data-tk="gcol:${c}" aria-label="Màu ${c}"></button>`).join('')}</div></div>
      ${g.id ? '' : `<div><label class="z-lbl">Loại nhóm</label><div class="lv-half" style="margin:0"><button aria-pressed="${g.kind === 'personal'}" data-tk="gkind:personal">👤 Cá nhân</button><button aria-pressed="${g.kind === 'work'}" data-tk="gkind:work">💼 Công việc</button></div></div>`}
      <div class="z-foot"><button class="btn" data-z-close>Hủy</button><button class="btn pri" data-tk="gsave">${g.id ? 'Lưu' : 'Tạo nhóm'}</button></div>`
  function membersBody() {
    const x = group(gid), own = x.owner === ME.code, found = fq.trim() ? PEOPLE.filter(p => p.code !== x.owner && !x.members.includes(p.code) && fold(p.name).includes(fold(fq.trim()))).slice(0, 6) : []
    return `${own ? `<div class="dc-inv"><input class="z-in" id="tmFind" value="${esc(fq)}" placeholder="Tìm nhân viên để thêm..." autocomplete="off">${found.length ? `<div class="dc-drop">${found.map(p => `<button data-tk="madd:${p.code}">${face(p.name)}<span><b>${p.name}</b><small>${p.role} · ${p.team}</small></span></button>`).join('')}</div>` : ''}</div>` : ''}
      <div class="dc-rows"><div>${face(who(x.owner).name)}<b class="z-grow">${who(x.owner).name}</b><span class="z-badge yellow">${ico(I.crown, 'xs')}Owner</span></div>${x.members.map(c => `<div>${face(who(c).name)}<b class="z-grow">${who(c).name}</b><span class="z-badge">Thành viên</span>${own ? `<button class="z-x" data-tk="mdel:${c}" aria-label="Gỡ">${ico(I.x, 'sm')}</button>` : ''}</div>`).join('')}</div>`
  }
  function typesBody() {
    const x = group(gid)
    if (!ty) return `<div class="dc-rows">${x.types.map(y => `<div><b class="z-grow">📌 ${esc(y.name)}</b>${y.approve ? '<span class="z-badge yellow">Cần duyệt</span>' : ''}<small class="z-mute">${TASKS.filter(t => t.type === y.id).length} task</small><button class="z-x" data-tk="tyedit:${y.id}" aria-label="Sửa">${ico(I.pen, 'sm')}</button><button class="z-x" data-tk="tydel:${y.id}" aria-label="Xóa">${ico(I.trash, 'sm')}</button></div>`).join('') || '<p class="z-mute" style="background:none">Chưa có phân loại nào</p>'}</div><button class="btn sm" style="justify-self:start" data-tk="tynew">${ico(I.plus, 'sm')}Thêm phân loại</button>`
    const tabs = `<div class="dc-tabs">${[['base', 'Cơ bản'], ['perm', 'Phân quyền'], ['fields', 'Trường dữ liệu']].map(([v, l]) => `<button aria-pressed="${ty.tab === v}" data-tk="tytab:${v}">${l}</button>`).join('')}</div>`
    const body = ty.tab === 'base' ? `<div><label class="z-lbl">Tên phân loại *</label><input class="z-in" id="tyName" value="${esc(ty.name)}" placeholder="VD: Báo cáo, Thiết kế..."></div><label class="z-check"><input type="checkbox" id="tyApprove" ${ty.approve ? 'checked' : ''}>Yêu cầu Owner duyệt trước khi hoàn thành</label>`
      : ty.tab === 'perm' ? `<div><label class="z-lbl">Ai được tạo task loại này</label><select class="z-in" id="tyWho"><option value="all" ${ty.who === 'all' ? 'selected' : ''}>Mọi thành viên</option><option value="owner" ${ty.who === 'owner' ? 'selected' : ''}>Chỉ Owner</option></select></div>`
      : `<div class="dc-rows">${ty.fields.map(([n, t], i) => `<div><b class="z-grow">${esc(n)}</b><span class="z-badge">${t}</span><button class="z-x" data-tk="tyfdel:${i}" aria-label="Xóa">${ico(I.x, 'sm')}</button></div>`).join('') || '<p class="z-mute" style="background:none">Chưa có trường nào</p>'}</div><div class="z-row"><input class="z-in" id="tyField" placeholder="Tên trường"><select class="z-in auto" id="tyKind"><option>Chữ</option><option>Số</option><option>Tiền</option><option>Ngày</option></select><button class="btn" data-tk="tyfadd">Thêm</button></div>`
    return `${tabs}${body}<div class="z-foot"><button class="btn" data-tk="tyback">Quay lại</button><button class="btn pri" data-tk="tysave">Lưu</button></div>`
  }
  const tyKeep = () => { if ($('#tyName')) { ty.name = $('#tyName').value; ty.approve = $('#tyApprove').checked ? 1 : 0 } if ($('#tyWho')) ty.who = $('#tyWho').value }

  R.addEventListener('click', e => {
    const t = e.target.closest('[data-tk]'); if (!t || t.disabled) return
    const i = t.dataset.tk.indexOf(':'), a = i < 0 ? t.dataset.tk : t.dataset.tk.slice(0, i), v = i < 0 ? '' : t.dataset.tk.slice(i + 1), cur = task(open)
    if (a === 'nav') { nav = v; gid = 0; tid = 0; pri = ''; return draw() }
    if (a === 'group') { gid = +v; tid = 0; pri = ''; return draw() }
    if (a === 'type') { tid = +v; return draw() }
    if (a === 'view') { view = v; return draw() }
    if (a === 'st') { st.has(v) ? st.delete(v) : st.add(v); return draw() }
    if (a === 'sort') { sort = sort === 'new' ? 'old' : 'new'; return draw() }
    if (a === 'clear') { q = from = to = creator = ''; st.clear(); return draw() }
    if (a === 'tick') { e.stopPropagation(); const x = task(+v); return setStatus(x, x.status === 'done' ? 'todo' : 'done') }
    if (a === 'approve') return approve(task(+v))
    if (a === 'reject') return reject(task(+v))
    if (a === 'open') { open = +v; return drawer() }
    if (a === 'shut') { open = 0; return void ($('#tkDrawer').innerHTML = '') }
    if (a === 'new') return openForm(null)
    if (a === 'edit') return openForm(task(+v))
    if (a === 'del') return k.ask('Xóa task này?', () => { TASKS.splice(TASKS.findIndex(x => x.id === +v), 1); open = 0; $('#tkDrawer').innerHTML = ''; draw(); k.toast('Đã xóa task') }, 'Xóa', 'bad')
    if (a === 'status') { if (cur.status === v) return; return k.ask(`Đổi trạng thái sang "${ST[v][0]}"?`, () => setStatus(cur, v)) }
    if (a === 'follow') { cur.follow = !cur.follow; drawer(); return k.toast(cur.follow ? 'Đã bật theo dõi task' : 'Đã tắt theo dõi') }
    if (a === 'attach') { cur.files.push(`Tai-lieu-${cur.files.length + 1}.pdf`); cur.up = NOWT; draw(); return k.toast('Đã đính kèm') }
    if (a === 'unfile') { cur.files.splice(+v, 1); return draw() }
    if (a === 'say') { const text = $('#tkSay').value.trim(); if (!text) return; cur.comments.push(C(ME.code, NOWT, text)); cur.up = NOWT; $('#tkSay').value = ''; return draw() }
    if (a === 'at') { const s = $('#tkSay'); s.value = s.value.replace(/@[^@]*$/, `@${who(v).name}  `); $('#tkAt').hidden = true; return s.focus() }
    if (a === 'fstatus') { keep(); f.status = v; return k.body(form()) }
    if (a === 'fto') { keep(); f.to.push(v); fq = ''; k.body(form()); return $('#tkWho').focus() }
    if (a === 'funto') { keep(); f.to = f.to.filter(c => c !== v); return k.body(form()) }
    if (a === 'fsave') {
      keep(); if (!f.title.trim()) { k.toast('Vui lòng nhập tiêu đề', 'bad'); return $('#tkTitle').focus() }
      if (f.id) { const old = task(f.id), s = f.status; Object.assign(old, f, { title: f.title.trim(), status: old.status, up: NOWT }); k.close(); if (s !== old.status) return setStatus(old, s); draw(); return k.toast('Đã cập nhật task!') }
      TASKS.unshift({ ...f, id: ++seq, title: f.title.trim(), by: ME.code, files: [], comments: [], at: NOWT, up: NOWT }); k.close(); draw(); return k.toast('Đã tạo task!')
    }
    if (a === 'gnew') { g = { id: 0, name: '', icon: '📋', color: COLORS[0], kind: v }; return k.modal('Tạo nhóm tác vụ mới', groupBody(), 'sm') }
    if (a === 'gedit') { g = { ...group(gid) }; return k.modal('Cài đặt nhóm', groupBody(), 'sm') }
    if (a === 'gicon' || a === 'gcol' || a === 'gkind') { g.name = $('#tgName').value; g[{ gicon: 'icon', gcol: 'color', gkind: 'kind' }[a]] = v; return k.body(groupBody()) }
    if (a === 'gsave') { const name = $('#tgName').value.trim(); if (!name) return $('#tgName').focus(); if (g.id) Object.assign(group(g.id), { name, icon: g.icon, color: g.color }); else { GROUPS.push({ id: ++seq, name, icon: g.icon, color: g.color, kind: g.kind, owner: ME.code, members: [], types: [] }); gid = seq; tid = 0 } k.close(); draw(); return k.toast(g.id ? 'Đã cập nhật nhóm!' : 'Đã tạo nhóm!') }
    if (a === 'gdel') return k.ask(`Xóa nhóm "${group(gid).name}"? Task trong nhóm sẽ không bị xóa.`, () => { TASKS.forEach(x => { if (x.group === gid) { x.group = 0; x.type = 0 } }); GROUPS.splice(GROUPS.findIndex(x => x.id === gid), 1); gid = 0; draw(); k.toast('Đã xóa nhóm') }, 'Xóa', 'bad')
    if (a === 'members') { fq = ''; return k.modal(`Thành viên<small>${group(gid).icon} ${esc(group(gid).name)}</small>`, membersBody(), 'sm', draw) }
    if (a === 'madd') { group(gid).members.push(v); fq = ''; k.body(membersBody()); return k.toast('Đã thêm thành viên') }
    if (a === 'mdel') { const x = group(gid); x.members = x.members.filter(c => c !== v); return k.body(membersBody()) }
    if (a === 'types') { ty = null; return k.modal(`Phân loại<small>${group(gid).icon} ${esc(group(gid).name)}</small>`, typesBody(), 'md', draw) }
    if (a === 'tynew') { ty = { id: 0, name: '', approve: 0, who: 'all', fields: [], tab: 'base' }; return k.body(typesBody()) }
    if (a === 'tyedit') { const y = group(gid).types.find(x => x.id === +v); ty = { ...y, fields: [...y.fields], tab: 'base' }; return k.body(typesBody()) }
    if (a === 'tydel') { const x = group(gid); x.types = x.types.filter(y => y.id !== +v); TASKS.forEach(z => { if (z.type === +v) z.type = 0 }); if (tid === +v) tid = 0; return k.body(typesBody()) }
    if (a === 'tytab') { tyKeep(); ty.tab = v; return k.body(typesBody()) }
    if (a === 'tyfadd') { const n = $('#tyField').value.trim(); if (!n) return $('#tyField').focus(); ty.fields.push([n, $('#tyKind').value]); return k.body(typesBody()) }
    if (a === 'tyfdel') { ty.fields.splice(+v, 1); return k.body(typesBody()) }
    if (a === 'tyback') { ty = null; return k.body(typesBody()) }
    if (a === 'tysave') { tyKeep(); if (!ty.name.trim()) { ty.tab = 'base'; k.body(typesBody()); return $('#tyName').focus() } const x = group(gid), rec = { id: ty.id || ++seq, name: ty.name.trim(), approve: ty.approve, who: ty.who, fields: ty.fields }, j = x.types.findIndex(y => y.id === rec.id); j < 0 ? x.types.push(rec) : (x.types[j] = rec); ty = null; k.body(typesBody()); return k.toast('Đã lưu phân loại') }
  })
  R.addEventListener('change', e => {
    const d = e.target.dataset
    if (d.tkF) { const v = e.target.value; if (d.tkF === 'from') from = v; else if (d.tkF === 'to') to = v; else if (d.tkF === 'creator') creator = v; else pri = v; return draw() }
    if (e.target.id === 'tkGroup') { keep(); f.type = 0; return k.body(form()) }
  })
  R.addEventListener('input', e => {
    const id = e.target.id, v = e.target.value
    if (id === 'tkFind') { q = v; draw(); const w = $('#tkFind'); w.focus(); return w.setSelectionRange(q.length, q.length) }
    if (id === 'tkWho') { keep(); k.body(form()); const w = $('#tkWho'); w.focus(); return w.setSelectionRange(fq.length, fq.length) }
    if (id === 'tmFind') { fq = v; k.body(membersBody()); const w = $('#tmFind'); w.focus(); return w.setSelectionRange(fq.length, fq.length) }
    if (id === 'tkSay') { const m = v.match(/@([^@\s]*)$/), box = $('#tkAt'), l = m ? PEOPLE.filter(p => p.code !== ME.code && fold(p.name).includes(fold(m[1]))).slice(0, 5) : []; box.innerHTML = l.map(p => `<button data-tk="at:${p.code}">${face(p.name)}<span><b>${p.name}</b><small>${p.role}</small></span></button>`).join(''); box.hidden = !l.length }
  })
  R.addEventListener('keydown', e => { if (e.target.id === 'tkSay' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); $('#tkDrawer [data-tk="say"]').click() } })
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && open && !k.open) { open = 0; $('#tkDrawer').innerHTML = '' } })
  // Cards drag between the Kanban columns
  R.addEventListener('dragstart', e => { const c = e.target.closest?.('[data-tk-drag]'); if (!c) return; drag = +c.dataset.tkDrag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(drag)); c.classList.add('drag') })
  R.addEventListener('dragend', () => { drag = 0; R.querySelectorAll('.tk-col.over,.tk-card.drag').forEach(x => x.classList.remove('over', 'drag')) })
  R.addEventListener('dragover', e => { const c = e.target.closest?.('[data-tk-col]'); if (!c || !drag) return; e.preventDefault(); R.querySelectorAll('.tk-col.over').forEach(x => x !== c && x.classList.remove('over')); c.classList.add('over') })
  R.addEventListener('drop', e => { const c = e.target.closest?.('[data-tk-col]'), t = task(drag); if (!c || !t) return; e.preventDefault(); drag = 0; if (t.status !== c.dataset.tkCol) setStatus(t, c.dataset.tkCol); else draw() })
  draw()
  return { review: () => TASKS.filter(t => t.status === 'review' && group(t.group)?.owner === ME.code).length, mine: () => TASKS.filter(t => t.to.includes(ME.code) && openSt(t)).length }
}
