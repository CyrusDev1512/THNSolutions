// @ts-nocheck
// "Tài liệu": the HR app's Documents page. Not a file store: a document is either rich text written in the page or an
// embedded Google Sheet. Left: four filters, flat folders (Thư mục) and categories (Danh mục). Right: search, list or
// grid, bulk bar; a document opens over the whole tab with the editor, its share dialog and its type/folder controls.
import css from './erp-docs.css?inline'
import { TODAY, NOW, esc, ico, I } from './erp-kit'

const NOWT = `${TODAY}T${NOW}`
const rel = t => { const m = (Date.parse(NOWT) - Date.parse(t)) / 60000; return m < 1 ? 'Vừa xong' : m < 60 ? `${Math.floor(m)} phút` : m < 1440 ? `${Math.floor(m / 60)} giờ` : `${+t.slice(8, 10)}/${+t.slice(5, 7)}/${t.slice(0, 4)}` }
const strip = h => h.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
const SW = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16']
const CAT_ICONS = ['folder', 'file', 'users', 'money', 'chart', 'lock', 'star', 'flag']
const DEPTS = ['Việt Nam', 'Thái Lan', 'Malaysia']
const FOLDERS = [
  { id: 1, name: 'Quy định', vis: 'public', by: 'THN002', shares: [], depts: [] }, { id: 2, name: 'Hợp đồng', vis: 'shared', by: 'THN001', shares: [{ code: 'THN002', perm: 'edit' }, { code: 'THN003', perm: 'view' }], depts: [] },
  { id: 3, name: 'Biểu mẫu', vis: 'public', by: 'THN002', shares: [], depts: [] }, { id: 4, name: 'Đào tạo', vis: 'public', by: 'THN002', shares: [], depts: [] },
  { id: 5, name: 'Biên bản họp', vis: 'private', by: 'THN001', shares: [], depts: [] },
]
const CATS = [
  { id: 1, name: 'Quy trình nội bộ', color: '#3b82f6', icon: 'file', depts: [], people: [] }, { id: 2, name: 'Nhân sự', color: '#10b981', icon: 'users', depts: [], people: [] },
  { id: 3, name: 'Tài chính', color: '#f59e0b', icon: 'money', depts: [], people: [] }, { id: 4, name: 'Marketing', color: '#ec4899', icon: 'chart', depts: [], people: [] },
  { id: 5, name: 'Pháp lý', color: '#8b5cf6', icon: 'lock', depts: [], people: ['THN002', 'THN003'] },
]
const P = (...ps) => ps.map(p => `<p>${p}</p>`).join('')
const SHEET = [['Hạng mục', 'Tuần 1', 'Tuần 2', 'Tuần 3', 'Tuần 4', 'Tổng'], ['Facebook Việt Nam', '42.000.000', '46.500.000', '', '', '88.500.000'], ['Google Việt Nam', '18.200.000', '19.800.000', '', '', '38.000.000'], ['Facebook Thái Lan', '21.400.000', '23.100.000', '', '', '44.500.000'], ['Facebook Malaysia', '15.900.000', '17.300.000', '', '', '33.200.000'], ['Tổng', '97.500.000', '106.700.000', '', '', '204.200.000']]
const DOCS = [
  { id: 14, title: 'Ghi chú gặp đối tác GiaoNhanh', kind: 'richtext', by: 'THN001', folder: 0, cat: 0, vis: 'private', at: '2026-12-11T10:02', html: '<h2>Nội dung cần chốt</h2><ul><li>Phí vận chuyển tháng 11 và cách đối soát COD</li><li>Thời gian giao tuyến Malaysia</li></ul>' },
  { id: 1, title: 'Biên bản giao ban tuần 50', kind: 'richtext', by: 'THN001', folder: 5, cat: 1, vis: 'shared', shares: [{ code: 'THN022', perm: 'edit' }], at: '2026-12-11T09:48',
    html: '<h1>Giao ban tuần 50</h1><p>Thứ Sáu 11/12/2026 · Phòng họp lớn · 3 Leader dự.</p><h2>Kết quả tuần</h2><ul><li>Team Việt Nam: giữ %CPQC dưới ngưỡng, 1 mã vượt cần xem lại.</li><li>Team Thái Lan: chờ duyệt mẫu quảng cáo tháng 1.</li><li>Team Malaysia: đối soát COD tháng 11 còn 2 ngày.</li></ul><h2>Việc tuần tới</h2><ol><li>Chốt ngân sách quảng cáo tháng 1/2027.</li><li>Tuyển 2 nhân sự Ads Facebook.</li><li>Chuẩn bị Year End Party 27/12.</li></ol><h3>Người phụ trách</h3><p>Trợ lý tổng hợp và gửi lại trước 17:00.</p>' },
  { id: 2, title: 'Kế hoạch kinh doanh Q1/2027', kind: 'richtext', by: 'THN001', folder: 0, cat: 3, vis: 'private', at: '2026-12-11T08:15', html: '<h1>Kế hoạch Q1/2027</h1><h2>Mục tiêu</h2>' + P('Tăng doanh số 3 thị trường, giữ %CPQC dưới 30%.') + '<h2>Ngân sách</h2>' + P('Chốt trong tuần 51.') },
  { id: 7, title: 'Hợp đồng thuê văn phòng 2027 (bản nháp)', kind: 'richtext', by: 'THN002', folder: 2, cat: 5, vis: 'shared', perm: 'edit', at: '2026-12-10T11:30', html: '<h1>Hợp đồng thuê văn phòng</h1>' + P('Thời hạn 12 tháng từ 01/01/2027. Giá thuê giữ như năm 2026.') },
  { id: 3, title: 'Bảng ngân sách quảng cáo tháng 12', kind: 'gsheet', by: 'THN001', folder: 0, cat: 4, vis: 'shared', shares: [{ code: 'THN004', perm: 'edit' }], depts: ['Việt Nam'], at: '2026-12-10T17:20', url: 'https://docs.google.com/spreadsheets/d/1ThNq4Lw8sBudget2612xZk', old: [] },
  { id: 4, title: 'Quy định nghỉ phép 2026', kind: 'richtext', by: 'THN002', folder: 1, cat: 2, vis: 'public', perm: 'view', at: '2026-12-09T14:00', html: '<h1>Quy định nghỉ phép</h1>' + P('Mỗi năm 12 ngày nghỉ có lương. Đăng ký trước ít nhất 2 ngày làm việc.') },
  { id: 11, title: 'Bảng kế hoạch quảng cáo tuần', kind: 'gsheet', by: 'THN004', folder: 3, cat: 4, vis: 'shared', perm: 'edit', at: '2026-12-08T16:05', url: 'https://docs.google.com/spreadsheets/d/1ThNw7PlanAdsWeek50aQp' },
  { id: 9, title: 'Hướng dẫn cho người mới', kind: 'richtext', by: 'THN002', folder: 4, cat: 2, vis: 'public', perm: 'view', at: '2026-11-24T09:00', html: '<h1>Tuần đầu tiên</h1>' + P('Nhận tài khoản, đọc nội quy, gặp Leader và làm bài test đầu vào.') },
  { id: 6, title: 'Quy trình duyệt chi', kind: 'richtext', by: 'THN003', folder: 1, cat: 3, vis: 'public', perm: 'view', at: '2026-11-20T15:40', html: '<h1>Quy trình duyệt chi</h1>' + P('Leader → Trưởng bộ phận mua → Kế toán → Trợ lý → CEO → Thủ quỹ chi.') },
  { id: 8, title: 'Mẫu đề nghị thanh toán', kind: 'gsheet', by: 'THN003', folder: 3, cat: 3, vis: 'public', perm: 'view', at: '2026-11-20T15:10', url: '' },
  { id: 12, title: 'Chính sách thưởng sao', kind: 'richtext', by: 'THN002', folder: 1, cat: 2, vis: 'public', perm: 'view', at: '2026-10-01T10:00', html: '<h1>Thưởng sao</h1>' + P('Sao tính theo doanh số tuần, task đúng hạn và ghi nhận của Leader.') },
  { id: 10, title: 'Cách đặt tên campaign theo mã Ads', kind: 'richtext', by: 'THN004', folder: 4, cat: 4, vis: 'public', perm: 'view', at: '2026-09-12T14:20', html: '<h1>Đặt tên campaign</h1>' + P('Tên campaign luôn mang mã Ads của người chạy, ví dụ: VN-MAI01-FB1.') },
  { id: 5, title: 'Nội quy công ty 2026', kind: 'richtext', by: 'THN002', folder: 1, cat: 1, vis: 'public', perm: 'view', at: '2026-01-02T08:30', html: '<h1>Nội quy</h1>' + P('Giờ làm việc 08:30 đến 18:00, thứ Hai tới thứ Sáu.') },
  { id: 13, title: 'Biên bản giao ban tuần 49', kind: 'richtext', by: 'THN001', folder: 5, cat: 1, vis: 'private', arch: 1, at: '2026-11-30T17:00', html: '<h1>Giao ban tuần 49</h1>' + P('Đã chốt kế hoạch tháng 12.') },
]
const VIS = [['private', '🔒 Riêng tư', 'Chỉ bạn có thể xem'], ['shared', '🔗 Chia sẻ có chọn lọc', 'Chỉ người được mời mới xem được'], ['public', '🌐 Công khai toàn công ty', 'Tất cả mọi người đều xem được']]
const KIND = { richtext: ['📝 Văn bản', 'blue'], gsheet: ['🔗 Google Sheet', 'green'] }
const TXT = ['#000000', '#374151', '#6b7280', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899'], HL = ['#fef08a', '#bbf7d0', '#bfdbfe', '#fecaca', '#e9d5ff', '#fed7aa', '#ffffff']
// Toolbar groups: [command, tooltip, label]
const BAR = [
  [['undo', 'Hoàn tác', '↶'], ['redo', 'Làm lại', '↷']], 'block',
  [['bold', 'Đậm (Ctrl+B)', '<b>B</b>'], ['italic', 'Nghiêng (Ctrl+I)', '<i>I</i>'], ['underline', 'Gạch chân (Ctrl+U)', '<u>U</u>'], ['strikeThrough', 'Gạch ngang', '<s>S</s>']], 'color',
  [['insertUnorderedList', 'Danh sách', '•≡'], ['insertOrderedList', 'Danh sách số', '1.'], ['check', 'Checklist', '☑'], ['outdent', 'Lùi ra một cấp (Shift+Tab)', '⇤'], ['indent', 'Thụt vào một cấp (Tab): thành mục con', '⇥']],
  [['justifyLeft', 'Căn trái', '⫷'], ['justifyCenter', 'Căn giữa', '≡'], ['justifyRight', 'Căn phải', '⫸']],
  [['quote', 'Trích dẫn', '❝'], ['code', 'Khối code', '&lt;/&gt;']],
  [['link', 'Chèn liên kết', '🔗'], ['image', 'Chèn ảnh', '🖼'], ['table', 'Chèn bảng', '▦']],
]

// The address a shared link shows; a page opened from a file has none of its own
const HOST = location.protocol.startsWith('http') ? location.origin : 'https://thn-automation.thn-cloud.workers.dev'
export function mountDocs(k) {
  const { R, $, $$, ME, PEOPLE, who, face, fold, badge } = k
  k.css(css)
  let filter = 'all', folder = 0, cat = 0, q = '', view = 'list', seq = 30, openId = 0, toc = false, saving = 0, drawer = false
  const sel = new Set()
  let sh = null, bulk = null, fo = null, ca = null, gs = null // open dialogs: share, bulk share, folder, category, sheet URL

  const mine = d => d.by === ME.code
  const doc = id => DOCS.find(d => d.id === id), catOf = id => CATS.find(c => c.id === id), folderOf = id => FOLDERS.find(x => x.id === id)
  const shown = () => DOCS.filter(d => filter === 'archived' ? d.arch && mine(d) : !d.arch && (filter === 'all' || (filter === 'mine') === mine(d)))
    .filter(d => (!folder || d.folder === folder) && (!cat || d.cat === cat) && (!q.trim() || fold(d.title).includes(fold(q.trim())))).sort((a, b) => b.at.localeCompare(a.at))
  const preview = (d, n) => d.kind === 'gsheet' ? (d.url ? `<span class="mono">${esc(d.url.replace(/^https?:\/\//, ''))}</span>` : 'Chưa có URL') : strip(d.html).slice(0, n) || 'Trống...'
  const catPill = c => c ? `<span class="dc-cat" style="background:${c.color}">${ico(I[c.icon], 'xs')}${esc(c.name)}</span>` : ''
  const visMark = d => d.vis === 'public' ? '<span title="Công khai">🌐</span>' : d.vis === 'shared' ? '<span title="Đã chia sẻ">🔗</span>' : ''
  const touch = d => { d.at = NOWT }

  function area() {
    const list = shown()
    if (!list.length) return `<div class="dc-empty"><span>📄</span><b>Chưa có tài liệu nào</b><small>Nhấn "Tạo tài liệu" để bắt đầu soạn thảo</small></div>`
    if (view === 'grid') return `<div class="dc-grid">${list.map(d => `<button class="z-card dc-tile" data-dc="open:${d.id}"><span class="z-row wrap">${badge(KIND[d.kind][0], KIND[d.kind][1])}${catPill(catOf(d.cat))}</span><h3>${esc(d.title)}</h3><p>${d.kind === 'gsheet' && !d.url ? '🔗 Chưa có URL' : preview(d, 120)}</p>
      <span class="foot"><span class="by">${face(who(d.by).name)}${who(d.by).name}</span><span class="z-row" style="gap:5px">${visMark(d)}${d.folder ? `<span title="${esc(folderOf(d.folder).name)}">📁</span>` : ''}${mine(d) ? '' : `<span class="z-badge">${d.perm === 'edit' ? '✏️' : '👁️'}</span>`}<small>${rel(d.at)}</small></span></span></button>`).join('')}</div>`
    const all = list.every(d => sel.has(d.id))
    return `<div class="z-card flush"><div class="z-scroll"><table class="z-tbl dc-tbl"><thead><tr><th><input type="checkbox" aria-label="Chọn tất cả trang này" data-dc-all ${all ? 'checked' : ''}></th><th>Tài liệu</th><th>Loại</th><th>Danh mục</th><th>Thư mục</th><th>Người tạo</th><th>Quyền</th><th class="r">Cập nhật</th></tr></thead><tbody>${list.map(d =>
      `<tr class="${sel.has(d.id) ? 'on' : ''}" data-dc="open:${d.id}"><td><input type="checkbox" data-dc-pick="${d.id}" ${sel.has(d.id) ? 'checked' : ''} aria-label="Chọn ${esc(d.title)}"></td><td class="ttl"><b>${esc(d.title)}</b><small>${preview(d, 110)}</small></td><td>${badge(KIND[d.kind][0], KIND[d.kind][1])}</td>
        <td>${catPill(catOf(d.cat)) || '—'}</td><td class="nw">${d.folder ? `📁 ${esc(folderOf(d.folder).name)}` : '<span class="z-mute">—</span>'}</td><td><span class="by">${face(who(d.by).name)}${who(d.by).name}</span></td>
        <td class="nw">${visMark(d)} ${mine(d) ? '<span class="z-mute">Chủ sở hữu</span>' : `<span class="z-badge">${d.perm === 'edit' ? '✏️ Sửa' : '👁️ Xem'}</span>`}</td><td class="r nw z-xs z-mute">${rel(d.at)}</td></tr>`).join('')}</tbody></table></div></div>`
  }
  const stripHtml = () => filter === 'all' && !folder && !cat ? '' : `<div class="dc-strip">${filter !== 'all' ? `<span>📂 ${{ mine: 'Của tôi', shared: 'Được chia sẻ', archived: 'Lưu trữ' }[filter]}</span>` : ''}${folder ? `<span>📁 ${esc(folderOf(folder).name)}</span>` : ''}${cat ? `<span class="z-row" style="gap:5px">${ico(I[catOf(cat).icon], 'sm')}${esc(catOf(cat).name)}</span>` : ''}<button data-dc="reset">Xoá lọc ✕</button></div>`
  const bulkBar = () => !sel.size || openId ? '' : `<div class="dc-bulk"><b>${sel.size} đã chọn</b>${filter === 'archived' ? `<button data-dc="unarch">${ico(I.undo, 'sm')}Khôi phục</button>` : `<button data-dc="bshare">${ico(I.share, 'sm')}Chia sẻ</button><button data-dc="arch">${ico(I.archive, 'sm')}Lưu trữ</button>`}<button class="del" data-dc="bdel">${ico(I.trash, 'sm')}Xoá</button><i></i><button data-dc="unpick" title="Bỏ chọn">${ico(I.x, 'sm')}</button></div>`
  function part() { $('#dcStrip').innerHTML = stripHtml(); $('#dcArea').innerHTML = area(); $('#dcBulk').innerHTML = bulkBar() }
  function draw() {
    const nav = (key, label) => `<button aria-pressed="${filter === key && !folder && !cat}" data-dc="filter:${key}">${label}</button>`
    $('#p-docs').classList.remove('full')
    $('#p-docs').innerHTML = `<div class="z"><div class="dc ${drawer ? 'side-on' : ''}"><aside class="dc-side">
        <div class="dc-sh"><b>📄 Tài liệu</b><small>Soạn thảo &amp; chia sẻ</small><button class="z-x" data-dc="drawer" aria-label="Đóng">✕</button></div>
        <nav class="dc-nav">${nav('all', '🗂️ Tất cả')}${nav('mine', '👤 Của tôi')}${nav('shared', '🔗 Được chia sẻ')}${nav('archived', '🗄️ Lưu trữ')}</nav>
        <div class="dc-list"><h4>Thư mục<button data-dc="fnew" title="Tạo thư mục mới">${ico(I.plus, 'xs')}</button></h4>${FOLDERS.map(x => `<div class="dc-item fold" aria-pressed="${folder === x.id}"><button class="main" data-dc="folder:${x.id}"><span>${x.vis === 'public' ? '🌐' : x.vis === 'shared' ? '🔗' : '📁'}</span><b>${esc(x.name)}</b><small>${DOCS.filter(d => d.folder === x.id).length}</small></button>
            ${x.by === ME.code ? `<span class="acts"><button data-dc="fshare:${x.id}" title="Chia sẻ">${ico(I.share, 'xs')}</button><button data-dc="fedit:${x.id}" title="Đổi tên">${ico(I.pen, 'xs')}</button><button class="del" data-dc="fdel:${x.id}" title="Xoá">${ico(I.trash, 'xs')}</button></span>` : ''}</div>`).join('') || '<p class="z-xs z-mute">Chưa có thư mục</p>'}
          <h4>Danh mục</h4>${CATS.map(c => `<div class="dc-item" aria-pressed="${cat === c.id}"><button class="main" data-dc="cat:${c.id}"><span style="color:${c.color}">${ico(I[c.icon], 'sm')}</span><b>${esc(c.name)}</b>${c.depts.length + c.people.length ? '<i>🔒</i>' : ''}<small>${DOCS.filter(d => d.cat === c.id).length}</small></button><span class="acts"><button data-dc="cedit:${c.id}" title="Sửa danh mục">${ico(I.pen, 'xs')}</button></span></div>`).join('')}</div>
        <div class="dc-sf"><button data-dc="cnew">${ico(I.plus, 'sm')}Thêm danh mục</button></div></aside>
      <section class="dc-main"><div class="dc-top"><button class="btn ghost icon dc-burger" data-dc="drawer" aria-label="Mở danh sách">${ico(I.list)}</button><label class="z-find z-grow">${ico(I.search, 'sm')}<input id="dcFind" value="${esc(q)}" placeholder="Tìm tài liệu..." aria-label="Tìm tài liệu"></label>
          <div class="z-toggle soft"><button aria-pressed="${view === 'grid'}" data-dc="view:grid" title="Dạng lưới">${ico(I.grid, 'sm')}</button><button aria-pressed="${view === 'list'}" data-dc="view:list" title="Dạng danh sách">${ico(I.list, 'sm')}</button></div>
          <button class="btn dark" data-dc="new">${ico(I.plus, 'sm')}Tạo tài liệu</button></div>
        <div id="dcStrip">${stripHtml()}</div><div class="dc-area" id="dcArea">${area()}</div></section></div></div><div id="dcBulk">${bulkBar()}</div>`
  }

  /* ── An open document ── */
  const heads = d => [...new DOMParser().parseFromString(d.html, 'text/html').querySelectorAll('h1,h2,h3,h4')].map(h => [+h.tagName[1], h.textContent])
  function openDoc(id) {
    const d = doc(id); openId = id; const own = mine(d), can = own || d.perm === 'edit', hs = d.kind === 'richtext' ? heads(d) : []
    const tools = BAR.map(g => g === 'block' ? `<select class="z-in sm auto" data-dc-block title="Kiểu đoạn"><option value="P">Văn bản</option><option value="H1">Tiêu đề 1</option><option value="H2">Tiêu đề 2</option><option value="H3">Tiêu đề 3</option></select>`
      : g === 'color' ? `<span class="dc-pop"><button data-dc="pop:txt" title="Màu chữ"><b style="border-bottom:3px solid #ef4444">A</b></button><span class="sw" id="dcTxt" hidden>${TXT.map(c => `<button style="background:${c}" data-dc-col="foreColor:${c}" aria-label="Màu ${c}"></button>`).join('')}</span></span><span class="dc-pop"><button data-dc="pop:hl" title="Tô sáng"><span style="border-bottom:3px solid #fef08a">✏️</span></button><span class="sw" id="dcHl" hidden>${HL.map(c => `<button style="background:${c}" data-dc-col="hiliteColor:${c}" aria-label="Màu ${c}"></button>`).join('')}</span></span>`
      : g.map(([c, t, l]) => `<button data-dc-cmd="${c}" title="${t}">${l}</button>`).join('')).join('<i></i>')
    const sheet = d.kind !== 'gsheet' ? '' : d.url ? `<div class="dc-gs"><span>🔗 Google Sheet • <span class="mono">${esc(d.url.split('/d/')[1])}</span></span><span class="z-row"><button data-dc="gsopen">${ico(I.ext, 'xs')}Mở trên Google</button><button data-dc="gsreload">${ico(I.undo, 'xs')}Reload</button>${own ? '<button data-dc="gsurl">✏️ Đổi URL</button>' : ''}</span></div>
        <div class="dc-sheet"><table><thead><tr><th></th>${SHEET[0].map((_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('')}</tr></thead><tbody>${SHEET.map((r, i) => `<tr><th>${i + 1}</th>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}${Array.from({ length: 12 }, (_, i) => `<tr><th>${i + 7}</th>${'<td></td>'.repeat(6)}</tr>`).join('')}</tbody></table></div>`
      : `<div class="dc-empty"><span style="font-size:60px">🔗</span><b>Tài liệu này chưa có URL Google Sheet</b><small>Nhập URL để bắt đầu nhúng sheet vào tài liệu</small>${own ? '<button class="btn good" data-dc="gsurl" style="margin-top:14px">+ Thêm URL Google Sheet</button>' : ''}</div>`
    const pg = $('#p-docs'); pg.classList.add('full')
    pg.innerHTML = `<div class="dc-view"><header><button class="btn ghost icon" data-dc="back" aria-label="Quay lại">${ico(I.back)}</button><input class="dc-title" id="dcTitle" value="${esc(d.title)}" placeholder="Tiêu đề tài liệu..." ${can ? '' : 'readonly'}>
        ${own ? `<select class="z-in sm auto" data-dc-set="kind" title="Chuyển loại tài liệu"><option value="richtext" ${d.kind === 'richtext' ? 'selected' : ''}>📝 Văn bản</option><option value="gsheet" ${d.kind === 'gsheet' ? 'selected' : ''}>🔗 Google Sheet</option></select>
          <select class="z-in sm auto" data-dc-set="cat"><option value="0">Không có danh mục</option>${CATS.map(c => `<option value="${c.id}" ${d.cat === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          ${FOLDERS.length ? `<select class="z-in sm auto" data-dc-set="folder"><option value="0">📁 Chưa có thư mục</option>${FOLDERS.map(x => `<option value="${x.id}" ${d.folder === x.id ? 'selected' : ''}>📁 ${esc(x.name)}</option>`).join('')}</select>` : ''}` : ''}
        <span class="dc-saved" id="dcSaved">${ico(I.okc, 'sm')}Đã lưu</span>
        ${hs.length ? `<button class="btn sm" aria-pressed="${toc}" data-dc="toc" title="${toc ? 'Ẩn mục lục' : 'Hiện mục lục'}">${ico(I.list, 'sm')}Mục lục</button>` : ''}
        ${own ? `<button class="btn sm dc-share" data-dc="share">${ico(I.share, 'sm')}Chia sẻ${(d.shares ?? []).length ? `<i>${d.shares.length}</i>` : ''}</button><button class="btn ghost icon sm dc-del" data-dc="del" aria-label="Xoá">${ico(I.trash, 'sm')}</button>` : `<span class="z-badge">${d.perm === 'edit' ? '✏️ Chỉnh sửa' : '👁️ Chỉ xem'}</span>`}</header>
      ${d.kind === 'gsheet' ? `<div class="dc-gbody">${sheet}</div>` : `<div class="dc-rt">${toc && hs.length ? `<nav class="dc-toc"><h4>Mục lục</h4>${hs.map(([lv, t], i) => `<button class="l${lv}" style="padding-left:${12 + lv * 10}px" data-dc="jump:${i}">${lv > 2 ? '<i></i>' : ''}${esc(t)}</button>`).join('')}</nav>` : ''}
        <div class="dc-ed">${can ? `<div class="dc-bar">${tools}</div>` : ''}<div class="dc-paper" id="dcBody" ${can ? 'contenteditable="true"' : ''} data-ph="Bắt đầu soạn thảo tài liệu của bạn...">${d.html}</div></div></div>`}</div>`
  }
  function closeDoc() { const d = doc(openId); if (d && $('#dcBody')) d.html = $('#dcBody').innerHTML; openId = 0; toc = false; draw() }
  function saved(d) {
    touch(d); const s = $('#dcSaved'); if (!s) return
    s.className = 'dc-saved busy'; s.innerHTML = '<i class="z-spin"></i>Lưu...'; clearTimeout(saving)
    saving = setTimeout(() => { const x = $('#dcSaved'); if (x) { x.className = 'dc-saved'; x.innerHTML = `${ico(I.okc, 'sm')}Đã lưu` } }, 900)
  }
  function cmd(c) {
    const ed = $('#dcBody'); if (!ed) return; ed.focus()
    const x = (n, v = null) => document.execCommand(n, false, v), d = doc(openId)
    if (c === 'check') x('insertHTML', '<ul class="chk"><li>Việc cần làm</li></ul>')
    else if (c === 'quote') x('formatBlock', 'BLOCKQUOTE')
    else if (c === 'code') x('formatBlock', 'PRE')
    else if (c === 'table') x('insertHTML', `<table><tr>${'<th>Tiêu đề</th>'.repeat(3)}</tr>${`<tr>${'<td>&nbsp;</td>'.repeat(3)}</tr>`.repeat(2)}</table><p><br></p>`)
    else if (c === 'link') return k.prompt('Nhập URL:', url => { $('#dcBody').focus(); url ? document.execCommand('createLink', false, /^https?:/.test(url) ? url : 'https://' + url) : document.execCommand('unlink'); d.html = $('#dcBody').innerHTML; saved(d) }, 'https://...', false)
    else if (c === 'image') return $('#dcImg').click()
    else x(c)
    d.html = ed.innerHTML; saved(d)
  }

  /* ── Dialogs ── */
  const target = () => sh.kind === 'doc' ? doc(sh.id) : folderOf(sh.id)
  function shareBody() {
    const t = target(); t.shares ??= []; t.depts ??= []
    const link = `${HOST}/documents?open=${t.id}`
    return `<div><label class="z-lbl up">Quyền truy cập</label><div class="dc-vis">${VIS.map(([v, l, s]) => `<button aria-pressed="${t.vis === v}" data-dc="vis:${v}"><span><b>${l}</b><small>${s}</small></span>${t.vis === v ? ico(I.okc) : ''}</button>`).join('')}</div></div>
      ${sh.kind === 'doc' && t.vis !== 'private' ? `<div><label class="z-lbl up">Link chia sẻ nội bộ</label><div class="dc-link">${ico(I.link, 'sm')}<span>${esc(link)}</span><button class="z-link ${sh.copied ? 'ok' : 'pri'}" data-dc="copy">${sh.copied ? `${ico(I.check, 'xs')} Đã sao chép` : 'Sao chép'}</button></div><p class="z-xs z-mute" style="margin-top:5px">Chỉ thành viên nội bộ đăng nhập mới truy cập được</p></div>` : ''}
      ${sh.kind === 'folder' ? deptBox(t) : ''}
      <div class="dc-inv"><label class="z-lbl up">Mời người cụ thể</label><input class="z-in" id="shFind" placeholder="Tìm nhân viên để chia sẻ..." autocomplete="off"><div class="dc-drop" id="shDrop" hidden></div></div>
      ${sh.kind === 'doc' ? deptBox(t) : ''}
      ${t.shares.length ? `<div><label class="z-lbl up">Đang chia sẻ với</label><div class="dc-rows">${t.shares.map(s => `<div>${face(who(s.code).name)}<b class="z-grow">${who(s.code).name}</b><select class="z-in sm auto" data-dc-perm="${s.code}"><option value="view" ${s.perm === 'view' ? 'selected' : ''}>Chỉ xem</option><option value="edit" ${s.perm === 'edit' ? 'selected' : ''}>Chỉnh sửa</option></select><button class="z-x" data-dc="unshare:${s.code}" aria-label="Gỡ">${ico(I.x, 'sm')}</button></div>`).join('')}</div></div>` : ''}`
  }
  const deptBox = t => `<div><label class="z-lbl up">Chia sẻ theo phòng ban</label><div class="z-row"><select class="z-in" id="shDept"><option value="">-- Chọn phòng ban --</option>${DEPTS.map(x => `<option>${x}</option>`).join('')}</select><button class="btn pri" data-dc="dept">Thêm</button></div>
      ${t.depts.length ? `<div class="dc-rows blue" style="margin-top:8px">${t.depts.map(x => `<div><span>🏢</span><b class="z-grow">${x}</b><small>Tất cả thành viên</small><button class="z-x" data-dc="undept:${x}" aria-label="Gỡ">${ico(I.x, 'sm')}</button></div>`).join('')}</div>` : ''}</div>`
  const openShare = (kind, id) => { sh = { kind, id }; const t = target(); k.modal(kind === 'doc' ? 'Chia sẻ tài liệu' : `Chia sẻ thư mục<small>📁 ${esc(t.name)}</small>`, shareBody(), 'sm', () => { sh = null; if (openId) openDoc(openId); else draw() }) }
  const settle = t => { const any = t.shares.length + t.depts.length; if (any && t.vis === 'private') t.vis = 'shared'; else if (!any && t.vis === 'shared') t.vis = 'private' }
  const drop = (list, attr, done = []) => list.length ? list.map(p => `<button ${done.includes(p.code) ? 'disabled' : ''} ${attr}="${p.code}">${face(p.name)}<span><b>${p.name}</b><small>${p.role}${p.team === 'Công ty' ? '' : ' · ' + p.team}</small></span>${done.includes(p.code) ? '<i>Đã mời ✓</i>' : ''}</button>`).join('') : ''
  const findPeople = (text, n, skip = []) => { const s = fold(text.trim()); return s ? PEOPLE.filter(p => p.code !== ME.code && !skip.includes(p.code) && fold(p.name).includes(s)).slice(0, n) : [] }

  function bulkBody() {
    return `<div><label class="z-lbl up">Quyền</label><div class="z-toggle soft"><button aria-pressed="${bulk.perm === 'view'}" data-dc="bperm:view">👁️ Xem</button><button aria-pressed="${bulk.perm === 'edit'}" data-dc="bperm:edit">✏️ Sửa</button></div></div>
      <div class="dc-inv"><label class="z-lbl up">Nhân viên</label>${bulk.people.length ? `<div class="z-row wrap" style="margin-bottom:8px">${bulk.people.map(c => `<span class="z-badge blue">${who(c).name}<button class="z-x" style="width:16px;height:16px" data-dc="bun:${c}" aria-label="Bỏ">${ico(I.x, 'xs')}</button></span>`).join('')}</div>` : ''}<input class="z-in" id="bFind" placeholder="Tìm tên nhân viên..." autocomplete="off"><div class="dc-drop" id="bDrop" hidden></div></div>
      <div><label class="z-lbl up">Phòng ban</label><div class="z-row wrap">${DEPTS.map(x => `<button class="z-pill sm dark" aria-pressed="${bulk.depts.includes(x)}" data-dc="bdept:${x}">${x}</button>`).join('')}</div></div>
      <div class="z-foot"><button class="btn sm" data-z-close>Huỷ</button><button class="btn pri sm" data-dc="bgo" ${bulk.people.length + bulk.depts.length ? '' : 'disabled'}>${ico(I.share, 'sm')}Chia sẻ</button></div>`
  }
  const folderBody = () => `<div><label class="z-lbl">Tên thư mục</label><input class="z-in" id="foName" value="${esc(fo.name)}" placeholder="VD: Tài liệu nội bộ, Quy trình..."></div>
      <div class="z-foot">${fo.id ? '<button class="btn" style="margin-right:auto;color:var(--t-bad);border-color:#F5C2BE" data-dc="fdel:' + fo.id + '">Xoá</button>' : ''}<button class="btn pri" data-dc="fsave" ${fo.name.trim() ? '' : 'disabled'}>${fo.id ? 'Cập nhật' : 'Tạo thư mục'}</button></div>`
  function catBody() {
    const n = ca.depts.length + ca.people.length
    const tabs = ca.id ? `<div class="dc-tabs"><button aria-pressed="${ca.tab === 'info'}" data-dc="ctab:info">Thông tin</button><button aria-pressed="${ca.tab === 'share'}" data-dc="ctab:share">Chia sẻ${n ? `<i>${n}</i>` : ''}</button></div>` : ''
    if (ca.tab === 'share') return tabs + `<div><label class="z-lbl up">Chia sẻ theo phòng ban</label><div class="z-row"><select class="z-in" id="caDept"><option value="">Chọn phòng ban...</option>${DEPTS.filter(x => !ca.depts.includes(x)).map(x => `<option>${x}</option>`).join('')}</select><button class="btn pri" data-dc="cdept">Thêm</button></div>
        ${ca.depts.length ? `<div class="dc-rows blue" style="margin-top:8px">${ca.depts.map(x => `<div><b class="z-grow">🏢 ${x}</b><button class="z-x" data-dc="cundept:${x}">✕</button></div>`).join('')}</div>` : '<p class="z-xs z-mute" style="margin-top:6px">Chưa chia sẻ phòng ban nào</p>'}</div>
      <div class="dc-inv"><label class="z-lbl up">Chia sẻ theo nhân sự</label><input class="z-in" id="caFind" placeholder="Tìm nhân viên..." autocomplete="off"><div class="dc-drop" id="caDrop" hidden></div>
        ${ca.people.length ? `<div class="dc-rows" style="margin-top:8px">${ca.people.map(c => `<div>${face(who(c).name)}<b class="z-grow">${who(c).name}</b><button class="z-x" data-dc="cunp:${c}">✕</button></div>`).join('')}</div>` : '<p class="z-xs z-mute" style="margin-top:6px">Chưa chia sẻ với nhân sự nào</p>'}</div>
      <div class="z-strip warn">⚠️ Khi đã chia sẻ, chỉ người được chọn mới thấy danh mục này. Người tạo luôn có quyền truy cập.</div>`
    return tabs + `<div><label class="z-lbl">Icon</label><div class="dc-icons">${CAT_ICONS.map(i => `<button aria-pressed="${ca.icon === i}" data-dc="cicon:${i}" aria-label="${i}">${ico(I[i])}</button>`).join('')}</div></div>
      <div><label class="z-lbl">Tên danh mục</label><input class="z-in" id="caName" value="${esc(ca.name)}" placeholder="VD: Quy trình nội bộ"></div>
      <div><label class="z-lbl">Màu sắc</label><div class="dc-sws">${SW.map(c => `<button style="background:${c}" aria-pressed="${ca.color === c}" data-dc="ccol:${c}" aria-label="Màu ${c}"></button>`).join('')}</div></div>
      <div class="dc-prev" id="caPrev"><span style="color:${ca.color}">${ico(I[ca.icon])}</span><span class="dc-cat" style="background:${ca.color}">${esc(ca.name) || 'Tên danh mục'}</span></div>
      <div class="z-foot">${ca.id ? '<button class="btn" style="margin-right:auto;color:var(--t-bad);border-color:#F5C2BE" data-dc="cdel">Xoá</button>' : ''}<button class="btn pri" data-dc="csave">${ca.id ? 'Cập nhật' : 'Tạo danh mục'}</button></div>`
  }
  const gsBody = () => `<div><label class="z-lbl up">URL Google Sheet</label><input class="z-in mono" id="gsUrl" type="url" value="${esc(gs.url)}" placeholder="https://docs.google.com/spreadsheets/d/..."></div>
      <div class="z-strip" style="display:block"><b>ℹ️ Cách lấy URL:</b><ol style="margin:6px 0 0 18px;padding:0"><li>Mở sheet trên <b>Google Sheets</b></li><li>Bấm <b>Chia sẻ</b> (góc phải trên)</li><li>Chọn <b>"Bất kỳ ai có liên kết"</b> → <b>Người chỉnh sửa</b></li><li>Sao chép liên kết và dán vào ô trên</li></ol></div>
      ${gs.id && doc(gs.id).old?.length ? `<details class="z-xs"><summary>Lịch sử URL cũ (${doc(gs.id).old.length})</summary>${doc(gs.id).old.map(([u, t]) => `<p class="mono" style="font-size:11px;margin-top:4px">${esc(u)} · ${t}</p>`).join('')}</details>` : ''}
      <div class="z-foot"><button class="btn ghost" data-z-close>Huỷ</button><button class="btn good" data-dc="gssave">${gs.id ? 'Lưu URL mới' : 'Xác nhận &amp; Tạo'}</button></div>`

  const bulkDo = (what, fn) => { let ok = 0, skip = 0; for (const id of sel) { const d = doc(id); if (d && mine(d)) { fn(d); ok++ } else skip++ } sel.clear(); draw(); skip ? k.toast(`${ok} tài liệu OK, ${skip} bỏ qua: Không phải chủ sở hữu`, 'bad') : k.toast(`Đã ${what} ${ok} tài liệu`) }

  R.addEventListener('click', e => {
    const pick = e.target.closest('[data-dc-pick]'), all = e.target.closest('[data-dc-all]'), col = e.target.closest('[data-dc-col]'), cm = e.target.closest('[data-dc-cmd]')
    if (pick) { const id = +pick.dataset.dcPick; sel.has(id) ? sel.delete(id) : sel.add(id); return part() }
    if (all) { const l = shown(); l.every(d => sel.has(d.id)) ? l.forEach(d => sel.delete(d.id)) : l.forEach(d => sel.add(d.id)); return part() }
    if (cm) return cmd(cm.dataset.dcCmd)
    if (col) { const [c, v] = col.dataset.dcCol.split(':'); $('#dcBody').focus(); document.execCommand(c, false, v); col.parentElement.hidden = true; const d = doc(openId); d.html = $('#dcBody').innerHTML; return saved(d) }
    const inv = e.target.closest('[data-sh-add],[data-b-add],[data-ca-add]')
    if (inv && !inv.disabled) {
      const d = inv.dataset
      if (d.shAdd) { const t = target(); t.shares.push({ code: d.shAdd, perm: 'view' }); settle(t); k.body(shareBody()); return k.toast(`Đã chia sẻ với ${who(d.shAdd).name}`) }
      if (d.bAdd) { bulk.people.push(d.bAdd); return k.body(bulkBody()) }
      if (d.caAdd) { ca.people.push(d.caAdd); k.body(catBody()); return k.toast(`Đã chia sẻ với ${who(d.caAdd).name}`) }
    }
    const t = e.target.closest('[data-dc]'); if (!t || t.disabled) return
    const i = t.dataset.dc.indexOf(':'), a = i < 0 ? t.dataset.dc : t.dataset.dc.slice(0, i), v = i < 0 ? '' : t.dataset.dc.slice(i + 1), d = doc(openId)
    if (a === 'filter') { filter = v; folder = 0; cat = 0; sel.clear(); drawer = false; return draw() }
    if (a === 'folder') { folder = folder === +v ? 0 : +v; cat = 0; sel.clear(); drawer = false; return draw() }
    if (a === 'cat') { cat = cat === +v ? 0 : +v; folder = 0; sel.clear(); drawer = false; return draw() }
    if (a === 'reset') { filter = 'all'; folder = 0; cat = 0; return draw() }
    if (a === 'drawer') { drawer = !drawer; return draw() }
    if (a === 'view') { view = v; return draw() }
    if (a === 'open') return openDoc(+v)
    if (a === 'back') return closeDoc()
    if (a === 'new') return k.modal('Chọn loại tài liệu', `<div class="dc-kinds"><button data-dc="mk:richtext"><span>📝</span><b>Văn bản</b><small>Tài liệu dạng rich text — định dạng, hình ảnh, bảng đơn giản</small></button><button class="gs" data-dc="mk:gsheet"><span>🔗</span><b>Google Sheet</b><small>Nhúng sheet thật từ Google — đủ công thức, chart, collab real-time</small></button></div>`, 'sm')
    if (a === 'mk') {
      if (v === 'gsheet') { gs = { id: 0, url: '' }; return k.modal('🔗 Nhúng Google Sheet', gsBody(), 'md') }
      k.close(); DOCS.unshift({ id: ++seq, title: 'Tài liệu mới', kind: 'richtext', by: ME.code, folder: 0, cat, vis: 'private', at: NOWT, html: '' }); return openDoc(seq)
    }
    if (a === 'gsurl') { gs = { id: openId, url: d.url ?? '' }; return k.modal('✏️ Đổi URL Google Sheet', gsBody(), 'md') }
    if (a === 'gssave') {
      const url = $('#gsUrl').value.trim()
      if (!/\/spreadsheets\/d\/[\w-]+/.test(url)) return k.toast('URL không hợp lệ. Dán URL có dạng https://docs.google.com/spreadsheets/d/...', 'bad')
      if (gs.id) { const x = doc(gs.id); if (x.url) (x.old ??= []).unshift([x.url, `${NOW} 11/12/2026`]); x.url = url; touch(x); k.close(); openDoc(x.id); return k.toast('Đã cập nhật URL (URL cũ đã được lưu vào lịch sử)') }
      k.close(); DOCS.unshift({ id: ++seq, title: 'Google Sheet', kind: 'gsheet', by: ME.code, folder: 0, cat, vis: 'private', at: NOWT, url }); return openDoc(seq)
    }
    if (a === 'gsreload') return openDoc(openId)
    if (a === 'toc') { d.html = $('#dcBody').innerHTML; toc = !toc; return openDoc(openId) }
    if (a === 'jump') return $$('#dcBody h1,#dcBody h2,#dcBody h3,#dcBody h4')[+v]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    if (a === 'pop') { const p = $(v === 'txt' ? '#dcTxt' : '#dcHl'); const was = p.hidden; $('#dcTxt').hidden = $('#dcHl').hidden = true; p.hidden = !was; return }
    if (a === 'del') return k.ask('Xoá tài liệu này?', () => { DOCS.splice(DOCS.indexOf(d), 1); openId = 0; draw(); k.toast('Đã xoá') }, 'Xoá', 'bad')
    if (a === 'share') { if ($('#dcBody')) d.html = $('#dcBody').innerHTML; return openShare('doc', openId) }
    if (a === 'vis') { target().vis = v; return k.body(shareBody()) }
    if (a === 'copy') { navigator.clipboard?.writeText(`${HOST}/documents?open=${sh.id}`).catch(() => {}); sh.copied = 1; k.body(shareBody()); return setTimeout(() => { if (sh) { sh.copied = 0; k.body(shareBody()) } }, 2000) }
    if (a === 'dept') { const x = $('#shDept').value, tg = target(); if (!x) return; if (tg.depts.includes(x)) return k.toast('Phòng ban này đã được chia sẻ rồi', 'bad'); tg.depts.push(x); settle(tg); k.body(shareBody()); return k.toast(`Đã chia sẻ với phòng ${x}`) }
    if (a === 'undept') { const tg = target(); tg.depts = tg.depts.filter(x => x !== v); settle(tg); k.body(shareBody()); return k.toast('Đã gỡ chia sẻ phòng ban') }
    if (a === 'unshare') { const tg = target(); tg.shares = tg.shares.filter(s => s.code !== v); settle(tg); k.body(shareBody()); return k.toast('Đã gỡ chia sẻ') }
    if (a === 'unpick') { sel.clear(); return part() }
    if (a === 'arch') return k.ask(`Lưu trữ ${sel.size} tài liệu? (vẫn xem lại được ở mục Lưu trữ)`, () => bulkDo('lưu trữ', x => { x.arch = 1 }), 'Lưu trữ')
    if (a === 'unarch') return bulkDo('khôi phục', x => { x.arch = 0 })
    if (a === 'bdel') return k.ask(`Xoá vĩnh viễn ${sel.size} tài liệu? Không khôi phục được.`, () => bulkDo('xoá', x => DOCS.splice(DOCS.indexOf(x), 1)), 'Xoá', 'bad')
    if (a === 'bshare') { bulk = { perm: 'view', people: [], depts: [] }; return k.modal(`Chia sẻ ${sel.size} tài liệu<small>Thêm người / phòng ban được xem hoặc sửa</small>`, bulkBody(), 'sm') }
    if (a === 'bperm') { bulk.perm = v; return k.body(bulkBody()) }
    if (a === 'bun') { bulk.people = bulk.people.filter(c => c !== v); return k.body(bulkBody()) }
    if (a === 'bdept') { bulk.depts = bulk.depts.includes(v) ? bulk.depts.filter(x => x !== v) : [...bulk.depts, v]; return k.body(bulkBody()) }
    if (a === 'bgo') { const b = bulk; k.close(); return bulkDo('chia sẻ', x => { x.shares ??= []; x.depts ??= []; for (const c of b.people) if (!x.shares.some(s => s.code === c)) x.shares.push({ code: c, perm: b.perm }); for (const dp of b.depts) if (!x.depts.includes(dp)) x.depts.push(dp); settle(x) }) }
    if (a === 'fnew') { fo = { id: 0, name: '' }; k.modal('Tạo thư mục mới', folderBody(), 'sm'); return setTimeout(() => $('#foName')?.focus(), 30) }
    if (a === 'fedit') { fo = { id: +v, name: folderOf(+v).name }; return k.modal('Đổi tên thư mục', folderBody(), 'sm') }
    if (a === 'fshare') return openShare('folder', +v)
    if (a === 'fsave') { const name = $('#foName').value.trim(); if (!name) return k.toast('Nhập tên thư mục', 'bad'); if (fo.id) folderOf(fo.id).name = name; else FOLDERS.push({ id: ++seq, name, vis: 'private', by: ME.code, shares: [], depts: [] }); FOLDERS.sort((x, y) => x.name.localeCompare(y.name, 'vi')); k.close(); draw(); return k.toast(fo.id ? 'Đã cập nhật thư mục' : 'Đã tạo thư mục') }
    if (a === 'fdel') return k.ask('Xoá thư mục? Tài liệu bên trong sẽ không bị xoá.', () => { DOCS.forEach(x => { if (x.folder === +v) x.folder = 0 }); FOLDERS.splice(FOLDERS.findIndex(x => x.id === +v), 1); if (folder === +v) folder = 0; draw(); k.toast('Đã xoá thư mục') }, 'Xoá', 'bad')
    if (a === 'cnew') { ca = { id: 0, name: '', color: SW[0], icon: 'folder', depts: [], people: [], tab: 'info' }; return k.modal('Tạo danh mục', catBody(), 'sm') }
    if (a === 'cedit') { const c = catOf(+v); ca = { ...c, depts: [...c.depts], people: [...c.people], tab: 'info' }; return k.modal('Sửa danh mục', catBody(), 'sm') }
    if (a === 'ctab') { ca.name = $('#caName')?.value ?? ca.name; ca.tab = v; return k.body(catBody()) }
    if (a === 'cicon' || a === 'ccol') { ca.name = $('#caName').value; ca[a === 'cicon' ? 'icon' : 'color'] = v; return k.body(catBody()) }
    if (a === 'cdept') { const x = $('#caDept').value; if (!x) return; ca.depts.push(x); save(); k.body(catBody()); return k.toast('Đã chia sẻ với phòng ban') }
    if (a === 'cundept') { ca.depts = ca.depts.filter(x => x !== v); save(); k.body(catBody()); return k.toast('Đã gỡ chia sẻ') }
    if (a === 'cunp') { ca.people = ca.people.filter(x => x !== v); save(); k.body(catBody()); return k.toast('Đã gỡ chia sẻ') }
    if (a === 'csave') { const name = $('#caName').value.trim(); if (!name) return $('#caName').focus(); ca.name = name; const isNew = !ca.id; if (isNew) { ca.id = ++seq; CATS.push({ id: ca.id, name, color: ca.color, icon: ca.icon, depts: [], people: [] }) } else save(); k.close(); draw(); return k.toast(isNew ? 'Đã tạo danh mục' : 'Đã cập nhật danh mục') }
    if (a === 'cdel') return k.ask('Xoá danh mục? Tài liệu vẫn được giữ lại.', () => { DOCS.forEach(x => { if (x.cat === ca.id) x.cat = 0 }); CATS.splice(CATS.findIndex(c => c.id === ca.id), 1); if (cat === ca.id) cat = 0; draw() }, 'Xoá', 'bad')
  })
  const save = () => { const c = catOf(ca.id); if (c) Object.assign(c, { name: ca.name, color: ca.color, icon: ca.icon, depts: [...ca.depts], people: [...ca.people] }); draw() }
  R.addEventListener('mousedown', e => { if (e.target.closest('[data-dc-cmd],[data-dc-col],.dc-pop > button')) e.preventDefault() })
  R.addEventListener('input', e => {
    const id = e.target.id, v = e.target.value
    if (id === 'dcFind') { q = v; sel.clear(); return part() }
    if (id === 'dcBody') { const d = doc(openId); d.html = e.target.innerHTML; return saved(d) }
    if (id === 'shFind') { const t = target(), l = findPeople(v, 8); $('#shDrop').innerHTML = drop(l, 'data-sh-add', t.shares.map(s => s.code)); return void ($('#shDrop').hidden = !l.length) }
    if (id === 'bFind') { const l = findPeople(v, 8, bulk.people); $('#bDrop').innerHTML = drop(l, 'data-b-add'); return void ($('#bDrop').hidden = !l.length) }
    if (id === 'caFind') { const l = findPeople(v, 5, ca.people); $('#caDrop').innerHTML = drop(l, 'data-ca-add'); return void ($('#caDrop').hidden = !l.length) }
    if (id === 'foName') { fo.name = v; const b = $('#zModal [data-dc="fsave"]'); if (b) b.disabled = !v.trim() }
    if (id === 'caName') { ca.name = v; const p = $('#caPrev .dc-cat'); if (p) p.textContent = v || 'Tên danh mục' }
  })
  R.addEventListener('change', e => {
    const s = e.target.dataset, d = doc(openId)
    if (e.target.id === 'dcTitle') { d.title = e.target.value.trim() || 'Tài liệu mới'; return saved(d) }
    if (e.target.id === 'dcImg') { const f = e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { $('#dcBody').focus(); document.execCommand('insertImage', false, r.result); d.html = $('#dcBody').innerHTML; saved(d) }; return r.readAsDataURL(f) }
    if ('dcBlock' in s) { $('#dcBody').focus(); document.execCommand('formatBlock', false, e.target.value); d.html = $('#dcBody').innerHTML; return saved(d) }
    if (s.dcPerm) { target().shares.find(x => x.code === s.dcPerm).perm = e.target.value; return }
    if (s.dcSet === 'cat') { d.cat = +e.target.value; return saved(d) }
    if (s.dcSet === 'folder') { d.folder = +e.target.value; saved(d); return k.toast(d.folder ? 'Đã chuyển vào thư mục' : 'Đã bỏ khỏi thư mục') }
    if (s.dcSet === 'kind') {
      const to = e.target.value
      if (to === 'gsheet') return k.ask('Chuyển sang Google Sheet? Nội dung văn bản hiện tại sẽ bị xoá.', () => { d.kind = 'gsheet'; d.html = ''; d.url = ''; touch(d); openDoc(d.id); k.toast('Đã chuyển sang Google Sheet — nhập URL để nhúng'); gs = { id: d.id, url: '' }; k.modal('✏️ Đổi URL Google Sheet', gsBody(), 'md') })
        , void (e.target.value = d.kind)
      k.ask('Chuyển sang Văn bản? Link Google Sheet sẽ không còn được nhúng.', () => { d.kind = 'richtext'; d.html = ''; touch(d); openDoc(d.id); k.toast('Đã chuyển sang Văn bản') }); e.target.value = d.kind
    }
  })
  R.addEventListener('keydown', e => {
    if (e.key !== 'Enter') return
    if (e.target.id === 'foName') $('#zModal [data-dc="fsave"]').click()
    if (e.target.id === 'caName') $('#zModal [data-dc="csave"]').click()
    if (e.target.id === 'gsUrl') $('#zModal [data-dc="gssave"]').click()
    if (e.target.id === 'dcTitle') e.target.blur()
  })
  R.querySelector('.z-layer').insertAdjacentHTML('beforeend', '<input type="file" id="dcImg" accept="image/*" hidden>')
  draw()
}
