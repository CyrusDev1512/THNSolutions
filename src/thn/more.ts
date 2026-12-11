// @ts-nocheck
// "Mở rộng" as Bệ phóng: a launch board that drops from the top bar and a strip of the screens you have open.
// No side menu. Every screen opens with one Copilot sentence and one main idea. The numbers in this file are sample data;
// on the page that reads real figures, more-live.ts draws the screens that have a real source.
import css from './more.css?inline'
import html from './more.html?raw'
import { cubeSvg } from './cube'
import { LIVE } from './source'
import { mountMoreLive } from './more-live'
import { srcMark, srcOff } from './more-logos'

export const HOST = Object.assign(document.createElement('div'), { className: 'bp-host' })
const R = HOST.attachShadow({ mode: 'open' })
R.innerHTML = `<style>${css}</style>${html}`
const BP = R.querySelector('#bp')
let onLauncher = on => {}

const $ = (s, r = R) => r.querySelector(s), $$ = (s, r = R) => [...r.querySelectorAll(s)]
const icon = (n, c = '') => `<svg class="i ${c}"><use href="#i-${n}"/></svg>`
const fmt = n => Math.round(n).toLocaleString('vi-VN')
const pct = n => n.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')
const ini = n => { const w = n.trim().split(/\s+/); return w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0][0] }
// The line at the top of a screen: figures, each with a short label ([value, label, tone]); buttons at the right.
const say = (items, acts = '') => `<div class="say">${items.filter(Boolean).map(([v, l, tone = '']) => `<div class="k ${tone}"><b class="num">${v}</b><span>${l}</span></div>`).join('')}<div class="acts">${acts}</div></div>`

/* ── Screens of "Mở rộng": [id, name, live line, drawn in this mockup?] ── */
const APPS = [
  ['Vận hành', 'Việc hằng ngày của công ty', [
    ['feed', 'Bảng tin', '2 tin mới, 1 thông báo đang ghim', 1],
    ['people', 'Nhân sự', '22 người, 1 thử việc chờ duyệt', 1],
    ['requests', 'Yêu cầu chi tiết', '4 yêu cầu chờ anh', 1],
    ['calendar', 'Lịch', 'Hôm nay 4 lịch, gần nhất 10:30', 1],
    ['task', 'Quản lý Task', '18 đang mở, 3 chờ duyệt', 1],
    ['notes', 'Ghi chú', '12 ghi chú, 2 được chia sẻ', 1],
    ['rewards', 'Đổi thưởng', '510 sao tháng này, 2 lượt đổi chờ duyệt', 1],
  ]],
  ['Bán hàng', 'Đơn, chi phí và kết nối', [
    ['report', 'Báo cáo chi phí', '%CPQC 27,6%, 1 người vượt ngưỡng', 1],
    ['ads', 'Quảng cáo', '48 tài khoản, 2 tài khoản cần xem', 1],
    ['orders', 'Quản lý đơn hàng', '171 đơn tháng này, 5 cần kiểm tra', 1],
    ['connect', 'Cấu hình kết nối', '7 nguồn mỗi Team, 1 nguồn đang tắc', 1],
  ]],
]
const NAME = Object.fromEntries(APPS.flatMap(g => g[2].map(a => [a[0], a[1]])))
let open = [], active = ''

function renderLauncher() {
  let k = 0
  $('#lGroups').innerHTML = APPS.map(([h, sub, items]) => `<div class="l-group"><h3>${h}<small>${sub}</small></h3><div class="cells">${items.map(([id, name, line, on]) =>
    `<button class="cell ${open.includes(id) ? 'open' : ''}" style="--k:${k++}" data-open="${id}" data-name="${fold(name)}" ${on ? '' : 'aria-disabled="true" tabindex="-1"'}><b>${name}</b><span><i></i>${line}</span>${icon('arrow')}</button>`).join('')}${'<div class="cell fill" aria-hidden="true" data-name=""></div>'.repeat((4 - items.length % 4) % 4)}</div></div>`).join('')
}
function launcher(on) {
  BP.classList.toggle('launching', on); onLauncher(on)
  if (on) { renderLauncher(); $('#lFind').value = ''; filterCells(); setTimeout(() => $('#lFind').focus(), 60) }
}
function filterCells() {
  const q = fold($('#lFind').value.trim()); let hit = 0
  $$('.cell').forEach(c => { const miss = q && (!c.dataset.name || !c.dataset.name.includes(q)); c.classList.toggle('miss', !!miss); if (!miss && c.dataset.name) hit++ })
  $$('.l-group').forEach(g => g.hidden = !$$('.cell:not(.miss):not(.fill)', g).length); $('#lNone').hidden = hit > 0
}
function renderTabs() {
  $('#tabs').innerHTML = open.map(id => `<div class="tab" role="tab" tabindex="0" aria-selected="${id === active}" data-tab="${id}"><span class="dot"></span>${NAME[id]}<span class="x" role="button" aria-label="Đóng ${NAME[id]}" data-close="${id}">${icon('x', 'xs')}</span></div>`).join('')
    + `<button class="tab-add" data-launch aria-label="Mở thêm màn" title="Mở thêm màn">${icon('plus', 'sm')}</button>`
  $$('.page').forEach(p => p.hidden = p.id !== 'p-' + active); $('#empty').hidden = open.length > 0
  $('#card').classList.remove('on')
}
function show(id) { if (!open.includes(id)) open.push(id); active = id; renderTabs(); $('#stage').scrollTop = 0; if (LV) LV.shown(id); else if (id === 'report') requestAnimationFrame(() => requestAnimationFrame(drawRuler)) }
function closeTab(id) { const i = open.indexOf(id); open.splice(i, 1); if (active === id) active = open[Math.max(0, i - 1)] ?? ''; renderTabs(); if (!open.length) launcher(true) }

/* ── Bảng tin ── */
const POSTS = [
  { day: 'Đang ghim', sub: 'Thông báo chính thức', official: 1, mine: 1, who: 'Trần Hoàng Nam', role: 'CEO · hôm qua 08:15', tag: ['act', 'pin', 'Chính thức'], title: 'Kế hoạch tháng 12/2026', body: 'Cả nhà mình chốt 3 mục tiêu chung cho tháng này:', goals: ['Doanh số toàn công ty tăng 15% so với tháng trước.', 'Giữ %CPQC dưới 28% ở mọi Team.', 'Mỗi Team ra tối thiểu 2 mã sản phẩm test mới.'], after: 'Leader cập nhật tiến độ vào Quản lý Task trước 17h thứ Sáu hằng tuần.', file: ['Ke-hoach-thang-12.pdf', '471 KB'], likes: 29, replies: [['Phan Hải Yến', 'Team Malaysia triển khai ngay ạ.'], ['Nguyễn Đức Long', 'Việt Nam đã chia mục tiêu cho từng bạn.'], ['Lý Bảo Ngọc', 'Thái Lan gửi kế hoạch test trong hôm nay.']] },
  { day: 'Hôm nay', sub: 'Thứ Sáu 11/12', mine: 1, who: 'Bùi Thanh Tâm', role: 'Team Việt Nam · 09:20', body: 'Mã M2 vừa qua mốc 500 đơn trong tuần. Cảm ơn cả Team đã trực tối ba hôm liền.', likes: 12, replies: [['Đỗ Khánh Vy', 'Tuần sau mình thử thêm 2 mẫu video mới.']] },
  { day: 'Hôm nay', sys: 1, who: 'THN Copilot', role: 'tự đăng · 08:00', body: 'Chào <b>Hoàng Gia Huy</b>, người mới của Team Việt Nam từ 24/11. Hôm nay là sinh nhật <b>Võ Thị Mai</b>.', likes: 18, replies: [] },
  { day: 'Hôm qua', sub: 'Thứ Năm 10/12', who: 'Đỗ Khánh Vy', role: 'Team Việt Nam · 16:40', body: 'Year End Party 27/12 đã có trên Lịch công ty. Mọi người xác nhận tham gia trước thứ Sáu tuần sau.', likes: 21, replies: [['Lê Thu Hà', 'Phòng Nhân sự đủ 5 người.']] },
  { day: 'Hôm qua', official: 1, who: 'Lê Thu Hà', role: 'Nhân sự · 10:05', tag: ['act', '', 'Chính thức'], body: 'Bảng công tuần 49 đã chốt. Ai thấy thiếu ngày thì báo Leader trước 12h thứ Hai.', likes: 9, replies: [] },
]
let feedF = 'all', wished = false
function renderFeed() {
  const list = POSTS.filter(p => feedF === 'all' || (feedF === 'official' ? p.official : p.mine)), days = [...new Set(list.map(p => p.day))]
  const post = (p, i) => `<article class="post ${p.sys ? 'sys' : ''}"><header>${p.sys ? `<span class="face">${cubeSvg(26)}</span>` : `<span class="face">${ini(p.who)}</span>`}<div><b>${p.who}</b> <small>${p.role}</small></div>${p.tag ? `<span class="tag ${p.tag[0]}">${p.tag[1] ? icon(p.tag[1], 'xs') : ''}${p.tag[2]}</span>` : ''}</header>
    ${p.title ? `<h4>${p.title}</h4>` : ''}<p class="body">${p.body}</p>${p.goals ? `<ol>${p.goals.map(g => `<li>${g}</li>`).join('')}</ol><p class="body">${p.after}</p>` : ''}
    ${p.file ? `<span class="file">${icon('file', 'sm')}${p.file[0]} <small>${p.file[1]}</small></span>` : ''}
    <footer><button class="react" aria-pressed="${!!p.liked}" data-like="${POSTS.indexOf(p)}">${icon('heart', 'sm')}<span class="num">${p.likes}</span></button><span class="react" style="pointer-events:none">${icon('msg', 'sm')}<span class="num">${p.replies.length}</span></span></footer>
    ${p.replies.length ? `<ul class="replies">${p.replies.map(([n, t]) => `<li><b>${n}</b>${t}</li>`).join('')}</ul>` : ''}</article>`
  $('#p-feed').innerHTML = say([[1, 'Bài ghim'], [1, 'Sinh nhật hôm nay'], [1, 'Người mới']],
      `<button class="btn ${wished ? '' : 'pri'}" data-wish ${wished ? 'disabled' : ''}>${wished ? icon('check', 'sm') + 'Đã chúc mừng' : 'Chúc mừng Mai'}</button><div class="seg" role="group" aria-label="Lọc tin">${[['all', 'Tất cả'], ['official', 'Chính thức'], ['mine', 'Team của tôi']].map(([k, l]) => `<button aria-pressed="${feedF === k}" data-feedf="${k}">${l}</button>`).join('')}</div>`)
    + `<div class="strip"><div><small>Sinh nhật hôm nay</small><b>Võ Thị Mai</b> · Team Việt Nam</div><div><small>15/12</small><b>Cao Minh Đức</b> · Team Thái Lan</div><div><small>23/12</small><b>Lâm Ngọc Trâm</b> · Team Việt Nam</div><div><small>Người mới</small><b>Hoàng Gia Huy</b> · vào 24/11</div></div>`
    + `<div class="feed">${days.map(d => { const ps = list.filter(p => p.day === d); return `<section class="day"><h3>${d}<small>${ps[0].sub ?? ''}</small></h3><div>${ps.map(post).join('')}</div></section>` }).join('') || '<p style="padding:40px 0">Chưa có tin nào ở mục này.</p>'}</div>`
    + `<form class="post-box" id="postBox" autocomplete="off"><input id="postText" placeholder="Viết cho cả công ty…" aria-label="Viết bài"><span class="to">Toàn công ty</span><button class="btn pri sm">${icon('send', 'xs')}Đăng</button></form>`
}

/* ── Nhân sự ── */
const TEAMS = [
  ['Việt Nam', [['Nguyễn Đức Long', 'Leader', 'LONG', 'THN004', '01/06/2022'], ['Võ Thị Mai', 'Ads Facebook', 'MAI01', 'THN005', '13/02/2023'], ['Đặng Quốc Bảo', 'Ads Google', 'BAO02', 'THN006', '04/09/2023'], ['Hoàng Gia Huy', 'Test', 'HUY03', 'THN007', '24/11/2026', 'trial'],
    ['Bùi Thanh Tâm', 'Ads Facebook', 'TAM', 'THN008', '15/08/2022'], ['Đỗ Khánh Vy', 'Ads TikTok', 'VY05', 'THN010', '20/05/2024'], ['Tạ Quỳnh Anh', 'Ads Facebook', 'ANH06', 'THN011', '02/01/2025'],
    ['Lê Thu Hà', 'Nhân sự', '', 'THN002', '12/01/2021'], ['Phạm Văn Hùng', 'Kế toán trưởng', '', 'THN003', '01/03/2021'], ['Lâm Ngọc Trâm', 'Kế toán', '', 'THN009', '19/10/2022'], ['Trần Thị Hoa', 'Thủ quỹ', '', 'THN021', '07/07/2023'], ['Nguyễn Minh Khôi', 'Trợ lý CEO', '', 'THN022', '11/11/2024']]],
  ['Thái Lan', [['Lý Bảo Ngọc', 'Leader', 'NGOC', 'THN012', '10/03/2022'], ['Ngô Phương Linh', 'Ads Facebook', 'LINH07', 'THN013', '18/07/2023'], ['Cao Minh Đức', 'Ads Google', 'DUC08', 'THN014', '05/11/2023'], ['Trịnh Hải Nam', 'Ads Facebook', 'NAM09', 'THN015', '22/04/2024'], ['Vũ Thu Hà', 'Test', 'HA10', 'THN016', '09/09/2025']]],
  ['Malaysia', [['Phan Hải Yến', 'Leader', 'YEN', 'THN017', '03/05/2022'], ['Đinh Quang Huy', 'Ads Facebook', 'QHUY11', 'THN018', '14/08/2023'], ['Mai Thanh Tùng', 'Ads Google', 'TUNG12', 'THN019', '27/02/2024'], ['Dương Mỹ Linh', 'Test', 'MLINH13', 'THN020', '16/06/2025']]],
]
let trialDone = false, peopleMore = false, picked = ''
function renderPeople() {
  const row = (p, t, i) => `<button class="who ${i ? '' : 'lead'}" aria-pressed="${picked === p[3]}" data-who="${p[3]}" data-name="${fold(p[0])}"><span class="face">${ini(p[0])}</span><span><b>${p[0]}</b><small>${p[1]}${p[2] ? `<span class="mono">${p[2]}</span>` : ''}</small></span>${p[5] && !trialDone ? '<span class="tag warn">Thử việc</span>' : ''}</button>`
  $('#p-people').innerHTML = say([[trialDone ? 22 : 21, 'Chính thức'], [16, 'Có mã Ads'], [trialDone ? 0 : 1, 'Thử việc chờ duyệt', trialDone ? '' : 'warn']],
      `${trialDone ? '' : '<button class="btn pri" data-trial>Duyệt Hoàng Gia Huy</button>'}<label class="find">${icon('search', 'sm')}<input id="whoFind" placeholder="Tìm người" aria-label="Tìm người"></label><button class="more" data-pmore aria-expanded="${peopleMore}">22 người</button>`)
    + `<div class="extra" ${peopleMore ? '' : 'hidden'}><span><b>${trialDone ? 22 : 21}</b> chính thức</span><span><b>${trialDone ? 0 : 1}</b> thử việc</span><span><b>3</b> Team</span><span><b>22</b> người đều có tài khoản</span><span><b>1</b> người vào trong 30 ngày</span></div>`
    + `<div class="org"><button class="ceo" data-who="THN001"><span class="face">TN</span><span><b>Trần Hoàng Nam</b><small>CEO</small></span></button><div class="stem"></div>
      <div class="teams">${TEAMS.map(([t, ps]) => `<section class="team"><h3>${t}<small>${ps.length} người</small></h3>${ps.map((p, i) => row(p, t, i)).join('')}</section>`).join('')}</div></div>`
}
function showCard(code) {
  picked = code
  const flat = TEAMS.flatMap(([t, ps]) => ps.map(p => [...p.slice(0, 5), p[5], t])), p = code === 'THN001' ? ['Trần Hoàng Nam', 'CEO', '', 'THN001', '01/01/2021', '', 'Công ty'] : flat.find(x => x[3] === code)
  const trial = p[5] && !trialDone
  $('#card').innerHTML = `<button class="close" data-card-x aria-label="Đóng">${icon('x', 'sm')}</button><span class="face lg">${ini(p[0])}</span><h3>${p[0]}</h3><p class="role">${p[1]} · ${p[6] === 'Công ty' ? 'THN Solutions' : 'Team ' + p[6]}</p>
    <dl><div><dt>Mã nhân sự</dt><dd class="mono">${p[3]}</dd></div><div><dt>Ngày vào</dt><dd class="num">${p[4]}</dd></div><div><dt>Trạng thái</dt><dd>${trial ? '<span class="tag warn">Thử việc</span>' : '<span class="tag ok">Chính thức</span>'}</dd></div><div><dt>Tài khoản</dt><dd>Hoạt động</dd></div>${p[2] ? `<div><dt>Mã Ads</dt><dd class="mono">${p[2]}</dd></div>` : ''}</dl>
    <div class="foot">${trial ? '<button class="btn pri" data-trial>Duyệt chính thức</button>' : ''}<button class="btn">Sửa hồ sơ</button></div>`
  $('#card').classList.add('on'); $$('.who').forEach(w => w.setAttribute('aria-pressed', w.dataset.who === code))
}

/* ── Quản lý Task ── */
const WAIT = [['Báo cáo hiệu quả mã M2 tuần 2', 'Nguyễn Đức Long', 'Hôm nay', 1], ['Test 3 mẫu landing page cho nồi chiên không dầu', 'Hoàng Gia Huy', 'Hôm nay', 1], ['Dịch landing page sang tiếng Thái', 'Lý Bảo Ngọc', 'Còn 1 ngày', 0]]
const COLS = [['Hôm nay', 'Thứ Sáu 11/12'], ['Tuần này', 'tới Chủ nhật 13/12'], ['Tuần sau', '14/12 tới 20/12'], ['Sau đó', 'từ 21/12']]
// [title, who, date, column, state (todo | doing | review), urgent]
const GROUPS = [
  ['Việc cá nhân', '2 việc', [['Duyệt ngân sách quảng cáo tháng 1/2027', 'Trần Hoàng Nam', '13/12', 1, 'todo', 1], ['Gặp đối tác kho vận Malaysia', 'Trần Hoàng Nam', '19/12', 2, 'todo']]],
  ['Marketing Việt Nam', '9 việc · 8 người', [['Báo cáo hiệu quả mã M2 tuần 2', 'Nguyễn Đức Long', 'hôm nay', 0, 'review', 1], ['Test 3 mẫu landing page cho nồi chiên không dầu', 'Hoàng Gia Huy', 'hôm nay', 0, 'review'], ['Nhân ngân sách camp mã M2 thêm 30%', 'Võ Thị Mai', '12/12', 1, 'doing'], ['A/B test bảng so sánh giá trên landing', 'Tạ Quỳnh Anh', '15/12', 2, 'doing'], ['Làm lại thumbnail video máy massage', 'Võ Thị Mai', '16/12', 2, 'todo'], ['Nghiên cứu 10 sản phẩm tiềm năng mùa Tết', 'Hoàng Gia Huy', '17/12', 2, 'todo']]],
  ['Thị trường quốc tế', '6 việc · 7 người', [['Đối soát COD Malaysia tháng 11', 'Phan Hải Yến', 'hôm nay', 0, 'doing'], ['Dịch landing page sang tiếng Thái', 'Lý Bảo Ngọc', '12/12', 1, 'review'], ['Chốt kế hoạch kinh doanh Q1/2027', 'Trần Hoàng Nam', '16/12', 2, 'doing', 1]]],
  ['Văn phòng & Nhân sự', '5 việc · 5 người', [['Đăng tin tuyển 2 nhân sự Ads Facebook', 'Lê Thu Hà', '13/12', 1, 'doing'], ['Mua sắm quà Tết cho nhân sự', 'Trần Thị Hoa', '20/12', 2, 'todo'], ['Gia hạn hợp đồng thuê văn phòng 2027', 'Nguyễn Minh Khôi', '22/12', 3, 'doing', 1], ['Chuẩn bị Year End Party 27/12', 'Đỗ Khánh Vy', '25/12', 3, 'todo']]],
]
const okd = new Set(); let taskMore = false
function renderTask() {
  const left = WAIT.length - okd.size
  const job = j => `<div class="job"><span class="st ${j[4]}" title="${{ todo: 'Cần làm', doing: 'Đang làm', review: 'Chờ duyệt' }[j[4]]}"></span><b>${j[0]}</b><small><span class="face" style="width:20px;height:20px;font-size:8.5px">${ini(j[1])}</span>${j[1].split(' ').slice(-2).join(' ')} · <span class="num ${j[5] ? 'hot' : ''}">${j[5] ? 'gấp · ' : ''}${j[2]}</span></small></div>`
  $('#p-task').innerHTML = say([[4, 'Tới hạn hôm nay'], [left, 'Chờ duyệt', left ? 'warn' : '']],
      `<button class="btn pri">${icon('plus', 'sm')}Tạo task</button><button class="more" data-tmore aria-expanded="${taskMore}">22 task</button>`)
    + `<div class="extra" ${taskMore ? '' : 'hidden'}><span><b>5</b> cần làm</span><span><b>8</b> đang làm</span><span><b>${left}</b> chờ duyệt</span><span><b>${4 + okd.size}</b> hoàn thành</span><span><b>1</b> tạm ngừng</span><span><b>1</b> đã hủy</span></div>`
    + `<section class="wait"><h3>Chờ anh duyệt</h3><ul>${WAIT.map(([t, who, due, now], i) => `<li class="${okd.has(i) ? 'done' : ''}"><b>${t}</b><span class="by"><span class="face">${ini(who)}</span>${who}</span><span class="due ${now && !okd.has(i) ? 'now' : ''}">${okd.has(i) ? 'Đã duyệt' : due}</span>${okd.has(i) ? `<span class="tag ok">${icon('check', 'xs')}Xong</span>` : `<button class="btn sm" data-ok="${i}">Duyệt</button>`}</li>`).join('')}</ul></section>`
    + `<div class="plan"><div class="h c0"></div>${COLS.map(([h, s], i) => `<div class="h ${i ? '' : 'today'}"><b>${h}</b><small>${s}</small></div>`).join('')}
      ${GROUPS.map(([g, sub, jobs]) => `<div class="c0"><b>${g}</b><small>${sub}</small></div>${COLS.map((_, c) => `<div class="${c ? '' : 'today'}">${jobs.filter(j => j[3] === c).map(job).join('')}</div>`).join('')}`).join('')}</div>`
    + `<div class="legend"><span><i class="st"></i>Cần làm</span><span><i class="st doing"></i>Đang làm</span><span><i class="st review"></i>Chờ duyệt</span><span>Chỉ hiện việc đang mở. Việc đã xong nằm trong "22 task".</span></div>`
}

/* ── Báo cáo chi phí ── */
const REPORT = {
  'Việt Nam': [['Hoàng Gia Huy', 'THN007 · Test', 73972984, 23462275, 146], ['Đặng Quốc Bảo', 'THN006 · Ads Google', 74299871, 20952746, 146], ['Võ Thị Mai', 'THN005 · Ads Facebook', 64334297, 17389097, 136], ['Chưa nhận diện', 'Chờ gắn mã Ads', 2730000, 721205, 6], ['Nguyễn Đức Long', 'THN004 · Leader', 40003737, 8006074, 82], ['Tạ Quỳnh Anh', 'THN011 · Ads Facebook', 51240000, 15884400, 104], ['Đỗ Khánh Vy', 'THN010 · Ads TikTok', 68915000, 18193560, 139], ['Bùi Thanh Tâm', 'THN008 · Ads Facebook', 37420000, 8419500, 71]],
  'Thái Lan': [['Trịnh Hải Nam', 'THN015 · Ads Facebook', 58310000, 16910000, 118], ['Ngô Phương Linh', 'THN013 · Ads Facebook', 79440000, 21687000, 162], ['Cao Minh Đức', 'THN014 · Ads Google', 66125000, 16531000, 127], ['Lý Bảo Ngọc', 'THN012 · Leader', 30980000, 6506000, 59]],
  'Malaysia': [['Đinh Quang Huy', 'THN018 · Ads Facebook', 47260000, 13232800, 88], ['Mai Thanh Tùng', 'THN019 · Ads Google', 52870000, 13746200, 97], ['Phan Hải Yến', 'THN017 · Leader', 28110000, 6184200, 51]],
}
let repTeam = 'Việt Nam', repOpen = '', LIMIT = 30, MAXP = 45
function renderReport() {
  const rows = REPORT[repTeam], S = rows.reduce((a, r) => a + r[2], 0), C = rows.reduce((a, r) => a + r[3], 0), O = rows.reduce((a, r) => a + r[4], 0)
  const over = rows.filter(r => r[3] / r[2] * 100 >= LIMIT), worst = over[0]
  const line = (r, i, sum) => { const p = r[3] / r[2] * 100, isOver = p >= LIMIT
    const days = Array.from({ length: 11 }, (_, d) => Math.max(8, p + Math.sin(d * 1.7 + i * 2.1) * 5 + (d > 7 && isOver ? 3 : 0)))
    return `<button class="r-row r-line ${sum ? 'sum' : ''} ${isOver ? 'over' : ''}" ${sum ? 'tabindex="-1" style="cursor:default"' : `data-rep="${r[0]}" aria-expanded="${repOpen === r[0]}"`}><span class="nm"><b>${r[0]}</b><small>${r[1]}</small></span><span class="track" data-p="${Math.min(p, MAXP) / MAXP * 100}"><i></i><u></u></span><span class="p num">${pct(p)}%</span><span class="v num">${fmt(r[2])}</span><span class="v num">${fmt(r[3])}</span><span class="v num">${r[4]}</span></button>`
      + (sum ? '' : `<div class="r-days ${repOpen === r[0] ? 'on' : ''}"><p>${isOver ? `<b>${r[0]}</b> · vượt ngưỡng 3 ngày liền · chi phí +18%, đơn +4%` : `<b>${r[0]}</b> · trong ngưỡng 11 ngày`}</p><div class="bars">${days.map((v, d) => `<div><div class="col"><i class="${Math.round(v) >= LIMIT ? 'over' : ''}" style="height:${Math.min(v, MAXP) / MAXP * 100}%"></i></div><b class="num">${Math.round(v)}%</b>${d + 1}/12</div>`).join('')}</div></div>`) }
  $('#p-report').innerHTML = say([[48, 'Tài khoản · 10:30'], [over.length, `Vượt ngưỡng ${LIMIT}%`, over.length ? 'bad' : '']],
      worst ? `<button class="btn pri" data-rep="${worst[0]}">Vì sao ${worst[0].split(' ').pop()} cao?</button>` : '')
    + `<div class="rep-bar"><div class="seg" role="group" aria-label="Team">${Object.keys(REPORT).map(t => `<button aria-pressed="${t === repTeam}" data-repteam="${t}">${t}</button>`).join('')}</div><span class="when">Tháng 12/2026 · tính tới 11/12</span></div>`
    + `<div class="ruler"><div class="r-row r-head"><span>Nhân sự</span><span class="r-scale"><span style="left:0">0%</span><span style="left:33.333%">15%</span><span class="lim" style="left:66.667%">ngưỡng ${LIMIT}%</span><span style="left:100%;transform:translate(-100%,-50%)">${MAXP}%</span></span><span class="r">%CPQC</span><span class="r">Doanh số</span><span class="r">Chi phí QC</span><span class="r">Đơn</span></div>
      ${line([`Cả Team ${repTeam}`, `${rows.length} dòng nhân sự`, S, C, O], 9, true)}${[...rows].sort((a, b) => b[3] / b[2] - a[3] / a[2]).map((r, i) => line(r, i)).join('')}</div>`
}
function drawRuler() { $$('#p-report .track').forEach(t => { t.querySelector('i').style.width = t.dataset.p + '%'; t.querySelector('u').style.left = t.dataset.p + '%' }) }

/* ── Quản lý đơn hàng ── */
// [id, day, time, buyer, phone, address, package, price, runner, code, source, reason to check]
const ORDERS = [
  [12846, 'Hôm nay · 11/12', '09:39', 'Hoàng Hữu Bình', '0900000020', 'đường số 22, TP. Thái Nguyên', 'Gói 1 hộp · Serum Sáng Da A1', 890000, 'Võ Thị Mai', 'MAI01', 'LadiPage', 'Địa chỉ thiếu số nhà'],
  [12845, 'Hôm nay · 11/12', '09:26', 'Trần Thu Phúc', '0900000069', '58 đường số 7, TP. Vinh, Nghệ An', 'Gói 1 hộp · Dầu Gội Thảo Mộc H', 320000, 'Hoàng Gia Huy', 'HUY03', 'Webcake', ''],
  [12844, 'Hôm nay · 11/12', '09:07', 'Vũ Thanh Hạnh', '0900000938', '38 đường số 16, Q. Ninh Kiều, Cần Thơ', 'Gói 1 hộp · Viên Uống Collagen C+', 690000, 'Đặng Quốc Bảo', 'BAO02', 'LadiPage', 'Số này đã đặt 1 đơn trong 7 ngày'],
  [12843, 'Hôm nay · 11/12', '09:06', 'Hồ Thị Bình', '0900000652', '202 đường số 9, Q. Hải Châu, Đà Nẵng', 'Gói 1 hộp · Kem Chống Nắng S50', 390000, 'Hoàng Gia Huy', 'HUY03', 'POS', ''],
  [12842, 'Hôm nay · 11/12', '08:47', 'Hồ Quốc Tú', '0900000667', '89 đường số 30, TP. Thủ Đức, TP. Hồ Chí Minh', 'Gói 1 hộp · Viên Uống Collagen C+', 590000, 'Đặng Quốc Bảo', 'BAO02', 'LadiPage', 'Giá 590.000 khác bảng giá 690.000'],
  [12841, 'Hôm nay · 11/12', '08:24', 'Võ Quốc Loan', '0900000089', '238 đường số 4, TP. Biên Hòa, Đồng Nai', 'Gói 1 hộp · Serum Sáng Da A1', 890000, 'Nguyễn Đức Long', 'LONG', 'POS', ''],
  [12840, 'Hôm qua · 10/12', '21:30', 'Đỗ Văn Trang', '0900000730', '4 đường số 26, TP. Thái Nguyên', 'Gói 1 hộp · Kem Chống Nắng S50', 390000, 'Hoàng Gia Huy', 'HUY03', 'LadiPage', ''],
  [12839, 'Hôm qua · 10/12', '20:40', 'Phạm Hữu Giang', '0900000129', '41 đường số 27, TP. Vinh, Nghệ An', 'Gói 1 hộp · Trà Thảo Mộc T7', 450000, '', '', 'Webcake', 'Link không mang mã Ads nào'],
  [12838, 'Hôm qua · 10/12', '19:47', 'Huỳnh Văn Dung', '0900000557', '5 đường số 29, Q. Bình Thạnh, TP. Hồ Chí Minh', 'Combo 3 hộp · Viên Uống Collagen C+', 1790000, 'Đặng Quốc Bảo', 'BAO02', 'LadiPage', 'Đơn lớn hơn 1,5 triệu, cần gọi xác nhận'],
]
let ordF = 'check', ordPick = 12846; const ordDone = new Map()
function renderOrders() {
  const need = ORDERS.filter(o => o[11] && !ordDone.has(o[0])), list = ordF === 'check' ? need : ordF === 'seen' ? ORDERS.filter(o => ordDone.has(o[0])) : ORDERS
  if (!list.some(o => o[0] === ordPick)) ordPick = list[0]?.[0]
  const days = [...new Set(list.map(o => o[1]))], o = ORDERS.find(x => x[0] === ordPick)
  const item = x => `<button class="o-item" aria-pressed="${x[0] === ordPick}" data-ord="${x[0]}"><time class="mono">${x[2]}</time><span><b>${x[3]}</b><small>${x[6]}</small></span><span class="amt num">${fmt(x[7])}${ordDone.has(x[0]) ? `<span class="tag ${ordDone.get(x[0]) === 'ok' ? 'ok' : 'bad'}">${ordDone.get(x[0]) === 'ok' ? 'Đã ghi nhận' : 'Đã loại'}</span>` : x[11] ? '<span class="tag warn">Cần xem</span>' : ''}</span></button>`
  const view = !o ? `<div class="o-view"><p class="o-empty">Không còn đơn nào ở mục này.</p></div>` : `<div class="o-view"><span class="id mono">#${o[0]} · ${o[1].split(' · ')[0].toLowerCase()} ${o[2]}</span><h3>${o[3]}</h3><p class="line"><span class="num">${o[4]}</span> · ${o[5]}</p>
      <div class="o-facts"><div><small>Gói mua</small><b>${o[6]}</b></div><div><small>Thu hộ</small><b class="num">${fmt(o[7])} đ</b></div><div><small>Người chạy</small><b>${o[8] || 'Chưa nhận diện'}</b></div></div>
      <div class="road"><h4>Đường đi của đơn</h4><ol>
        <li><time class="mono">${o[2]}</time><i></i><span><b>Về từ ${o[10]}</b></span></li>
        <li><time class="mono">${o[2]}</time><i></i><span><b>Lọc trùng và số đen:</b> ${/7 ngày/.test(o[11]) ? 'trùng số, giữ lại chờ anh xem' : 'sạch'}</span></li>
        <li class="${o[8] ? '' : 'stop'}"><time class="mono">${o[2]}</time><i></i><span>${o[8] ? `<b>Gán ${o[8]}</b> theo mã <span class="mono">${o[9]}</span>` : '<b>Chưa gán được người chạy</b>'}</span></li>
        ${o[11] ? `<li class="stop"><time class="mono">${o[2]}</time><i></i><span><b>Dừng lại chờ anh:</b> ${o[11].charAt(0).toLowerCase() + o[11].slice(1)}</span></li>` : `<li><time class="mono">${o[2]}</time><i></i><span><b>Báo đơn</b> cho ${o[8].split(' ').pop()} và nhóm Team Việt Nam</span></li>`}
      </ol></div>
      ${o[11] && !ordDone.has(o[0]) ? `<div class="verdict"><p><b>Cần anh quyết:</b> ${o[11].charAt(0).toLowerCase() + o[11].slice(1)}.</p><button class="btn" data-ordno="${o[0]}">Loại đơn</button><button class="btn pri" data-ordok="${o[0]}">Đúng, ghi nhận</button></div>` : ordDone.has(o[0]) ? `<div class="verdict"><p>${ordDone.get(o[0]) === 'ok' ? 'Anh đã ghi nhận đơn này. Em đã báo đơn cho người chạy.' : 'Anh đã loại đơn này. Em đã ghi lý do.'}</p></div>` : ''}</div>`
  $('#p-orders').innerHTML = say([[6, 'Đơn hôm nay'], [6, 'Đã gán người'], [need.length, 'Cần xem', need.length ? 'warn' : '']],
      `<label class="find">${icon('search', 'sm')}<input placeholder="Mã đơn, khách, SĐT" aria-label="Tìm đơn"></label>`)
    + `<div class="ord-bar"><div class="seg" role="group" aria-label="Lọc đơn">${[['check', 'Cần kiểm tra', need.length], ['all', 'Đã ghi nhận', 171], ['seen', 'Đã kiểm tra', ordDone.size]].map(([k, l, n]) => `<button aria-pressed="${ordF === k}" data-ordf="${k}">${l}<span class="n num">${n}</span></button>`).join('')}</div><span style="margin-left:auto;color:var(--t-ink-3);font-size:13px">Team Việt Nam · tháng 12/2026</span></div>`
    + `<div class="ord"><div class="o-list">${days.map(d => `<h3>${d}</h3>${list.filter(x => x[1] === d).map(item).join('')}`).join('') || '<p class="o-empty">Không còn đơn nào ở mục này.</p>'}</div>${view}</div>`
}

/* ── Events ── */
R.addEventListener('click', e => {
  const t = e.target.closest('[data-close],[data-tab],[data-launch],[data-open],[data-like],[data-wish],[data-feedf],[data-trial],[data-pmore],[data-who],[data-card-x],[data-ok],[data-tmore],[data-rep],[data-repteam],[data-ord],[data-ordf],[data-ordok],[data-ordno],#scrim')
  if (!t) return
  const d = t.dataset
  if (t.id === 'scrim') return open.length && launcher(false)
  if ('close' in d) return closeTab(d.close)
  if ('tab' in d) return show(d.tab)
  if ('launch' in d) return launcher(true)
  if ('open' in d) { if (t.getAttribute('aria-disabled')) return; launcher(false); return show(d.open) }
  if ('like' in d) { const p = POSTS[d.like]; p.liked = !p.liked; p.likes += p.liked ? 1 : -1; return renderFeed() }
  if ('wish' in d) { wished = true; return renderFeed() }
  if ('feedf' in d) { feedF = d.feedf; return renderFeed() }
  if ('trial' in d) { trialDone = true; renderPeople(); if ($('#card').classList.contains('on')) showCard(picked); return }
  if ('pmore' in d) { peopleMore = !peopleMore; return renderPeople() }
  if ('who' in d) return showCard(d.who)
  if ('cardX' in d) { picked = ''; $('#card').classList.remove('on'); return $$('.who').forEach(w => w.setAttribute('aria-pressed', false)) }
  if ('ok' in d) { okd.add(+d.ok); return renderTask() }
  if ('tmore' in d) { taskMore = !taskMore; return renderTask() }
  if ('repteam' in d) { repTeam = d.repteam; repOpen = ''; renderReport(); return requestAnimationFrame(() => requestAnimationFrame(drawRuler)) }
  if ('rep' in d) { repOpen = repOpen === d.rep ? '' : d.rep; $$('#p-report .r-line[data-rep]').forEach(b => { const on = b.dataset.rep === repOpen; b.setAttribute('aria-expanded', on); b.nextElementSibling.classList.toggle('on', on) }); if (repOpen) $(`#p-report .r-line[data-rep="${repOpen}"]`).scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return }
  if ('ordf' in d) { ordF = d.ordf; return renderOrders() }
  if ('ord' in d) { ordPick = +d.ord; return renderOrders() }
  if ('ordok' in d) { ordDone.set(+d.ordok, 'ok'); return renderOrders() }
  if ('ordno' in d) { ordDone.set(+d.ordno, 'no'); return renderOrders() }
})
R.addEventListener('keydown', e => {
  if (e.key === 'Escape' && BP.classList.contains('launching') && open.length) launcher(false)
  if (e.key === 'Enter' && e.target.matches('.tab')) show(e.target.dataset.tab)
})
$('#lFind').addEventListener('input', filterCells)
$('#lFind').addEventListener('keydown', e => { if (e.key === 'Enter') { const c = $('.cell:not(.miss):not(.fill):not([aria-disabled])'); if (c) { launcher(false); show(c.dataset.open) } } })
R.addEventListener('input', e => { if (e.target.id === 'whoFind') { const q = fold(e.target.value.trim()); $$('#p-people .who').forEach(w => w.classList.toggle('gone', !!q && !w.dataset.name.includes(q))) } })
R.addEventListener('submit', e => {
  e.preventDefault(); if (e.target.id !== 'postBox') return
  const v = $('#postText').value.trim(); if (!v) return
  POSTS.splice(1, 0, { day: 'Hôm nay', sub: 'Thứ Sáu 11/12', mine: 1, who: 'Trần Hoàng Nam', role: 'CEO · vừa xong', body: v.replace(/&/g, '&amp;').replace(/</g, '&lt;'), likes: 0, replies: [] }); feedF = 'all'; renderFeed()
})

/* ADD:A js */
/* Icons these three screens need beyond the shared sprite (same stroke as svg.i). */
const RQ_I = {
  clock: 'M12 7.5V12l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2.5h-15zM10 21h4',
  video: 'M4 7h11v10H4zM15 10.5l5-3v9l-5-3',
  place: 'M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  share: 'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  eye: 'M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
}
const rqIco = (n, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${RQ_I[n]}"/></svg>`
const rqEsc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/* ── Yêu cầu chi tiết ── */
// The road each kind of request travels (ADR-0100, ADR-0104); the holder of each step unless the request names one.
const RQ_PATH = {
  pay: ['Leader', 'Trưởng bộ phận mua', 'KT thanh toán', 'KT tổng hợp', 'Kế toán trưởng', 'Trợ lý', 'CEO', 'Thủ quỹ chi', 'KT trưởng khoá'],
  buy: ['Leader', 'Trưởng bộ phận mua', 'CEO'],
  sign: ['Nhân sự kiểm tra', 'CEO ký', 'Lưu trữ'],
}
const RQ_KIND = { pay: 'Đề nghị thanh toán', buy: 'Duyệt chủ trương', sign: 'Trình ký' }
const RQ_HOLD = { 'Trưởng bộ phận mua': 'Lê Thu Hà', 'KT thanh toán': 'Lâm Ngọc Trâm', 'KT tổng hợp': 'Lâm Ngọc Trâm', 'Kế toán trưởng': 'Phạm Văn Hùng', 'Trợ lý': 'Nguyễn Minh Khôi', 'Thủ quỹ chi': 'Trần Thị Hoa', 'KT trưởng khoá': 'Phạm Văn Hùng', 'Nhân sự kiểm tra': 'Lê Thu Hà', 'Lưu trữ': 'Lê Thu Hà' }
const RQ = [
  { id: 'YC-0205', k: 'pay', t: 'Chi phí quảng cáo Facebook tuần 2', by: 'Nguyễn Đức Long', team: 'Team Việt Nam', amt: 185000000, due: 'Hạn ngày mai', hot: 1, at: 6, chk: 'khớp chủ trương YC-0198, đủ hoá đơn Meta, còn trong ngân sách tháng 12.' },
  { id: 'YC-0211', k: 'pay', t: 'Thuê KOC review sản phẩm', by: 'Phan Hải Yến', team: 'Team Malaysia', amt: 24000000, due: 'Còn 2 ngày', at: 6, chk: 'khớp hợp đồng KOC đã ký. Trợ lý đã xem ngày 10/12.' },
  { id: 'YC-0212', k: 'sign', t: 'Hợp đồng thuê văn phòng năm 2027', by: 'Lê Thu Hà', team: 'Team Việt Nam', amt: 0, due: 'Còn 3 ngày', at: 1, chk: 'giá thuê giữ như năm 2026. Nhân sự đã kiểm điều khoản.' },
  { id: 'YC-0202', k: 'buy', t: 'Mua 3 màn hình 27 inch', by: 'Lý Bảo Ngọc', team: 'Team Thái Lan', amt: 12600000, due: 'Còn 4 ngày', at: 2, chk: 'đủ 3 báo giá, giá thấp nhất là 4.200.000 đ một chiếc.' },
  { id: 'YC-0214', k: 'buy', t: 'Tổ chức Year End Party 27/12', by: 'Đỗ Khánh Vy', team: 'Team Việt Nam', amt: 42000000, at: 1, wait: 'chờ 3 ngày', slow: 1 },
  { id: 'YC-0209', k: 'pay', t: 'Phí vận chuyển tháng 11', by: 'Phan Hải Yến', team: 'Team Malaysia', amt: 46200000, at: 3, wait: 'chờ 1 ngày' },
  { id: 'YC-0207', k: 'pay', t: 'Thuê văn phòng tháng 12', by: 'Lê Thu Hà', team: 'Team Việt Nam', amt: 38000000, at: 7, wait: 'chờ 3 giờ' },
  { id: 'YC-0213', k: 'buy', t: 'Mua 5 ghế công thái học', by: 'Dương Mỹ Linh', team: 'Team Malaysia', amt: 9500000, at: 0, hold: 'Phan Hải Yến', wait: 'chờ 5 giờ' },
  { id: 'YC-0210', k: 'sign', t: 'Phụ lục hợp đồng KOC', by: 'Phan Hải Yến', team: 'Team Malaysia', amt: 0, at: 0, wait: 'chờ 1 ngày' },
]
let rqMore = false, rqNew = false, rqKind = 'buy', rqSeq = 215
const rqMine = r => !r.fin && !r.just && /^CEO/.test(RQ_PATH[r.k][r.at])
const rqHolder = r => r.hold ?? RQ_HOLD[RQ_PATH[r.k][r.at]] ?? r.by
function renderRequests() {
  const mine = RQ.filter(rqMine), rest = RQ.filter(r => !rqMine(r)).sort((a, b) => !!b.just - !!a.just), first = mine[0]
  const sum = RQ.filter(r => !r.fin).reduce((a, r) => a + r.amt, 0)
  const road = r => { const p = RQ_PATH[r.k]; return `<ol class="rq-road" style="max-width:${p.length * 150}px" aria-label="Đường duyệt">${p.map((s, i) => `<li class="${i < r.at ? 'done' : i === r.at ? 'now' : ''}"><i></i><span>${s}${i === r.at ? '<small>tới lượt anh</small>' : ''}</span></li>`).join('')}</ol>` }
  const item = r => `<article class="rq-item"><div class="rq-top"><div><h4>${r.t}</h4><p class="rq-meta"><span class="mono">${r.id}</span><span>${RQ_KIND[r.k]}</span><span>${r.by} · ${r.team}</span></p></div>
      <div class="rq-amt"><b class="num">${r.amt ? fmt(r.amt) + ' đ' : r.k === 'sign' ? 'Không kèm tiền' : 'Chưa có số tiền'}</b><small class="${r.hot ? 'hot' : ''}">${r.due}</small></div>
      <div class="rq-acts"><button class="btn" data-rq-back="${r.id}">Trả lại</button><button class="btn pri" data-rq-ok="${r.id}">${r.k === 'sign' ? 'Ký' : 'Duyệt'}</button></div></div>
    <p class="rq-chk">${icon('check', 'sm')}<span><b>Đã kiểm:</b> ${r.chk}</span></p>${road(r)}</article>`
  const state = r => r.fin ? `<span class="tag ok">${icon('check', 'xs')}Hoàn tất</span>` : r.just === 'ok' ? '<span class="tag ok">Anh vừa duyệt</span>' : r.just === 'back' ? '<span class="tag warn">Anh đã trả lại</span>' : r.just === 'new' ? '<span class="tag act">Anh vừa gửi</span>'
    : `<span class="${r.slow ? 'slow' : ''}">${r.wait}</span>${r.pinged ? `<span class="tag ok">${icon('check', 'xs')}Đã nhắc</span>` : `<button class="btn sm" data-rq-ping="${r.id}">Nhắc</button>`}`
  const row = r => { const p = RQ_PATH[r.k]; return `<li><span class="nm"><b>${r.t}</b><small><span class="mono">${r.id}</span> · ${RQ_KIND[r.k]} · ${r.by}</small></span>
      <span class="rq-mini" title="Bước ${Math.min(r.at + 1, p.length)}/${p.length}">${p.map((_, i) => `<i class="${r.fin || i < r.at ? 'done' : i === r.at ? 'now' : ''}"></i>`).join('')}</span>
      <span class="at"><b>${r.fin ? 'Đã xong' : p[r.at]}</b><small>${r.fin ? 'Đã lưu trữ' : rqHolder(r)}</small></span><span class="amt num">${r.amt ? fmt(r.amt) + ' đ' : r.k === 'sign' ? 'Không kèm tiền' : 'Chưa có số tiền'}</span><span class="st">${state(r)}</span></li>` }
  $('#p-requests').innerHTML = say([[mine.length, 'Chờ duyệt', mine.length ? 'warn' : ''], mine.length && first.hot ? ['Ngày mai', 'Hạn gần nhất'] : null],
      `${first ? `<button class="btn pri" data-rq-ok="${first.id}">${first.k === 'sign' ? 'Ký' : 'Duyệt'} ${first.id}</button>` : ''}<button class="btn" data-rq-new aria-expanded="${rqNew}">${icon('plus', 'sm')}Tạo yêu cầu</button><button class="more" data-rq-more aria-expanded="${rqMore}">${RQ.length} yêu cầu</button>`)
    + `<div class="extra" ${rqMore ? '' : 'hidden'}><span><b>${mine.length}</b> chờ anh</span><span><b>${rest.filter(r => !r.fin).length}</b> ở người khác</span><span><b>${RQ.filter(r => r.slow && !r.fin).length}</b> chờ quá 2 ngày</span><span><b>${(sum / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr</b> đang duyệt</span><span><b>38</b> đã lưu trữ trong tháng</span></div>`
    + (rqNew ? `<div class="rq-new"><div class="seg" role="group" aria-label="Loại yêu cầu">${Object.entries(RQ_KIND).map(([k, l]) => `<button aria-pressed="${rqKind === k}" data-rq-kind="${k}">${l}</button>`).join('')}</div><input id="rqTitle" placeholder="Anh cần gì? Ví dụ: mua 2 máy in cho kho" aria-label="Nội dung yêu cầu"><button class="btn pri" data-rq-send>Gửi đi</button><span>Em tự chuyển tới người duyệt đầu tiên.</span></div>` : '')
    + `<section class="rq-sec"><h3>Tới lượt anh</h3>${mine.map(item).join('') || '<p class="rq-none">Không còn yêu cầu nào.</p>'}</section>`
    + `<section class="rq-sec"><h3>Đang ở người khác</h3><ul class="rq-rest">${rest.map(row).join('')}</ul></section>`
}

/* ── Lịch ── */
const CAL_NOW = 605, CAL_TODAY = 4, CAL_FROM = 480, CAL_TO = 1080 // 10:05 on Friday; the day line runs 08:00 to 18:00
const CAL_DAYS = [['Thứ Hai', 'T2', '7/12'], ['Thứ Ba', 'T3', '8/12'], ['Thứ Tư', 'T4', '9/12'], ['Thứ Năm', 'T5', '10/12'], ['Thứ Sáu', 'T6', '11/12'], ['Thứ Bảy', 'T7', '12/12'], ['Chủ nhật', 'CN', '13/12']]
const CAL_LEADS = ['Nguyễn Đức Long', 'Lý Bảo Ngọc', 'Phan Hải Yến']
// d: day of the week (0 = Monday), s/e: minutes from midnight, ask: an invitation waiting for an answer
const CAL = [
  { id: 1, d: 0, s: 540, e: 600, t: 'Giao ban đầu tuần', at: 'Phòng họp lớn', who: CAL_LEADS, note: 'Đã chép biên bản và gửi 3 Leader.' },
  { id: 2, d: 0, s: 1110, e: 1170, t: 'Tập gym', at: 'Lịch cá nhân, chỉ anh thấy', who: [] },
  { id: 3, d: 1, s: 900, e: 1020, t: 'Đào tạo: tối ưu camp Facebook', at: 'Phòng đào tạo', who: ['Võ Thị Mai', 'Tạ Quỳnh Anh', 'Ngô Phương Linh'], note: 'Đã gửi tài liệu cho 9 người dự.' },
  { id: 4, d: 2, s: 600, e: 690, t: 'Gặp đối tác kho vận Malaysia', at: 'Họp online', online: 1, who: ['Phan Hải Yến'], note: 'Đã gửi biên bản cho Team Malaysia.' },
  { id: 5, d: 2, s: 1110, e: 1170, t: 'Tập gym', at: 'Lịch cá nhân, chỉ anh thấy', who: [] },
  { id: 6, d: 3, s: 570, e: 630, t: 'Phỏng vấn ứng viên Ads', at: 'Phòng họp nhỏ', who: ['Lê Thu Hà'], note: 'Đã đính CV và bài test vào lịch.' },
  { id: 7, d: 3, s: 840, e: 930, t: 'Review camp Team Việt Nam', at: 'Phòng họp lớn', who: ['Nguyễn Đức Long', 'Võ Thị Mai', 'Đặng Quốc Bảo', 'Hoàng Gia Huy'], note: 'Đã đính Báo cáo chi phí tính tới 10/12.' },
  { id: 8, d: 4, s: 540, e: 585, t: 'Giao ban sáng', at: 'Phòng họp lớn', who: CAL_LEADS, note: 'Đã chép biên bản vào Ghi chú và gửi 3 Leader.', goto: ['notes', 'Mở Ghi chú'] },
  { id: 9, d: 4, s: 630, e: 690, t: 'Gặp đối tác GiaoNhanh', at: 'Họp online', online: 1, who: ['Phan Hải Yến', 'Nguyễn Minh Khôi'], note: 'Đã gửi link họp và bảng phí vận chuyển tháng 11 cho 2 người dự.' },
  { id: 10, d: 4, s: 840, e: 900, t: 'Duyệt mẫu quảng cáo tháng 1', at: 'Phòng họp lớn', by: 'Lý Bảo Ngọc', ask: 1, who: ['Lý Bảo Ngọc', 'Ngô Phương Linh', 'Cao Minh Đức'], note: 'Đã đính 6 mẫu quảng cáo.' },
  { id: 11, d: 4, s: 990, e: 1020, t: 'Chốt bảng công tuần', at: 'Phòng Nhân sự', who: ['Lê Thu Hà'], note: 'Bảng công tuần 50 đã đủ dữ liệu chấm công.' },
  { id: 12, d: 5, s: 540, e: 660, t: 'Đào tạo người mới', at: 'Phòng đào tạo', who: ['Hoàng Gia Huy', 'Lê Thu Hà'], note: 'Nhắc Huy lúc 08:45.' },
]
let calPick = 9, calMore = false, calNew = false, calSlot = 930, calSeq = 13
const calT = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')
const calIn = m => m < 60 ? `${m} phút` : `${Math.floor(m / 60)} giờ${m % 60 ? ` ${m % 60} phút` : ''}`
function renderCalendar() {
  const today = CAL.filter(c => c.d === CAL_TODAY).sort((a, b) => a.s - b.s), live = today.filter(c => c.ans !== 'no')
  const next = live.find(c => c.s > CAL_NOW), ask = CAL.find(c => c.ask && !c.ans), ev = CAL.find(c => c.id === calPick) ?? next ?? today[0]
  const pos = m => (m - CAL_FROM) / (CAL_TO - CAL_FROM) * 100
  const kind = c => c.ans === 'no' ? 'no' : c.e <= CAL_NOW ? 'past' : c.ask && !c.ans ? 'ask' : c === next ? 'next' : ''
  const line = today.map((c, i) => { const gap = (today[i + 1]?.s ?? CAL_TO) - c.s
    return `<button class="cal-ev ${kind(c)}" style="left:${pos(c.s)}%;width:${gap / (CAL_TO - CAL_FROM) * 100}%" aria-pressed="${c.id === ev.id}" data-cal-pick="${c.id}" title="${c.t}"><i style="width:calc((100% + 12px) * ${Math.min(1, (c.e - c.s) / gap).toFixed(3)})"></i><b>${c.t}</b><small class="num">${calT(c.s)} tới ${calT(c.e)}${c.ask && !c.ans ? ' · chờ anh trả lời' : ''}</small></button>` }).join('')
  const hours = Array.from({ length: 11 }, (_, i) => `<span class="cal-h ${i === 10 ? 'end' : ''}" style="left:${i * 10}%"><span>${String(8 + i).padStart(2, '0')}:00</span></span>`).join('')
  const when = c => c.d < CAL_TODAY ? ['', `${CAL_DAYS[c.d][0]} ${CAL_DAYS[c.d][2]} · đã qua`] : c.d > CAL_TODAY ? ['', `${CAL_DAYS[c.d][0]} ${CAL_DAYS[c.d][2]}`] : c.e <= CAL_NOW ? ['', 'Hôm nay · đã xong'] : c.s <= CAL_NOW ? ['act', 'Đang diễn ra'] : ['act', `Còn ${calIn(c.s - CAL_NOW)}`]
  const [tone, rel] = when(ev), ahead = ev.d > CAL_TODAY || (ev.d === CAL_TODAY && ev.s > CAL_NOW)
  const acts = (ev.ask && !ev.ans ? `<button class="btn pri" data-cal-yes="${ev.id}">Nhận lời</button><button class="btn" data-cal-no="${ev.id}">Từ chối</button>` : '')
    + (ev.ans === 'yes' ? `<span class="tag ok">${icon('check', 'xs')}Đã nhận lời</span>` : ev.ans === 'no' ? `<span class="tag">Đã từ chối</span>` : '')
    + (ahead && ev.who.length && ev.ans !== 'no' && !(ev.ask && !ev.ans) ? (ev.pinged ? `<span class="tag ok">${icon('check', 'xs')}Đã nhắc ${ev.who.length} người</span>` : `<button class="btn" data-cal-ping="${ev.id}">${rqIco('bell', 'sm')}Nhắc người dự ngay</button>`) : '')
    + (ev.goto ? `<button class="btn" data-cal-goto="${ev.goto[0]}">${ev.goto[1]}</button>` : '')
  const col = (d, i) => { const list = CAL.filter(c => c.d === i).sort((a, b) => a.s - b.s)
    return `<div class="cal-col ${i === CAL_TODAY ? 'today' : i < CAL_TODAY ? 'gone' : ''}"><h4>${d[1]}<small class="num">${d[2]}</small></h4>${i === CAL_TODAY ? '<span class="cal-allday">Sinh nhật Võ Thị Mai</span>' : ''}${list.map(c => `<button class="cal-it ${c.ans === 'no' ? 'no' : ''}" aria-pressed="${c.id === ev.id}" data-cal-pick="${c.id}"><time>${calT(c.s)}</time><b>${c.t}</b></button>`).join('') || '<p class="cal-free">Trống</p>'}</div>` }
  $('#p-calendar').innerHTML = say([[live.length, 'Lịch hôm nay'], [ask ? 1 : 0, 'Lời mời chờ trả lời', ask ? 'warn' : ''], next ? [calT(next.s), next.t] : null],
      `${ask ? `<button class="btn pri" data-cal-yes="${ask.id}">Nhận lời lúc ${calT(ask.s)}</button>` : ''}<button class="btn" data-cal-new aria-expanded="${calNew}">${icon('plus', 'sm')}Tạo lịch</button><button class="more" data-cal-more aria-expanded="${calMore}">${CAL.length + 1} lịch tuần này</button>`)
    + `<div class="extra" ${calMore ? '' : 'hidden'}><span><b>${live.length}</b> hôm nay</span><span><b>${ask ? 1 : 0}</b> lời mời chờ anh</span><span><b>2</b> buổi gặp đối tác</span><span><b>2</b> buổi đào tạo</span><span><b>1</b> sinh nhật</span><span><b>2</b> lịch cá nhân chỉ anh thấy</span></div>`
    + (calNew ? `<div class="cal-new"><input id="calTitle" placeholder="Lịch gì? Ví dụ: gọi nhà cung cấp hộp quà" aria-label="Tên lịch"><div class="seg" role="group" aria-label="Giờ còn trống hôm nay">${[930, 1035].map(m => `<button aria-pressed="${calSlot === m}" data-cal-slot="${m}">${calT(m)}</button>`).join('')}</div><button class="btn pri" data-cal-add>Thêm vào hôm nay</button><span>Em chỉ gợi ý giờ anh đang trống.</span></div>` : '')
    + `<section class="cal-day"><div class="cal-dayh"><h3>Hôm nay</h3><small>Thứ Sáu 11/12</small><span class="tag act">Cả ngày: sinh nhật Võ Thị Mai</span></div>
        <div class="cal-line">${hours}${line}<span class="cal-now" style="left:${pos(CAL_NOW)}%"><span>Bây giờ ${calT(CAL_NOW)}</span></span></div></section>`
    + `<div class="cal-below"><div class="cal-view"><p class="cal-when"><span class="num">${calT(ev.s)} tới ${calT(ev.e)}</span><span class="tag ${tone}" ${tone ? '' : 'style="background:var(--t-sunk);color:var(--t-ink-2)"'}>${rel}</span></p><h3>${ev.t}</h3>
        <p class="cal-where">${rqIco(ev.online ? 'video' : 'place', 'sm')}${ev.at}${ev.by ? ` · ${ev.by} mời anh` : ''}</p>
        ${ev.who.length ? `<ul class="cal-who">${ev.who.map(n => `<li><span class="face">${ini(n)}</span>${n}</li>`).join('')}</ul>` : ''}
        ${ev.note ? `<p class="cal-auto"><span class="mark">${cubeSvg(20)}</span><span>${ev.note}</span></p>` : ''}<div class="cal-acts">${acts}</div></div>
      <div class="cal-wk"><h3>Tuần này, 7/12 tới 13/12</h3><div class="cal-week">${CAL_DAYS.map(col).join('')}</div></div></div>`
}

/* ── Ghi chú ── */
// from: someone shared it with the CEO [who, right]; to: the CEO shares it [with whom, right]; todo: open jobs Copilot found in it
const NT = [
  { id: 'n1', t: 'Giao ban sáng 11/12', f: 'Họp & giao ban', w: 'hôm nay 09:50', pin: 1, auto: 1, to: ['3 Leader', 'Xem'], todo: 2,
    body: '<p><b>Việt Nam:</b> mã M2 tăng tốt, xin nhân ngân sách thêm 30%. Video UGC đạt CTR 3,8%.</p><p><b>Thái Lan:</b> landing có bảng so sánh giá chốt đơn tốt hơn bản cũ.</p><p><b>Malaysia:</b> cán mốc 1.000 đơn trong tháng.</p><h5>Việc chưa ai nhận</h5><ul><li>Chốt ngân sách quảng cáo tháng 1/2027</li><li>Gửi kế hoạch test sản phẩm mùa Tết</li></ul>' },
  { id: 'n2', t: 'Mục tiêu Q1/2027', f: 'Kế hoạch kinh doanh', w: '20 giờ trước', pin: 1,
    body: '<p>Ba việc phải xong trước Tết:</p><ul><li>Doanh số quý tăng 20% so với Q4</li><li>Mở thêm một Team ở thị trường Philippines</li><li>%CPQC toàn công ty dưới 27%</li></ul><p>Hỏi Kế toán trưởng về dòng tiền tháng 2 trước khi chốt.</p>' },
  { id: 'n3', t: 'Checklist Year End Party', f: 'Họp & giao ban', w: '12 giờ trước', to: ['Đỗ Khánh Vy', 'Sửa'],
    body: '<ul><li>Chốt địa điểm trước 15/12</li><li>Quà cho 22 người, ngân sách đang chờ duyệt ở YC-0214</li><li>Tiết mục của từng Team</li><li>Xe đưa đón cho Team ở xa</li></ul>' },
  { id: 'n4', t: 'Ngân sách quảng cáo tháng 1', f: 'Kế hoạch kinh doanh', w: '1 ngày trước', from: ['Phạm Văn Hùng', 'Xem'],
    body: '<p>Kế toán tổng hợp đề xuất của 3 Team:</p><ul><li>Việt Nam: 1.160 triệu</li><li>Thái Lan: 710 triệu</li><li>Malaysia: 480 triệu</li></ul><p>Tổng 2,35 tỷ, tăng 12% so với tháng 12.</p>' },
  { id: 'n5', t: 'Danh sách sản phẩm test Tết', f: 'Ý tưởng sản phẩm', w: '2 ngày trước', from: ['Lý Bảo Ngọc', 'Sửa'],
    body: '<ul><li>Hộp quà trà thảo mộc T7</li><li>Combo serum A1 và kem chống nắng S50</li><li>Máy massage cổ vai gáy bản mini</li></ul><p>Mỗi mã test 5 ngày, ngân sách 3 triệu một ngày.</p>' },
  { id: 'n6', t: 'Sách nên đọc', f: 'Cá nhân', w: '2 ngày trước', body: '<ul><li>Quản trị dòng tiền cho công ty bán hàng online</li><li>Viết quảng cáo ngắn</li></ul>' },
  { id: 'n7', t: 'Câu hỏi phỏng vấn Ads', f: 'Họp & giao ban', w: '3 ngày trước', body: '<ul><li>Camp gần nhất em tự dựng, vì sao tắt?</li><li>Đọc %CPQC theo ngày hay theo tuần?</li></ul>' },
  { id: 'n8', t: 'Ý tưởng combo quà Tết', f: 'Ý tưởng sản phẩm', w: '4 ngày trước', body: '<p>Gộp 3 mã bán chạy thành một hộp, giá tròn 990.000 đ.</p>' },
  { id: 'n9', t: 'Chuẩn bị gặp GiaoNhanh', f: 'Họp & giao ban', w: '4 ngày trước', body: '<ul><li>Xin giảm phí vùng xa</li><li>Hỏi thời gian đối soát COD</li></ul>' },
  { id: 'n10', t: 'Quy tắc đặt tên campaign', f: 'Kế hoạch kinh doanh', w: '1 tuần trước', body: '<p>Mã Ads đứng đầu tên campaign, sau đó là mã sản phẩm và ngày chạy.</p>' },
  { id: 'n11', t: 'Bài học tháng 11', f: 'Kế hoạch kinh doanh', w: '1 tuần trước', body: '<p>Tăng ngân sách quá 30% một lần làm %CPQC vọt lên trong 3 ngày.</p>' },
  { id: 'n12', t: 'Việc muốn hỏi Kế toán', f: 'Cá nhân', w: '2 tuần trước', body: '<ul><li>Lịch chi lương tháng 13</li><li>Hạn mức thẻ chạy quảng cáo</li></ul>' },
]
let ntPick = 'n1', ntF = 'all', ntAll = false, ntMore = false, ntTasks = false, ntSeq = 13
function renderNotes() {
  const list = NT.filter(n => ntF === 'all' || (ntF === 'pin' ? n.pin : n.from)), shown = ntAll ? list : list.slice(0, 5), n = NT.find(x => x.id === ntPick) ?? NT[0]
  const ro = n.from?.[1] === 'Xem', pins = NT.filter(x => x.pin).length, got = NT.filter(x => x.from).length
  const cell = x => `<button class="nt-cell" aria-pressed="${x.id === n.id}" data-nt-open="${x.id}"><b>${rqEsc(x.t) || 'Chưa đặt tên'}</b><small>${x.pin ? icon('pin', 'xs') : ''}${x.from || x.to ? rqIco('share', 'xs') : ''}${x.w}</small></button>`
  const cop = n.todo ? (ntTasks ? `<p><b>${n.todo} task</b> đã tạo</p><div class="row"><button class="btn sm" data-nt-goto="task">Mở Quản lý Task</button></div>` : `<p><b>${n.todo} việc</b> chưa ai nhận</p><div class="row"><button class="btn pri sm" data-nt-task>Tạo ${n.todo} task</button></div>`)
    : ro ? '<p>Chỉ xem</p>' : '<p>Tự lưu</p>'
  const sharing = n.from ? `<p><b>${n.from[0]}</b> chia cho anh, quyền ${n.from[1].toLowerCase()}.</p>`
    : n.to ? `<p>Anh đang chia cho <b>${n.to[0]}</b>.</p><div class="row"><div class="seg" role="group" aria-label="Quyền">${['Xem', 'Sửa'].map(m => `<button aria-pressed="${n.to[1] === m}" data-nt-mode="${m}">${m}</button>`).join('')}</div><button class="btn sm" data-nt-unshare>Thôi chia sẻ</button></div>`
    : `<p>Chỉ mình anh thấy.</p><div class="row"><button class="btn sm" data-nt-share>${rqIco('share', 'xs')}Chia cho 3 Leader</button></div>`
  $('#p-notes').innerHTML = say([[1, 'Biên bản hôm nay'], [ntTasks ? 0 : 2, 'Việc chưa ai nhận', ntTasks ? '' : 'warn']],
      `<button class="btn pri" data-nt-new>${icon('plus', 'sm')}Ghi chú mới</button><button class="more" data-nt-more aria-expanded="${ntMore}">${NT.length} ghi chú</button>`)
    + `<div class="extra" ${ntMore ? '' : 'hidden'}><span><b>${pins}</b> đã ghim</span><span><b>${got}</b> được chia sẻ cho anh</span><span><b>${NT.filter(x => x.to).length}</b> anh chia cho người khác</span><span><b>${new Set(NT.map(x => x.f)).size}</b> nhóm</span><span><b>1</b> Copilot chép</span></div>`
    + `<div class="nt-bar"><div class="seg" role="group" aria-label="Lọc ghi chú">${[['all', 'Tất cả', NT.length], ['pin', 'Đã ghim', pins], ['got', 'Được chia sẻ', got]].map(([k, l, c]) => `<button aria-pressed="${ntF === k}" data-nt-f="${k}">${l}<span class="n num">${c}</span></button>`).join('')}</div>${list.length > 5 ? `<button class="more" data-nt-all aria-expanded="${ntAll}">${ntAll ? 'Thu gọn' : `Xem cả ${list.length}`}</button>` : ''}</div>`
    + `<div class="nt-desk"><div><div class="nt-strip">${shown.map(cell).join('')}${'<span class="nt-cell nt-fill" aria-hidden="true"></span>'.repeat((5 - shown.length % 5) % 5)}</div>
        <article class="nt-paper"><h2 class="nt-title" contenteditable="${ro ? 'false' : 'plaintext-only'}" spellcheck="false" data-nt-title aria-label="Tiêu đề ghi chú">${rqEsc(n.t)}</h2>
          <p class="nt-meta"><span>${n.f}</span><span data-nt-saved>Sửa lần cuối ${n.w}</span>${n.auto ? '<span class="tag act">Copilot chép</span>' : ''}${ro ? `<span class="tag" style="background:var(--t-sunk);color:var(--t-ink-2)">${rqIco('eye', 'xs')}Chỉ xem</span>` : ''}</p>
          <div class="nt-body" contenteditable="${!ro}" spellcheck="false" data-nt-body aria-label="Nội dung ghi chú">${n.body}</div></article></div>
      <aside class="nt-side"><section><h4>Copilot cạnh ghi chú</h4><div class="nt-cop"><span class="mark">${cubeSvg(22)}</span><div>${cop}</div></div></section>
        <section><h4>Chia sẻ</h4>${sharing}</section>
        <section><h4>Ghi chú này</h4><div class="row" style="margin-top:0"><button class="btn sm" data-nt-pin>${icon('pin', 'xs')}${n.pin ? 'Bỏ ghim' : 'Ghim'}</button>${n.from ? '' : '<button class="btn sm" data-nt-del>Xoá</button>'}</div></section></aside></div>`
}

R.addEventListener('click', e => {
  const t = e.target.closest('[data-rq-ok],[data-rq-back],[data-rq-ping],[data-rq-more],[data-rq-new],[data-rq-kind],[data-rq-send],[data-cal-pick],[data-cal-yes],[data-cal-no],[data-cal-ping],[data-cal-goto],[data-cal-more],[data-cal-new],[data-cal-slot],[data-cal-add],[data-nt-open],[data-nt-f],[data-nt-all],[data-nt-more],[data-nt-new],[data-nt-task],[data-nt-goto],[data-nt-mode],[data-nt-unshare],[data-nt-share],[data-nt-pin],[data-nt-del]')
  if (!t) return
  const d = t.dataset, rq = id => RQ.find(r => r.id === id), cal = id => CAL.find(c => c.id === +id), nt = () => NT.find(n => n.id === ntPick)
  // Yêu cầu
  if ('rqOk' in d) { const r = rq(d.rqOk); r.at++; r.just = 'ok'; r.hold = undefined; if (r.at >= RQ_PATH[r.k].length || RQ_PATH[r.k][r.at] === 'Lưu trữ') r.fin = 1; return renderRequests() }
  if ('rqBack' in d) { const r = rq(d.rqBack); r.at = 0; r.just = 'back'; r.hold = r.by; return renderRequests() }
  if ('rqPing' in d) { rq(d.rqPing).pinged = 1; return renderRequests() }
  if ('rqMore' in d) { rqMore = !rqMore; return renderRequests() }
  if ('rqNew' in d) { rqNew = !rqNew; renderRequests(); if (rqNew) $('#rqTitle').focus(); return }
  if ('rqKind' in d) { const v = $('#rqTitle').value; rqKind = d.rqKind; renderRequests(); $('#rqTitle').value = v; return $('#rqTitle').focus() }
  if ('rqSend' in d) { const v = $('#rqTitle').value.trim(); if (!v) return $('#rqTitle').focus()
    RQ.push({ id: 'YC-0' + rqSeq++, k: rqKind, t: rqEsc(v.charAt(0).toUpperCase() + v.slice(1)), by: 'Trần Hoàng Nam', team: 'CEO', amt: 0, at: rqKind === 'sign' ? 0 : 1, just: 'new' }); rqNew = false; return renderRequests() }
  // Lịch
  if ('calPick' in d) { calPick = +d.calPick; return renderCalendar() }
  if ('calYes' in d) { cal(d.calYes).ans = 'yes'; calPick = +d.calYes; return renderCalendar() }
  if ('calNo' in d) { cal(d.calNo).ans = 'no'; return renderCalendar() }
  if ('calPing' in d) { cal(d.calPing).pinged = 1; return renderCalendar() }
  if ('calGoto' in d) return show(d.calGoto)
  if ('calMore' in d) { calMore = !calMore; return renderCalendar() }
  if ('calNew' in d) { calNew = !calNew; renderCalendar(); if (calNew) $('#calTitle').focus(); return }
  if ('calSlot' in d) { const v = $('#calTitle').value; calSlot = +d.calSlot; renderCalendar(); $('#calTitle').value = v; return $('#calTitle').focus() }
  if ('calAdd' in d) { const v = $('#calTitle').value.trim(); if (!v) return $('#calTitle').focus()
    CAL.push({ id: calSeq, d: CAL_TODAY, s: calSlot, e: calSlot + 30, t: rqEsc(v.charAt(0).toUpperCase() + v.slice(1)), at: 'Lịch cá nhân, chỉ anh thấy', who: [], note: 'Nhắc trước 15 phút.' }); calPick = calSeq++; calNew = false; return renderCalendar() }
  // Ghi chú
  if ('ntOpen' in d) { ntPick = d.ntOpen; return renderNotes() }
  if ('ntF' in d) { ntF = d.ntF; ntAll = false; return renderNotes() }
  if ('ntAll' in d) { ntAll = !ntAll; return renderNotes() }
  if ('ntMore' in d) { ntMore = !ntMore; return renderNotes() }
  if ('ntNew' in d) { NT.unshift({ id: 'n' + ntSeq, t: '', f: 'Cá nhân', w: 'vừa xong', body: '' }); ntPick = 'n' + ntSeq++; ntF = 'all'; renderNotes(); return $('#p-notes [data-nt-title]').focus() }
  if ('ntTask' in d) { ntTasks = true; return renderNotes() }
  if ('ntGoto' in d) return show(d.ntGoto)
  if ('ntMode' in d) { nt().to[1] = d.ntMode; return renderNotes() }
  if ('ntUnshare' in d) { nt().to = undefined; return renderNotes() }
  if ('ntShare' in d) { nt().to = ['3 Leader', 'Xem']; return renderNotes() }
  if ('ntPin' in d) { const n = nt(); n.pin = n.pin ? 0 : 1; return renderNotes() }
  if ('ntDel' in d) { NT.splice(NT.findIndex(n => n.id === ntPick), 1); ntPick = NT[0].id; return renderNotes() }
})
// Typing in the open note is kept as you type; only the strip cell and the "saved" line are touched, so the caret stays put.
R.addEventListener('input', e => {
  const n = NT.find(x => x.id === ntPick); if (!n || !e.target.closest) return
  if (e.target.closest('[data-nt-title]')) { n.t = e.target.textContent.trim(); const b = $(`#p-notes [data-nt-open="${n.id}"] b`); if (b) b.textContent = n.t || 'Chưa đặt tên' }
  else if (e.target.closest('[data-nt-body]')) n.body = e.target.closest('[data-nt-body]').innerHTML
  else return
  n.w = 'vừa xong'; const s = $('#p-notes [data-nt-saved]'); if (s) s.textContent = 'Đã lưu, vừa xong'
})
R.addEventListener('keydown', e => {
  if (e.key !== 'Enter') return
  if (e.target.matches?.('[data-nt-title]')) { e.preventDefault(); $('#p-notes [data-nt-body]').focus() }
  if (e.target.id === 'rqTitle') $('#p-requests [data-rq-send]').click()
  if (e.target.id === 'calTitle') $('#p-calendar [data-cal-add]').click()
})
renderRequests(); renderCalendar(); renderNotes()
/* END:A js */
/* ADD:B js */
const rwIc = (d, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`
const RW_STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.7l5.9-.8z'
const RW_CHEV = 'M6 9l6 6 6-6'
const adTr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' triệu'

/* ── Đổi thưởng ── */
// [name, team, stars earned in December]
const RW_PEOPLE = [['Ngô Phương Linh', 'Thái Lan', 86], ['Đỗ Khánh Vy', 'Việt Nam', 74], ['Đặng Quốc Bảo', 'Việt Nam', 68], ['Võ Thị Mai', 'Việt Nam', 61], ['Cao Minh Đức', 'Thái Lan', 52],
  ['Mai Thanh Tùng', 'Malaysia', 47], ['Hoàng Gia Huy', 'Việt Nam', 40], ['Tạ Quỳnh Anh', 'Việt Nam', 33], ['Đinh Quang Huy', 'Malaysia', 28], ['Trịnh Hải Nam', 'Thái Lan', 21]]
// [team, leader, stars the Leader has given, the Leader's monthly allowance]
const RW_TEAMS = [['Việt Nam', 'Nguyễn Đức Long', 36, 60], ['Thái Lan', 'Lý Bảo Ngọc', 42, 60], ['Malaysia', 'Phan Hải Yến', 18, 60]]
// [gift, stars, left in stock, icon]
const RW_GIFTS = [
  ['Đồ uống tự chọn', 10, 50, 'M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5V8zM16 9h2a2 2 0 0 1 0 5h-2M6 21h9'],
  ['Vé xem phim', 25, 30, 'M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8zM14 6v12'],
  ['Voucher đồ ăn', 40, 20, 'M4 11h16a8 8 0 0 1-16 0zM9 21h6M8 4v3M12 3v4M16 4v3'],
  ['Nghỉ nửa ngày', 80, 12, 'M12 4v2M12 18v2M4 12h2M18 12h2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z'],
  ['Tai nghe không dây', 150, 5, 'M4 14v-2a8 8 0 0 1 16 0v2M4 14h3v6H5a1 1 0 0 1-1-1v-5zM20 14h-3v6h2a1 1 0 0 0 1-1v-5z'],
  ['Thẻ quà 500.000', 200, 8, 'M3 8h18v11H3zM3 12h18M12 8v11M12 8c-1.5-4-6-3-4 0M12 8c1.5-4 6-3 4 0'],
]
const RW_WAIT = [['Võ Thị Mai', 'Vé xem phim', 25], ['Đỗ Khánh Vy', 'Voucher đồ ăn', 40]]
let rwView = 'people', rwOpen = '', rwMine = 170, rwMore = false
const rwSent = new Set(), rwDone = new Map()
function renderRewards() {
  const total = RW_PEOPLE.reduce((a, p) => a + p[2], 0), left = RW_WAIT.map((w, i) => i).filter(i => !rwDone.has(i)), held = left.reduce((a, i) => a + RW_WAIT[i][2], 0)
  const list = rwView === 'people' ? RW_PEOPLE : RW_TEAMS.map(([t, lead, used, cap]) => { const m = RW_PEOPLE.filter(p => p[1] === t); return [t, `${m.length} người · Leader ${lead.split(' ').pop()}`, m.reduce((a, p) => a + p[2], 0), used, cap] }).sort((a, b) => b[2] - a[2])
  const max = list[0][2], top = list.slice(0, 3), rest = list.slice(3)
  const why = p => { if (rwView === 'team') return `Team <b>${p[0]}</b> · <b>${p[2]} sao</b> · Leader tặng <b>${p[3]}/${p[4]}</b>`
    const a = Math.round(p[2] * .55), b = Math.round(p[2] * .27); return `<b>${p[0]}</b> · <b>${p[2]} sao</b>: ${a} doanh số tuần · ${p[2] - a - b} task đúng hạn · ${b} Leader ghi nhận` }
  const first = left[0]
  $('#p-rewards').innerHTML = say([[total, 'Sao tháng 12'], [left.length, 'Lượt đổi chờ duyệt', left.length ? 'warn' : '']],
      `${left.length ? `<button class="btn pri" data-rw-ok="${first}">Duyệt lượt của ${RW_WAIT[first][0].split(' ').pop()}</button>` : ''}<button class="more" data-rw-more aria-expanded="${rwMore}">${rwMine} sao của anh</button>`)
    + `<div class="extra" ${rwMore ? '' : 'hidden'}><span><b>${rwMine}</b> sao anh dùng được</span><span><b>${held}</b> sao đang giữ cho lượt chờ duyệt</span><span><b>${RW_GIFTS.length}</b> quà đang mở đổi</span><span><b>${RW_PEOPLE.length}</b> người có sao tháng này</span></div>`
    + `<div class="rep-bar"><div class="seg" role="group" aria-label="Xếp theo">${[['people', 'Từng người'], ['team', 'Từng Team']].map(([k, l]) => `<button aria-pressed="${rwView === k}" data-rw-view="${k}">${l}</button>`).join('')}</div><span class="when">Tháng 12/2026 · tính tới 11/12</span></div>`
    + `<div class="rw"><div>
        <div class="rw-stair">${top.map((p, i) => `<button class="rw-step s${i + 1}" data-rw-who="${p[0]}" aria-expanded="${rwOpen === p[0]}"><span class="rw-rank num">${i + 1}</span><span class="rw-pts num">${rwIc(RW_STAR, 'sm')}${p[2]}</span><span class="rw-nm"><b>${p[0]}</b><small>${p[1]}</small></span></button>`).join('')}</div>
        ${top.some(p => p[0] === rwOpen) ? `<p class="rw-why">${why(top.find(p => p[0] === rwOpen))}</p>` : ''}
        <div class="rw-rest">${rest.map((p, i) => `<button class="rw-line" data-rw-who="${p[0]}" aria-expanded="${rwOpen === p[0]}"><span class="rw-n num">${i + 4}</span><span class="face">${rwView === 'team' ? p[0].replace(/[^A-ZĐ0-9]/g, '').slice(0, 2) : ini(p[0])}</span><span class="rw-nm"><b>${p[0]}</b><small>${p[1]}</small></span><span class="rw-track"><i style="width:${p[2] / max * 100}%"></i></span><span class="rw-pts num">${p[2]} sao</span></button>${rwOpen === p[0] ? `<p class="rw-why">${why(p)}</p>` : ''}`).join('')}</div>
      </div>
      <aside class="rw-side"><h3>Chờ anh duyệt</h3><ul class="rw-wait">${RW_WAIT.map(([who, gift, cost], i) => `<li><span class="face">${ini(who)}</span><span><b>${who}</b><small>${gift} · <span class="num">${cost}</span> sao</small></span><span class="rw-do">${rwDone.has(i) ? (rwDone.get(i) === 'ok' ? '<span class="tag ok">Đã duyệt</span>' : `<span class="tag bad">Đã từ chối</span><small>Em đã hoàn ${cost} sao.</small>`) : `<button class="btn sm pri" data-rw-ok="${i}">Duyệt</button><button class="btn sm" data-rw-no="${i}">Từ chối</button>`}</span></li>`).join('')}</ul></aside></div>`
    + `<section class="rw-shelf"><h3>Quà đang mở đổi<span>Anh có <b class="num">${rwMine}</b> sao</span></h3><div class="rw-gifts">${RW_GIFTS.map(([name, cost, stock, path], i) => `<div class="rw-gift"><span class="rw-ic">${rwIc(path)}</span><b>${name}</b><small><span class="num">${cost}</span> sao · còn <span class="num">${stock - (rwSent.has(i) ? 1 : 0)}</span></small>${rwSent.has(i) ? '<span class="tag act">Đã gửi, chờ duyệt</span>' : `<button class="btn sm" data-rw-get="${i}" ${cost > rwMine ? 'disabled title="Anh chưa đủ sao"' : ''}>${cost > rwMine ? 'Chưa đủ sao' : 'Đổi quà này'}</button>`}</div>`).join('')}</div></section>`
}

/* ── Quảng cáo ── */
const adR = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
// team → [account prefix, [[person, Ads code]], Facebook accounts, Google accounts]: 42 Facebook + 6 Google = 48
const AD_TEAMS = {
  'Việt Nam': ['VN', [['Nguyễn Đức Long', 'LONG'], ['Võ Thị Mai', 'MAI01'], ['Đặng Quốc Bảo', 'BAO02'], ['Hoàng Gia Huy', 'HUY03'], ['Bùi Thanh Tâm', 'TAM'], ['Đỗ Khánh Vy', 'VY05'], ['Tạ Quỳnh Anh', 'ANH06']], 19, 3],
  'Thái Lan': ['TH', [['Lý Bảo Ngọc', 'NGOC'], ['Ngô Phương Linh', 'LINH07'], ['Cao Minh Đức', 'DUC08'], ['Trịnh Hải Nam', 'NAM09']], 12, 2],
  'Malaysia': ['MY', [['Phan Hải Yến', 'YEN'], ['Đinh Quang Huy', 'QHUY11'], ['Mai Thanh Tùng', 'TUNG12']], 11, 1],
}
const AD_ACC = {}, AD_MAN = { 'Việt Nam': [['KOC review Serum Sáng Da A1', 'Võ Thị Mai', 1200000]], 'Thái Lan': [['Phí dịch 12 mẫu quảng cáo', 'Ngô Phương Linh', 850000]], 'Malaysia': [] }
{ let seed = 1
  for (const [team, [pre, people, nFb, nGg]] of Object.entries(AD_TEAMS)) {
    AD_ACC[team] = Array.from({ length: nFb + nGg }, (_, i) => {
      const gg = i >= nFb, k = gg ? i - nFb : i, [who, code] = people[(gg ? k + 2 : k) % people.length], s = seed++, size = .45 + adR(s) * 1.25
      const hours = Array.from({ length: 11 }, (_, h) => Math.round((18 + adR(s * 13 + h) * 86) * (h < 6 ? .3 : 1) * size) * 1000), today = hours.reduce((a, b) => a + b, 0)
      const dig = (n, salt) => String(Math.floor(adR(s + salt) * 10 ** n)).padStart(n, '0')
      return { id: gg ? `1${dig(2, .2)}-${dig(3, .4)}-${dig(4, .6)}` : `act_10200${dig(8, .8)}`, pf: gg ? 'GG' : 'FB', name: `${pre}-${code}-${gg ? 'GG' : 'FB'}${Math.floor(k / people.length) + 1}`, who, hours, month: Math.round(today * (8.4 + adR(s + .5) * 2.6) / 1000) * 1000, st: 'ok' }
    })
  }
  Object.assign(AD_ACC['Việt Nam'][9], { name: 'VN-NEW-FB3', who: '', st: 'nobody', why: 'Campaign không mang mã Ads' })
  const blind = AD_ACC['Việt Nam'][5]; blind.lost = blind.hours.slice(9); blind.hours = blind.hours.map((v, h) => h < 9 ? v : 0); blind.st = 'blind'; blind.why = 'Không token nào thấy từ 09:00 · thiếu 2 giờ' }
const adToday = a => a.hours.reduce((x, y) => x + y, 0)
let adTeam = 'Việt Nam', adPick = '', adBusy = '', adMore = false, adIdErr = '', adManErr = ''
const adDraft = { id: '', note: '', amt: '', who: '' }
function renderAds() {
  const acc = AD_ACC[adTeam], man = AD_MAN[adTeam], people = AD_TEAMS[adTeam][1], need = acc.filter(a => a.st !== 'ok'), run = acc.filter(a => a.st === 'ok').sort((a, b) => adToday(b) - adToday(a))
  const manSum = man.reduce((a, m) => a + m[2], 0), today = acc.reduce((a, x) => a + adToday(x), 0) + manSum, month = acc.reduce((a, x) => a + x.month, 0) + manSum
  const row = a => { const top = Math.max(...a.hours, 1), act = a.st === 'nobody' ? `<button class="btn sm ${adPick === a.id ? '' : 'pri'}" data-ad-pick="${a.id}" aria-expanded="${adPick === a.id}">Gán người</button>` : a.st === 'blind' ? `<button class="btn sm pri" data-ad-read="${a.id}" ${adBusy === a.id ? 'disabled' : ''}>${adBusy === a.id ? 'Đang đọc…' : 'Đọc lại'}</button>` : ''
    return `<div class="ad-row ad-line"><span class="ad-acc"><span class="ad-pf mono">${a.pf}</span><span><b>${a.name}</b><small class="mono">${a.id}</small></span></span>
      <span class="ad-who">${a.who ? `<span class="face">${ini(a.who)}</span>${a.who}` : '<span class="tag warn">Chưa có người giữ</span>'}</span>
      <span class="ad-hours" role="img" aria-label="Chi phí theo giờ từ 0 giờ tới 10 giờ">${a.hours.map((v, h) => a.st === 'blind' && h >= 9 ? '<i class="gap"></i>' : `<i class="${h === 10 ? 'now' : ''}" style="height:${Math.max(6, v / top * 100)}%" title="${h} giờ: ${fmt(v)} đ"></i>`).join('')}</span>
      <span class="v num">${fmt(adToday(a))}</span><span class="v m num">${fmt(a.month)}</span><span class="ad-act">${act}</span></div>`
      + (a.why ? `<div class="ad-note"><span>${a.why}</span>${a.st === 'nobody' && adPick === a.id ? people.map(([p]) => `<button class="btn sm" data-ad-give="${p}">${p}</button>`).join('') : ''}</div>` : '') }
  const first = need[0]
  $('#p-ads').innerHTML = say([[acc.length, 'Tài khoản'], [adTr(today), 'Hôm nay'], [need.length, 'Cần xem', need.length ? 'warn' : '']],
      `${first ? (first.st === 'nobody' ? `<button class="btn pri" data-ad-pick="${first.id}">Gán người cho ${first.name}</button>` : `<button class="btn pri" data-ad-read="${first.id}" ${adBusy ? 'disabled' : ''}>Đọc lại ${first.name}</button>`) : ''}<button class="more" data-ad-more aria-expanded="${adMore}">${adTr(month)} tháng này</button>`)
    + `<div class="extra" ${adMore ? '' : 'hidden'}><span><b>${acc.filter(a => a.pf === 'FB').length}</b> tài khoản Facebook</span><span><b>${acc.filter(a => a.pf === 'GG').length}</b> tài khoản Google</span><span><b>${man.length}</b> dòng nhập tay, <b class="num">${fmt(manSum)}</b> đ</span><span>Đọc <b>30 phút</b> một lần · gần nhất <b>10:30</b></span></div>`
    + `<div class="rep-bar"><div class="seg" role="group" aria-label="Team">${Object.keys(AD_TEAMS).map(t => `<button aria-pressed="${t === adTeam}" data-ad-team="${t}">${t}</button>`).join('')}</div>
        <input class="ad-in mono" id="adId" data-ad-in="id" value="${adDraft.id}" placeholder="ID tài khoản, ví dụ act_102004…" aria-label="ID tài khoản quảng cáo" style="width:250px;margin-left:auto"><button class="btn" data-ad-new>${icon('plus', 'sm')}Thêm tài khoản</button></div>`
    + (adIdErr ? `<p class="ad-err" role="alert">${adIdErr}</p>` : '')
    + `<div class="ruler"><div class="ad-row r-head"><span>Tài khoản</span><span>Người giữ</span><span>Theo giờ, 0 giờ tới 10 giờ</span><span class="r">Hôm nay</span><span class="r">Tháng 12</span><span></span></div>
      ${need.length ? `<h3 class="ad-sec need">Cần anh xem<small>${need.length} tài khoản</small></h3>${need.map(row).join('')}` : ''}
      <h3 class="ad-sec">Đang chạy<small>${run.length} tài khoản, xếp theo chi phí hôm nay</small></h3>${run.map(row).join('')}
      <h3 class="ad-sec">Nhập tay<small>cộng vào chi phí của người được ghi</small></h3>
      ${man.map(([note, who, amt], i) => `<div class="ad-row ad-line ad-manual"><span class="ad-acc"><span class="ad-pf mono">TAY</span><span><b>${note}</b><small>Trần Hoàng Nam nhập</small></span></span><span class="ad-who"><span class="face">${ini(who)}</span>${who}</span><span class="ad-hours">Ngày 11/12</span><span class="v num">${fmt(amt)}</span><span class="v m num">${fmt(amt)}</span><span class="ad-act"><button class="btn sm" data-ad-del="${i}">Xóa</button></span></div>`).join('')}
      <div class="ad-row ad-add"><input class="ad-in" data-ad-in="note" value="${adDraft.note}" placeholder="Ghi chú, ví dụ: thuê KOC" aria-label="Ghi chú dòng nhập tay"><select class="ad-in" data-ad-in="who" aria-label="Người chịu chi phí">${people.map(([p]) => `<option ${adDraft.who === p ? 'selected' : ''}>${p}</option>`).join('')}</select><span class="ad-hours" style="display:block;height:auto;color:var(--t-ink-3);font-size:13px">${adManErr ? `<span style="color:var(--t-bad)" role="alert">${adManErr}</span>` : 'Dòng mới ghi vào ngày 11/12'}</span><input class="ad-in r num" data-ad-in="amt" value="${adDraft.amt}" placeholder="Số tiền" inputmode="numeric" aria-label="Số tiền"><span></span><span class="ad-act"><button class="btn sm" data-ad-add>Thêm dòng</button></span></div>
    </div>`
}

/* ── Cấu hình kết nối ── */
const CN_PROD = ['serum-a1', 'collagen-c', 'kem-s50', 'tra-t7', 'dau-goi-h', 'massage-m3']
// Trouble per Team and source; everything else flows.
const cnSt = {
  'Việt Nam': { ladi: { st: 'bad', last: '08:12', why: 'Webhook im từ 08:12 · 0 đơn, mọi hôm 9 đơn' }, fb2: { st: 'warn', why: 'Token hết hạn 14/12 · còn 3 ngày' } },
  'Thái Lan': { fb1: { st: 'warn', why: 'Token hết hạn 17/12 · còn 6 ngày' } },
}
let cnTeam = 'Việt Nam', cnOpen = '', cnBusy = '', cnQ = '', cnMore = false
function cnSources() {
  const [pre, people] = AD_TEAMS[cnTeam], acc = AD_ACC[cnTeam], fb = acc.filter(a => a.pf === 'FB'), gg = acc.filter(a => a.pf === 'GG'), cut = Math.ceil(fb.length * .6), s = pre.charCodeAt(0) + pre.charCodeAt(1)
  const tail = k => Array.from({ length: 4 }, (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(adR(s + k * 7 + i) * 32)]).join('')
  const ads = a => ({ n: a.name, id: a.id, who: a.who || 'Chưa có người giữ', note: a.st === 'blind' ? 'không thấy từ 09:00' : 'đọc lúc 10:30', bad: a.st === 'blind' })
  const pages = (host, n, off) => Array.from({ length: n }, (_, i) => ({ n: `${CN_PROD[(i + off + s) % 6]}-${i + 1}.${host}`, id: '', who: people[(i + off) % people.length][0], note: i === n - 1 && n > 3 ? 'chưa có đơn 2 ngày' : `${3 + Math.floor(adR(s + i + off) * 11)} đơn hôm nay` }))
  const list = [
    { k: 'fb1', name: 'Facebook Ads', sub: `Token 1 · •••• ${tail(1)}`, unit: 'tài khoản', every: 'đọc 30 phút một lần', last: '10:30', items: fb.slice(0, cut).map(ads) },
    { k: 'fb2', name: 'Facebook Ads', sub: `Token 2 · •••• ${tail(2)}`, unit: 'tài khoản', every: 'đọc 30 phút một lần', last: '10:30', items: fb.slice(cut).map(ads) },
    { k: 'gg', name: 'Google Ads', sub: `MCC ${String(100 + s % 800)}-428-${String(1000 + s * 7 % 9000)}`, unit: 'tài khoản', every: 'đọc 30 phút một lần', last: '10:30', items: gg.map(ads) },
    { k: 'pos', name: 'POS Pancake', sub: `Khóa 1 · •••• ${tail(3)}`, unit: 'shop', every: 'đọc mỗi phút', last: '10:41', items: [1, 2].map(i => ({ n: `Shop ${cnTeam} ${i}`, id: `shop ${String(4100000 + s * 131 * i).slice(0, 7)}`, who: people[0][0], note: `${9 + Math.floor(adR(s + i) * 14)} đơn hôm nay` })) },
    { k: 'web', name: 'Webcake', sub: 'Webhook đơn', unit: 'page', every: 'đơn về là nhận ngay', last: '10:38', items: pages('webcake.me', 4, 0) },
    { k: 'ladi', name: 'LadiPage', sub: 'Webhook đơn', unit: 'page', every: 'đơn về là nhận ngay', last: '10:36', items: pages('ladi.demo', 3, 1) },
    { k: 'sheet', name: 'Sheet kế toán', sub: 'Chỉ đọc, để đối chiếu', unit: 'Sheet', every: 'đọc 10 phút một lần', last: '10:40', items: [{ n: 'Doanh số tháng 12', id: 'tab T12', who: 'Kế toán', note: 'khớp 296/298 đơn' }, { n: 'Danh sách đen', id: 'tab sdt', who: 'Kế toán', note: '14 số điện thoại' }] },
  ]
  for (const x of list) Object.assign(x, { st: 'ok' }, cnSt[cnTeam]?.[x.k])
  if (cnSt[cnTeam]?.ladi?.st === 'bad') list.find(x => x.k === 'ladi').items.forEach(i => { i.note = '0 đơn từ 08:12'; i.bad = true })
  return list.sort((a, b) => 'bad warn ok'.split(' ').indexOf(a.st) - 'bad warn ok'.split(' ').indexOf(b.st))
}
const CN_KIND = { fb1: 'facebook', fb2: 'facebook', gg: 'google', pos: 'pos', web: 'webcake', ladi: 'ladipage', sheet: 'sheet' }
function cnMapHtml() {
  const q = fold(cnQ.trim()), list = cnSources()
  const hit = (s, i) => !q || fold(`${s.name} ${s.sub} ${i.n} ${i.id} ${i.who}`).includes(q)
  const rows = list.map(s => { const items = s.items.filter(i => hit(s, i)); if (q && !items.length) return ''
    const on = q ? true : cnOpen === s.k, busy = cnBusy === s.k
    return `<div class="cn-row cn-line ${s.st} ${busy ? 'busy' : ''}"><button class="cn-src" data-cn-open="${s.k}" aria-expanded="${on}">${srcMark(CN_KIND[s.k])}<span><b>${s.name}</b><small>${s.sub} · ${s.items.length} ${s.unit}</small></span>${rwIc(RW_CHEV, 'sm')}</button>
      <span class="cn-pipe" aria-hidden="true"><i></i>${s.st === 'bad' ? '<u></u>' : ''}</span><span class="cn-read"><b>${s.st === 'bad' ? 'Tắc từ ' : ''}<span class="mono">${s.last}</span></b><small>${s.every}</small></span>
      <span class="cn-act"><button class="btn sm ${s.st === 'bad' ? 'pri' : ''}" data-cn-check="${s.k}" ${busy ? 'disabled' : ''}>${busy ? 'Đang kiểm…' : 'Kiểm tra lại'}</button></span></div>`
      + (s.why ? `<p class="cn-why ${s.st}">${s.why}</p>` : '')
      + (on ? `<div class="cn-items">${items.map(i => `<div class="cn-item"><b>${i.n}</b><span class="mono">${i.id}</span><span>${i.who}</span><span class="nt ${i.bad ? 'bad' : ''}">${i.note}</span></div>`).join('')}</div>` : '') }).join('')
  return rows ? `<div class="ruler cn-map"><div class="cn-row r-head"><span>Nguồn</span><span class="cn-to">chảy về THN</span><span>Lần đọc gần nhất</span><span></span></div>${rows}<div class="cn-end"><span>Báo cáo, Đơn hàng và Copilot</span></div>${q ? '' : srcOff(['shopee', 'tiktok'], 'Chưa nối ở Team này')}</div>`
    : `<div class="ruler"><p class="cn-none">Không thấy tài khoản, page hay nhân sự nào khớp "${cnQ.replace(/&/g, '&amp;').replace(/</g, '&lt;')}" trong Team ${cnTeam}.</p></div>`
}
function renderConnect() {
  const list = cnSources(), bad = list.filter(s => s.st === 'bad'), warn = list.filter(s => s.st === 'warn'), first = bad[0] ?? warn[0]
  const count = u => list.filter(s => s.unit === u).reduce((a, s) => a + s.items.length, 0)
  $('#p-connect').innerHTML = say([[list.length, 'Nguồn'], bad.length ? [bad.length, 'Đang tắc', 'bad'] : null, warn.length ? [warn.length, 'Token sắp hết hạn', 'warn'] : null],
      `${first ? `<button class="btn pri" data-cn-check="${first.k}" ${cnBusy ? 'disabled' : ''}>Kiểm tra lại ${first.name}${first.k.startsWith('fb') ? ' ' + first.sub.split(' · ')[0].toLowerCase() : ''}</button>` : ''}<button class="more" data-cn-more aria-expanded="${cnMore}">${count('tài khoản')} tài khoản, ${count('page')} page</button>`)
    + `<div class="extra" ${cnMore ? '' : 'hidden'}><span><b>${count('tài khoản')}</b> tài khoản quảng cáo</span><span><b>${count('shop')}</b> shop POS</span><span><b>${count('page')}</b> page bán hàng</span><span><b>${count('Sheet')}</b> Sheet kế toán</span><span>Chỉ đọc</span></div>`
    + `<div class="rep-bar"><div class="seg" role="group" aria-label="Team">${Object.keys(AD_TEAMS).map(t => `<button aria-pressed="${t === cnTeam}" data-cn-team="${t}">${t}</button>`).join('')}</div>
        <label class="find" style="margin-left:auto">${icon('search', 'sm')}<input id="cnFind" value="${cnQ.replace(/"/g, '&quot;')}" placeholder="Tài khoản, ID, page, nhân sự" aria-label="Tìm trong Team đang mở" style="width:220px"></label></div>`
    + `<div id="cnMap">${cnMapHtml()}</div>`
}

R.addEventListener('click', e => {
  const t = e.target.closest('[data-rw-view],[data-rw-who],[data-rw-ok],[data-rw-no],[data-rw-get],[data-rw-more],[data-ad-team],[data-ad-pick],[data-ad-give],[data-ad-read],[data-ad-more],[data-ad-new],[data-ad-add],[data-ad-del],[data-cn-team],[data-cn-open],[data-cn-check],[data-cn-more]')
  if (!t || t.disabled) return
  const d = t.dataset
  if ('rwView' in d) { rwView = d.rwView; rwOpen = ''; return renderRewards() }
  if ('rwWho' in d) { rwOpen = rwOpen === d.rwWho ? '' : d.rwWho; return renderRewards() }
  if ('rwOk' in d) { rwDone.set(+d.rwOk, 'ok'); return renderRewards() }
  if ('rwNo' in d) { rwDone.set(+d.rwNo, 'no'); return renderRewards() }
  if ('rwGet' in d) { const i = +d.rwGet; rwMine -= RW_GIFTS[i][1]; rwSent.add(i); return renderRewards() }
  if ('rwMore' in d) { rwMore = !rwMore; return renderRewards() }
  if ('adTeam' in d) { adTeam = d.adTeam; adPick = adIdErr = adManErr = ''; Object.assign(adDraft, { id: '', note: '', amt: '', who: '' }); return renderAds() }
  if ('adMore' in d) { adMore = !adMore; return renderAds() }
  if ('adPick' in d) { adPick = adPick === d.adPick ? '' : d.adPick; renderAds(); return $(`#p-ads .ad-act [data-ad-pick="${d.adPick}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }
  if ('adGive' in d) { const a = AD_ACC[adTeam].find(x => x.id === adPick); if (a) { a.who = d.adGive; a.st = 'ok'; a.why = '' } adPick = ''; return renderAds() }
  if ('adRead' in d) { const id = d.adRead; adBusy = id; renderAds(); return setTimeout(() => { const a = AD_ACC[adTeam].find(x => x.id === id); if (a) { a.hours = a.hours.map((v, h) => h < 9 ? v : a.lost[h - 9]); a.st = 'ok'; a.why = '' } adBusy = ''; renderAds() }, 1000) }
  if ('adNew' in d) { const id = adDraft.id.trim()
    if (!/^act_\d{6,}$|^\d{3}-\d{3}-\d{4}$/.test(id)) adIdErr = 'ID phải có dạng act_102004… (Facebook) hoặc 123-456-7890 (Google). Anh kiểm lại rồi bấm Thêm.'
    else if (Object.values(AD_ACC).flat().some(a => a.id === id)) adIdErr = 'Tài khoản này đã có trong danh sách đọc.'
    else { const gg = !id.startsWith('act_'); AD_ACC[adTeam].push({ id, pf: gg ? 'GG' : 'FB', name: `${AD_TEAMS[adTeam][0]}-MOI-${gg ? 'GG' : 'FB'}`, who: '', hours: Array(11).fill(0), month: 0, st: 'nobody', why: 'Vừa thêm · đọc ở vòng 11:00 · chưa có người giữ' }); adIdErr = ''; adDraft.id = '' }
    return renderAds() }
  if ('adAdd' in d) { const amt = +adDraft.amt.replace(/\D/g, ''), note = adDraft.note.trim()
    if (!note || !amt) adManErr = 'Cần ghi chú và số tiền lớn hơn 0.'
    else { AD_MAN[adTeam].push([note.replace(/&/g, '&amp;').replace(/</g, '&lt;'), adDraft.who || AD_TEAMS[adTeam][1][0][0], amt]); adManErr = ''; Object.assign(adDraft, { note: '', amt: '' }) }
    return renderAds() }
  if ('adDel' in d) { AD_MAN[adTeam].splice(+d.adDel, 1); return renderAds() }
  if ('cnTeam' in d) { cnTeam = d.cnTeam; cnOpen = cnQ = ''; return renderConnect() }
  if ('cnMore' in d) { cnMore = !cnMore; return renderConnect() }
  if ('cnOpen' in d) { if (cnQ.trim()) return; cnOpen = cnOpen === d.cnOpen ? '' : d.cnOpen; return $('#cnMap').innerHTML = cnMapHtml() }
  if ('cnCheck' in d) { const k = d.cnCheck, team = cnTeam; cnBusy = k; renderConnect()
    return setTimeout(() => { const st = cnSt[team] ??= {}, cur = st[k]
      st[k] = cur?.st === 'bad' ? { st: 'ok', last: '10:42', why: 'Thông lúc 10:42 · 3 đơn kẹt đã về' }
        : cur?.st === 'warn' ? { ...cur, last: '10:42', why: `${cur.why.split(' · kiểm')[0]} · kiểm 10:42: còn đọc được` }
        : { st: 'ok', last: '10:42', why: 'Kiểm 10:42 · đang chảy' }
      cnBusy = ''; renderConnect(); $(`#cnMap [data-cn-check="${k}"]`)?.focus() }, 1100) }
})
R.addEventListener('input', e => {
  if (e.target.id === 'cnFind') { cnQ = e.target.value; $('#cnMap').innerHTML = cnMapHtml() }
  else if (e.target.dataset.adIn) adDraft[e.target.dataset.adIn] = e.target.value
})
R.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.adIn) $(e.target.dataset.adIn === 'id' ? '[data-ad-new]' : '[data-ad-add]').click() })
renderRewards(); renderAds(); renderConnect()
/* END:B js */
renderLauncher(); renderFeed(); renderPeople(); renderTask(); renderReport(); renderOrders(); renderTabs()
/* merge: the selected tab stays in view when the strip scrolls */
new MutationObserver(() => $('#tabs .tab[aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })).observe($('#tabs'), { childList: true })

const LV = LIVE ? mountMoreLive({ R, $, $$, say, icon, fmt, pct, ini, fold, APPS, drawRuler, isOpen: id => active === id }) : null
export const MORE = {
  launcher, show,
  /** The page read /api/live again. */
  refresh() { LV?.refresh() },
  get launching() { return BP.classList.contains('launching') },
  get tabs() { return open.length },
  set onLauncher(f) { onLauncher = f },
}
