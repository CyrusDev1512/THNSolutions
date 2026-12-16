// @ts-nocheck
// THN shell: top bar, live rail, six views and THN Copilot around the app (which sits in the slot). Shadow DOM keeps its CSS apart.
import css from './shell.css?inline'
import html from './shell.html?raw'
import { PEOPLE as FAKE_ORG, TODAY, iso, daysAgo } from '../demo/org'
import { daysBetween, monthBounds, PRICE_VND } from '../demo/crm-data'
import { TEAMS as ORG_TEAMS, dayCell, reportPeople, LIVE, refresh as reloadLive } from './source'
const ORG = LIVE ? LIVE.people : FAKE_ORG
import { mountCost } from './cost'
import { cubeSvg, CUBE_CSS } from './cube'
import { ledger, LEDGER_CHIPS } from './ledger'
import { mountChat as mountHome } from './chat'
import { liveTodo, liveAnswer } from './home-live'
import { mountGon } from './gon'
import { mountAuto } from './auto-screen'
import { HOST as MORE_HOST, MORE } from './more'
import { opened, closed, closeAll } from './popups'
import { aiAsk, aiHtml } from './ai'
import { rn, rnDeep, COUNT } from './names'
import { mountNav4 } from './nav4'
import { mountMobile } from './mobile'
import { mountLook } from './look'

const HOST = document.getElementById('thn-shell')
const ROOT = HOST.attachShadow({ mode: 'open' })
ROOT.innerHTML = `<style>${css}${CUBE_CSS}</style>${html}`
ROOT.querySelectorAll('[data-cube]').forEach(el => { el.innerHTML = cubeSvg(+el.dataset.cube) })
mountLook(ROOT, [MORE_HOST]) // Cài đặt → Giao diện (look.ts)

// Gói chuyển máy chủ (cloud/src/handoff.ts): the download button left of the avatar, on the Worker only (there
// /api/handoff and /handoff/ answer). "Tải tất cả" takes both files; the zip already holds HANDOFF.md.
{
  const box = ROOT.getElementById('hof'), btn = ROOT.getElementById('hofBtn'), menu = ROOT.getElementById('hofMenu')
  if (box && ((location.protocol !== 'file:' && !import.meta.env?.VITE_LIVE_MOCK) || (globalThis as any).__MOCKUP_ALL__)) {
    box.hidden = false
    const open = on => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); on ? opened('hof', () => open(false)) : closed('hof') }
    btn.onclick = () => open(menu.hidden)
    document.addEventListener('click', e => { if (!e.composedPath().includes(box)) open(false) })
    document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false) })
    ROOT.getElementById('hofAll').onclick = () => {
      const get = href => { const a = document.createElement('a'); a.href = href; a.download = ''; document.body.appendChild(a); a.click(); a.remove() }
      get('/api/handoff'); setTimeout(() => get('/handoff/thn-worker.zip'), 800); open(false)
    }
  }
}

/* ── Helpers ───────────────────────────────────────────────── */
const $ = s => ROOT.querySelector(s), $$ = s => [...ROOT.querySelectorAll(s)]
const fmt = n => Math.round(n).toLocaleString('vi-VN')
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
const pct = n => n.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
/** %CPQC; 0 when there is no revenue yet (never Infinity). */
const rt = (c, s) => s ? c / s * 100 : 0
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const ini = n => n.split(' ').slice(-2).map(w => w[0]).join('')
const icon = (id, cls = '') => `<svg class="i ${cls}"><use href="#i-${id}"/></svg>`
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1))
const pick = a => a[rnd(0, a.length - 1)]
let mm = 41
const now = () => `10:${String(mm % 60).padStart(2, '0')}`
/** Rolling digits: every digit is a column 0–9 that slides to its value. */
function odo(el, text) {
  if (!el) return
  const chars = [...String(text)]
  if (el.childElementCount !== chars.length || chars.some((c, i) => /\d/.test(c) !== el.children[i].classList.contains('d')))
    el.innerHTML = chars.map(c => /\d/.test(c) ? `<span class="d"><span>${'0123456789'.split('').map(d => `<i>${d}</i>`).join('')}</span></span>` : `<span>${c}</span>`).join('')
  chars.forEach((c, i) => { const k = el.children[i]; if (/\d/.test(c)) requestAnimationFrame(() => k.firstChild.style.transform = `translateY(-${c}em)`); else k.textContent = c })
}

/* ── Product on screen ─────────────────────────────────────── */
// One page, two products (user 12/12/2026): THN ERP (people, requests, calendar, tasks) and THN CRM (orders, cost,
// ads, connections). Tabs, flows, to-do rows, alerts and log lines carry the product they belong to.
// A link may name the product to open (/#crm, /#erp: THN Kho's product menu does); otherwise the tab keeps its last one.
const HASH_PROD = { '#crm': 'crm', '#erp': 'erp' }[location.hash]
if (HASH_PROD) history.replaceState(null, '', location.pathname + location.search)
let PROD = HASH_PROD ?? (() => { try { return sessionStorage.getItem('thn-prod') === 'crm' ? 'crm' : 'erp' } catch { return 'erp' } })()
const VIEW_PROD = { orders: 'crm', cost: 'crm', approve: 'erp' }

/* ── Invented data ─────────────────────────────────────────── */
let LIMIT = 30
// Figures come from the same fake data the report screens read, so every screen agrees.
const month = daysBetween(monthBounds().from, iso(TODAY)), last9 = daysBetween(iso(daysAgo(8)), iso(TODAY))
const PEOPLE = ORG_TEAMS.flatMap(t => reportPeople(t.uuid).map(p => {
  const sum = month.reduce((a, d) => { const c = dayCell(p, d); return c ? { s: a.s + c.value, c: a.c + c.ad_cost, o: a.o + c.count } : a }, { s: 0, c: 0, o: 0 })
  const days = last9.map(d => { const c = dayCell(p, d); return c && c.value ? Math.round(c.ad_cost / c.value * 100) : 0 })
  return { src: p, name: p.name, team: t.code.toLowerCase(), sales: Math.round(sum.s), cost: sum.c, orders: sum.o, days, stopped: !dayCell(p, iso(TODAY)) && !dayCell(p, iso(daysAgo(1))) }
})).filter(p => p.sales || p.cost)
const TEAMS = ORG_TEAMS.map(t => { const id = t.code.toLowerCase(), m = PEOPLE.filter(p => p.team === id); return { id, name: t.name.replace(/^Team /, ''), sales: m.reduce((a, p) => a + p.sales, 0), cost: m.reduce((a, p) => a + p.cost, 0), orders: m.reduce((a, p) => a + p.orders, 0) } })
// The person most over the %CPQC threshold (the invented data names Hoàng Gia Huy; real data picks whoever is highest).
const HOT = (LIVE ? null : PEOPLE.find(p => p.name === 'Hoàng Gia Huy')) ?? [...PEOPLE].filter(p => p.sales > 0 && !p.name.startsWith('Chưa')).sort((a, b) => rt(b.cost, b.sales) - rt(a.cost, a.sales))[0] ?? { name: '—', cost: 0, sales: 1 }, HOTP = pct(rt(HOT.cost, HOT.sales))
const TODAY_ORDERS = ORG.reduce((a, p) => a + (dayCell(p, iso(TODAY))?.count ?? 0), 0)
const AGENDA = rnDeep([
  { t: '09:00', title: 'Giao ban đầu tuần', who: 'Phòng họp lớn · 6 người', past: true },
  { t: '10:30', title: 'Gặp đối tác GiaoNhanh', who: 'Online', now: true },
  { t: '14:00', title: 'Duyệt mẫu quảng cáo tháng 1', who: 'Team Thái Lan' },
  { t: '16:30', title: 'Chốt bảng công tuần', who: 'Lê Thu Hà' },
])
const PAY = [['Đề xuất', ['Leader Team', 'Trưởng bộ phận mua']], ['Kế toán', ['KT thanh toán', 'KT tổng hợp', 'Kế toán trưởng']], ['CEO', ['Trợ lý CEO', 'CEO duyệt']], ['Chi tiền', ['Thủ quỹ chi', 'Kế toán trưởng khoá']]]
const REQS = rnDeep([
  { id: 'YC-0205', title: 'Quảng cáo Facebook tuần 2 · Team Việt Nam', by: 'Nguyễn Đức Long', amount: 185000000, due: 'Hạn ngày mai', step: 6, phases: PAY },
  { id: 'YC-0211', title: 'Thuê KOC review sản phẩm · Team Malaysia', by: 'Phan Hải Yến', amount: 24000000, due: 'Còn 2 ngày', step: 6, phases: PAY },
  { id: 'YC-0212', title: 'Hợp đồng thuê văn phòng 2027', by: 'Lê Thu Hà', amount: 0, due: 'Còn 3 ngày', step: 1, phases: [['Soạn', ['Nhân sự kiểm tra']], ['CEO', ['CEO ký']], ['Lưu', ['Lưu trữ']]] },
  { id: 'YC-0202', title: '3 màn hình 27 inch · Team Thái Lan', by: 'Lý Bảo Ngọc', amount: 12600000, due: 'Còn 4 ngày', step: 2, phases: [['Đề xuất', ['Leader Team', 'Báo giá']], ['Mua hàng', ['Trưởng bộ phận mua']], ['CEO', ['CEO duyệt']]] },
])
const PRODUCTS = Object.entries(PRICE_VND)
const BUYERS = ['Huỳnh Thu Bình', 'Đỗ Kim Nhung', 'Trần Ngọc Lan', 'Lê Gia Hạnh', 'Ngô Thu Thảo', 'Phan Kim Yến', 'Hồ Quốc Nhung', 'Võ Kim Dung', 'Nguyễn Thu Lan', 'Lê Thị Loan']
const SOURCES = ['LadiPage', 'Webcake', 'POS']
const P = { in: TODAY_ORDERS + 3, clean: TODAY_ORDERS, owner: TODAY_ORDERS, told: TODAY_ORDERS, done: Math.round(TODAY_ORDERS * .62), rej: 3 }
let orderNo = 12840, done = 1284
let ORDERS = rnDeep([
  { id: 12840, t: '10:41', buyer: 'Huỳnh Thu Bình', prod: 'Viên Uống Collagen C+', src: 'LadiPage', who: 'Hoàng Gia Huy', val: 690000, st: 'told' },
  { id: 12839, t: '10:38', buyer: 'Nguyễn Văn T.', prod: 'Trà Thảo Mộc T7', src: 'Webcake', who: 'Võ Thị Mai', val: 450000, st: 'bad', why: 'Số đen' },
  { id: 12838, t: '10:33', buyer: 'Đỗ Kim Nhung', prod: 'Serum Sáng Da A1', src: 'POS', who: 'Đặng Quốc Bảo', val: 890000, st: 'ship' },
  { id: 12837, t: '10:21', buyer: 'Phạm Minh K.', prod: 'Viên Uống Collagen C+', src: 'LadiPage', who: 'Hoàng Gia Huy', val: 690000, st: 'bad', why: 'Trùng đơn' },
  { id: 12836, t: '10:15', buyer: 'Trần Ngọc Lan', prod: 'Combo 2 hộp Trà T7', src: 'Webcake', who: 'Ngô Phương Linh', val: 1250000, st: 'warn', why: 'Thiếu địa chỉ' },
  { id: 12835, t: '10:02', buyer: 'Phạm Minh K.', prod: 'Viên Uống Collagen C+', src: 'LadiPage', who: 'Hoàng Gia Huy', val: 690000, st: 'ship' },
  { id: 12834, t: '09:48', buyer: 'Hồ Quốc Nhung', prod: 'Serum Sáng Da A1', src: 'LadiPage', who: 'Đặng Quốc Bảo', val: 890000, st: 'done' },
  { id: 12833, t: '09:40', buyer: 'Ngô Thu Thảo', prod: 'Trà Thảo Mộc T7', src: 'Webcake', who: 'Võ Thị Mai', val: 450000, st: 'done' },
])
// Automations (auto-screen.ts draws them). Each rule: when, conditions, what it does; runs today come from P[key] or n.
const say_ = (a => [{ type: 'Gửi thông báo', ch: ['tg', 'ap'], to: a, msg: '' }])
let RULES = [
  { p: 'crm', g: 'Đơn hàng', when: 'Đơn mới về', conds: [], acts: say_(['Nhóm Team', 'Người chạy']), then: 'Báo nhóm Team và người chạy', key: 'told', last: '10:31', on: true },
  { p: 'crm', g: 'Đơn hàng', when: 'Đơn mới về', conds: [['SĐT khách', 'trùng trong 7 ngày', '']], acts: [{ type: 'Tự loại đơn', opt: ['Trùng, số đen, POS huỷ'] }], then: 'Tự loại, ghi lý do', key: 'rej', last: '10:29', on: true },
  { p: 'crm', g: 'Đơn hàng', when: 'Đơn giao thành công', conds: [], acts: say_(['Người chạy']), then: 'Báo người chạy, cộng doanh số', key: 'done', last: '10:12', on: true },
  { p: 'crm', g: 'Quảng cáo', when: 'Mỗi 30 phút', conds: [], acts: [{ type: 'Đọc chi phí Facebook, Google' }], then: 'Đọc chi phí Facebook, Google', n: 21, last: '10:30', on: true },
  { p: 'crm', g: 'Quảng cáo', when: 'Sau mỗi lần đọc chi phí', conds: [['%CPQC người chạy', 'từ', '30%']], acts: [{ type: 'Gửi thông báo', ch: ['tg', 'zl'], to: ['Leader', 'CEO'], msg: '{team} · {nguoi_chay} %CPQC {cpqc}' }], then: 'Báo Leader, CEO', n: 3, last: '10:00', on: true, limit: true },
  { p: 'crm', g: 'Quảng cáo', when: 'Token sắp hết hạn', conds: [['Token còn (ngày)', 'nhỏ hơn', '4']], acts: say_(['Leader']), then: 'Báo Leader', n: 1, last: '08:00', on: true },
  { p: 'crm', g: 'Quảng cáo', when: 'Nhân sự ngừng chạy', conds: [['Số ngày không chạy', 'từ', '2']], acts: say_(['Leader']), then: 'Báo Leader', n: 1, last: '08:00', on: true },
  { p: 'erp', g: 'Yêu cầu', when: 'Yêu cầu tới lượt', conds: [], acts: say_(['Người duyệt']), then: 'Nhắc người duyệt', n: 17, last: '10:24', on: true },
  { p: 'erp', g: 'Lịch và Task', when: 'Trước lịch 15 phút', conds: [], acts: say_(['Người tham gia']), then: 'Nhắc người tham gia', n: 9, last: '10:15', on: true },
  { p: 'erp', g: 'Lịch và Task', when: 'Task quá hạn', conds: [], acts: say_(['Người làm', 'Leader']), then: 'Nhắc người làm, Leader', n: 4, last: '09:00', on: true },
  { p: 'erp', g: 'Nhân sự', when: 'Thử việc còn 7 ngày', conds: [], acts: say_(['Nhân sự', 'Leader']), then: 'Báo Nhân sự, Leader', n: 1, last: '08:00', on: true },
  { p: 'erp', g: 'Nhân sự', when: 'Mỗi sáng 08:00', conds: [], acts: say_(['CEO', 'Leader']), then: 'Gửi tóm tắt cho CEO, Leader', n: 1, last: '08:00', on: true },
]
// Things that need the owner. On the Cloudflare demo they come from the real figures; the demo has no approval requests.
const TODO = [...(LIVE ? liveTodo({ hot: HOT, hotPct: Number(HOTP.replace(',', '.')), limit: LIMIT, fmt, tr }) : [
  { tone: 'bad', ic: 'alert', t: HOT.name + ' · %CPQC ' + HOTP + '%', s: 'Vượt ngưỡng 3 ngày', btn: ['Xem', 'goto:cost'] },
  { tone: 'warn', ic: 'box', t: '1 đơn thiếu địa chỉ', s: 'Trần Ngọc Lan', btn: ['Xem', 'goto:orders'] },
]).map(x => ({ ...x, p: 'crm' })), ...[
  { tone: 'act', ic: 'doc', t: 'YC-0205 · 185 triệu', s: 'Hạn ngày mai', btn: ['Duyệt', 'approve:YC-0205'] },
  { tone: 'act', ic: 'doc', t: 'YC-0211 · 24 triệu', s: 'Còn 2 ngày', btn: ['Duyệt', 'approve:YC-0211'] },
  { tone: 'act', ic: 'doc', t: 'YC-0212 · trình ký', s: 'Còn 3 ngày', btn: ['Duyệt', 'approve:YC-0212'] },
  { tone: 'warn', ic: 'doc', t: '1 thử việc chờ duyệt', s: 'Nhân sự', btn: ['Xem', 'more:people'] },
  { tone: 'warn', ic: 'doc', t: '3 task chờ duyệt', s: 'Quản lý Task', btn: ['Xem', 'more:task'] },
  { tone: 'warn', ic: 'doc', t: '3 đơn nghỉ chờ duyệt', s: 'Xin nghỉ', btn: ['Xem', 'more:leave'] },
  { tone: 'warn', ic: 'doc', t: '2 lần chấm công cần duyệt', s: 'Chấm công', btn: ['Xem', 'more:attend'] },
].map(x => ({ ...x, p: 'erp' }))]
/** The to-do rows of the product on screen. */
const todoNow = () => TODO.filter(x => x.p === PROD)

/* ── Live numbers ──────────────────────────────────────────── */
const totals = () => TEAMS.reduce((a, t) => ({ s: a.s + t.sales, c: a.c + t.cost, o: a.o + t.orders }), { s: 0, c: 0, o: 0 })
const toneOf = p => p >= LIMIT + 3 ? 'bad' : p >= LIMIT ? 'warn' : 'ok'
const toneText = { ok: 'Ổn', warn: 'Cần xem', bad: 'Vượt ngưỡng' }
const meter = p => `<span class="meter ${toneOf(p)}" style="--t-limit:${LIMIT / 40 * 100}%"><i style="width:${Math.min(p, 40) / 40 * 100}%"></i></span> <b class="num" style="margin-left:6px">${pct(p)}%</b>`
let teamF = 'all'
function personRow(p, i) {
  const v = rt(p.cost, p.sales), tone = p.stopped ? 'bad' : toneOf(v)
  const bars = p.days.map(d => `<i class="${d >= LIMIT + 3 ? 'hi' : d >= LIMIT ? 'mid' : ''}" style="height:${d ? 5 + d / 40 * 19 : 2}px"></i>`).join('')
  return `<tr data-pi="${i}" data-ask="Vì sao CPQC của ${p.name} như vậy?" style="cursor:pointer"><td><div class="who"><span class="av">${ini(p.name)}</span><div><b>${p.name}</b><small>Team ${TEAMS.find(t => t.id === p.team).name}</small></div></div></td><td class="r num">${fmt(p.sales)}</td><td class="r num">${fmt(p.cost)}</td><td>${meter(v)}</td><td><span class="mini9">${bars}</span></td><td><span class="chip ${tone}">${p.stopped ? 'Ngừng 2 ngày' : toneText[tone]}</span></td></tr>`
}
function renderPeople() { if (!$('#personRows')) return; $('#personRows').innerHTML = PEOPLE.map((p, i) => teamF === 'all' || p.team === teamF ? personRow(p, i) : '').join('') }
const SHAPE = [.82, .9, 1.05, .96, 1.1, 1.18, .94, 1.02, .55], CSH = [.8, .88, 1.02, 1, 1.12, 1.3, .96, 1.07, .56]
let todayS = 0, todayC = 0
function renderBars() {
  const t = totals(), bs = (t.s - todayS) / 8.52, bc = (t.c - todayC) / 8.75, max = bs * 1.3
  const el = $('#bars9'); if (!el) return
  if (!el.childElementCount) el.innerHTML = SHAPE.map((_, i) => `<div class="col ${i === 8 ? 'today' : ''}"><div class="stack"><i class="s" style="height:0"></i><i class="c" style="height:0"></i></div><div class="lb">${i === 8 ? 'Hôm nay' : `0${i + 1}/12`}</div></div>`).join('')
  ;[...el.children].forEach((col, i) => {
    const s = bs * SHAPE[i] + (i === 8 ? todayS : 0), c = bc * CSH[i] + (i === 8 ? todayC : 0)
    requestAnimationFrame(() => { col.querySelector('.s').style.height = Math.min(100, s / max * 100) + '%'; const k = col.querySelector('.c'); k.style.height = Math.min(100, c / max * 100) + '%'; k.classList.toggle('over', c / s * 100 >= LIMIT) })
  })
}
let syncing = false, lastSync = Date.now() - 12000
/** Real figures: counts every person and Team again from what the Worker last sent (nothing is invented). */
function recount() {
  for (const p of PEOPLE) {
    const sum = month.reduce((a, d) => { const c = dayCell(p.src, d); return c ? { s: a.s + c.value, c: a.c + c.ad_cost, o: a.o + c.count } : a }, { s: 0, c: 0, o: 0 })
    p.sales = Math.round(sum.s); p.cost = sum.c; p.orders = sum.o
  }
  for (const t of TEAMS) { const m = PEOPLE.filter(p => p.team === t.id); t.sales = m.reduce((a, p) => a + p.sales, 0); t.cost = m.reduce((a, p) => a + p.cost, 0); t.orders = m.reduce((a, p) => a + p.orders, 0) }
}
function sync() {
  if (syncing) return
  if (LIVE) { // read the Worker's newest figures, at most once a minute
    if (Date.now() - lastSync < 55000) return
    syncing = true; $('.app').classList.add('syncing')
    reloadLive().then(ok => { if (ok) { recount(); renderPeople(); renderBars(); HOME.refresh(); MORE.refresh() } }).finally(() => { syncing = false; $('.app').classList.remove('syncing'); lastSync = Date.now() })
    return
  }
  syncing = true; $('.app').classList.add('syncing'); const panel = $('#peoplePanel .scan'); if (panel) { panel.style.animation = 'none'; void panel.offsetWidth; panel.style.animation = '' }
  PEOPLE.forEach((p, i) => setTimeout(() => {
    if (p.stopped) return
    const dc = rnd(20, 180) * 1000, ds = Math.random() < .75 ? pick(PRODUCTS)[1] * rnd(1, 2) : 0
    p.cost += dc; p.sales += ds; todayS += ds; todayC += dc
    const t = TEAMS.find(t => t.id === p.team); t.cost += dc; t.sales += ds; if (ds) t.orders += 1
    const row = $(`#personRows [data-pi="${i}"]`); if (row) { row.outerHTML = personRow(p, i); $(`#personRows [data-pi="${i}"]`).classList.add('flash') }
  }, 160 * i))
  setTimeout(() => { syncing = false; $('.app').classList.remove('syncing'); lastSync = Date.now(); renderBars(); bump(2); log('ok', 'Đọc xong chi phí <b>48 tài khoản</b> Facebook, Google.') }, 160 * PEOPLE.length + 400)
}
setInterval(() => { const s = Math.round((Date.now() - lastSync) / 1000); $$('[data-ago]').forEach(e => e.textContent = syncing ? 'đang đọc API…' : `cập nhật ${s < 60 ? s + ' giây' : Math.floor(s / 60) + ' phút'} trước`) }, 1000)

/* ── Left rail ─────────────────────────────────────────────── */
/** `p`: the product the line belongs to ('' = both). */
function log(tone, text, fresh = true, time, p = 'crm') {
  const li = document.createElement('li'); li.className = tone + (fresh ? ' fresh' : ''); if (p) li.dataset.for = p
  li.innerHTML = `<span class="pin"></span><time>${time ?? now()}</time><p>${text}</p>`
  $('#stream').prepend(li); while ($('#stream').childElementCount > 40) $('#stream').lastChild.remove()
  if (!LIVE && (!p || p === PROD)) $('#liveTx').textContent = li.lastChild.textContent.replace(/\.$/, '')
}
function bump(n = 1) { done += n; odo($('#tDone'), fmt(done)) }
;[['08:00', 'act', 'Gửi <b>tóm tắt buổi sáng</b> cho CEO, 3 Leader.', ''], ['08:30', 'ok', 'Đọc chi phí 48 tài khoản quảng cáo.'], ['09:45', 'ok', 'Đối chiếu Sheet Thái Lan: <b>khớp 296/298</b>.'], ['09:00', 'act', 'Nhắc <b>6 người</b> họp giao ban.', 'erp'], ['10:05', 'act', '<b>YC-0205</b> tới lượt CEO, đã báo.', 'erp'], ['10:15', 'act', 'Nhắc lịch <b>10:30</b> gặp đối tác.', 'erp'], ['10:21', 'warn', 'Tự loại 1 đơn <b>trùng</b>.'], ['10:30', 'act', '<b>' + HOT.name + ' ' + HOTP + '%</b> vượt ngưỡng, báo Leader.'], ['10:38', 'warn', 'Tự loại 1 đơn: <b>số đen</b>.'], ['10:41', 'ok', 'Báo đơn <b>#12840</b> cho Hoàng Gia Huy.']].forEach(([t, tone, x, p]) => log(tone, x, false, t, p))

/* ── Orders: arrive → filter → owner → announce → delivered ── */
const stChip = o => ({ told: '<span class="chip act">Đã báo đơn</span>', ship: '<span class="chip mute">Đang giao</span>', done: '<span class="chip ok">Đã giao</span>', bad: `<span class="chip bad">Tự loại · ${o.why}</span>`, warn: `<span class="chip warn">${o.why}</span>` })[o.st]
function renderOrders(freshId) {
  $('#orderRows').innerHTML = ORDERS.slice(0, 12).map(o => `<tr class="${o.id === freshId ? 'fresh' : ''}"><td class="mono">${o.t}</td><td class="o-main"><b>${o.prod}</b><small>#${o.id} · ${o.buyer} · ${o.src}</small></td><td>${o.who}</td><td class="r num">${fmt(o.val)}</td><td>${stChip(o)}</td></tr>`).join('')
}
function pipeNums() { for (const k of ['in', 'clean', 'owner', 'told', 'done']) odo($(`[data-p=${k}]`), fmt(P[k])); $('#pRej').textContent = `${P.rej} tự loại`; renderRules() }
function bao(title, body, cls = '') {
  const li = document.createElement('li'); li.className = 'fresh ' + cls
  li.innerHTML = `<time>${now()}</time><b>${title}</b>${body}`
  $('#bao').prepend(li); setTimeout(() => li.classList.remove('fresh'), 2500); while ($('#bao').childElementCount > 9) $('#bao').lastChild.remove()
}
function orderToast(tone, ic, title, body) {
  if (PROD !== 'crm' || $('#v-orders').classList.contains('on')) return
  const el = document.createElement('div'); el.className = 'toast'
  el.innerHTML = `<span class="ic ${tone}">${icon(ic, 'sm')}</span><div><b>${title}</b><p>${body}</p></div>`
  el.onclick = () => go('orders'); $('#orderToasts').append(el)
  while ($('#orderToasts').childElementCount > 2) $('#orderToasts').firstChild.remove()
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400) }, 4200)
}
let arriving = false, seq = 0
const PATTERN = ['ok', 'ok', 'dup', 'ok', 'ok', 'black', 'ok']
function arrive() {
  const running = PEOPLE.filter(p => !p.stopped)
  if (arriving || !running.length) return // real figures may have nobody running today: no made-up order then
  arriving = true; mm += 1
  const kind = PATTERN[seq++ % PATTERN.length], [prod, val] = pick(PRODUCTS), who = pick(running)
  const o = { id: ++orderNo, t: now(), buyer: pick(BUYERS), prod, val, src: pick(SOURCES), who: who.name, st: 'told' }
  const nodes = $$('#pipe .pn'), runner = $('#runner'), keys = ['in', 'clean', 'owner', 'told']
  const at = i => `calc(20px + ${i} * (100% - 36px) / 5)`
  runner.className = 'runner'; runner.style.transition = 'none'; runner.style.left = at(0); void runner.offsetWidth; runner.style.transition = ''; runner.classList.add('on')
  const step = i => {
    runner.style.left = at(i)
    setTimeout(() => {
      if (i === 1 && kind !== 'ok') {
        runner.classList.add('bad'); nodes[1].classList.add('stop'); P.rej += 1
        o.st = 'bad'; o.why = kind === 'dup' ? 'Trùng đơn' : 'Số đen'
        ORDERS.unshift(o); renderOrders(o.id); pipeNums(); bump()
        log('warn', `Tự loại đơn <b>#${o.id}</b>: ${o.why.toLowerCase()}.`)
        return setTimeout(() => { runner.classList.remove('on'); nodes[1].classList.remove('stop'); arriving = false }, 900)
      }
      P[keys[i]] += 1; nodes[i].classList.add('hit'); setTimeout(() => nodes[i].classList.remove('hit'), 700); pipeNums()
      if (i < 3) return setTimeout(() => step(i + 1), 120)
      ORDERS.unshift(o); renderOrders(o.id); bump(3)
      bao(`Đơn mới · ${fmt(o.val)} đ`, `${o.prod}<br>${o.who} · ${o.src} · #${o.id}`)
      orderToast('act', 'box', `Đơn mới · ${fmt(o.val)} đ`, `${o.who} · ${o.prod}`)
      log('ok', `Báo đơn <b>#${o.id}</b> cho ${o.who}.`)
      setTimeout(() => { runner.classList.remove('on'); arriving = false; const x = ORDERS.find(q => q.id === o.id); if (x) { x.st = 'ship'; renderOrders() } }, 2600)
    }, i ? 560 : 60)
  }
  step(0)
}
function deliver() {
  const o = [...ORDERS].reverse().find(q => q.st === 'ship'); if (!o) return
  o.st = 'done'; P.done += 1; pipeNums(); renderOrders(o.id); bump(2)
  const n = $$('#pipe .pn')[4]; n.classList.add('hit'); setTimeout(() => n.classList.remove('hit'), 900)
  bao(`Giao thành công · #${o.id}`, `${o.prod}<br>Đã báo ${o.who}, cộng ${fmt(o.val)} đ`, 'done')
  orderToast('ok', 'truck', `Giao thành công · #${o.id}`, `Đã báo ${o.who}`)
  log('ok', `Đơn <b>#${o.id}</b> đã giao, báo ${o.who}.`)
}

/* ── Home ──────────────────────────────────────────────────── */
/** The to-do rows live in Tổng quan's "Cần anh" answer (home.ts), so the list is only there while that answer is open. */
function renderTodo() {
  if ($('#todo')) $('#todo').innerHTML = todoNow().map(x => `<li class="${x.done ? 'done' : ''}"><span class="ic ${x.done ? 'ok' : x.tone}">${icon(x.done ? 'check' : x.ic, 'sm')}</span><div><b>${x.t}</b><small>${x.done ? 'Xong' : x.s}</small></div>${x.done ? '' : `<button class="btn sm ${x.btn[0] === 'Duyệt' ? 'primary' : ''}" data-act="${x.btn[1]}">${x.btn[0]}</button>`}</li>`).join('')
  HOME.refresh()
}

/* ── Requests ──────────────────────────────────────────────── */
const flat = r => r.phases.flatMap(p => p[1])
const mine = r => (flat(r)[r.step] ?? '').startsWith('CEO')
let rqF = 'mine'
function renderReqs() {
  const list = REQS.filter(r => rqF === 'all' || mine(r))
  $('#rqList').innerHTML = list.length ? list.map(r => {
    const f = flat(r), cur = f[r.step]; let k = 0
    const phases = r.phases.map(([n, steps]) => { const from = k; k += steps.length; const d = Math.max(0, Math.min(steps.length, r.step - from)); return `<div class="ph ${d === steps.length ? 'done' : r.step >= from ? 'cur' : ''}"><i style="--t-w:${d / steps.length * 100}%"></i><span>${n}${steps.length > 1 ? ` ${d}/${steps.length}` : ''}</span></div>` }).join('')
    return `<article class="rq"><div class="rq-top"><div><b>${r.title}</b><small><span class="mono">${r.id}</span> · ${r.by} · ${r.due}</small></div><span class="amt num">${r.amount ? fmt(r.amount) + ' đ' : 'Trình ký'}</span>${!cur ? '<span class="chip ok">Hoàn tất</span>' : mine(r) ? `<button class="btn primary" data-act="approve:${r.id}">${icon('check', 'sm')}Duyệt</button>` : `<span class="chip mute">Chờ ${cur}</span>`}</div><div class="steps">${phases}</div><details><summary>${f.length} bước ${icon('chev', 'xs')}</summary><ol>${f.map((s, i) => `<li class="${i < r.step ? 'done' : i === r.step ? 'cur' : ''}">${s}</li>`).join('')}</ol></details></article>`
  }).join('') : `<div style="padding:44px;text-align:center"><span class="ic ok" style="width:44px;height:44px;border-radius:14px;display:inline-grid;place-items:center">${icon('check')}</span><div style="margin-top:10px;color:var(--t-ink);font-weight:600">Không còn gì chờ duyệt</div></div>`
}
function approve(id) {
  const r = REQS.find(x => x.id === id); if (!r || !mine(r)) return
  r.step += 1; mm += 1; const next = flat(r)[r.step]
  renderReqs(); const td = TODO.find(x => x.btn[1] === 'approve:' + id); if (td) { td.done = true; renderTodo() }
  bump(); log('act', `CEO duyệt <b>${id}</b>${next ? `, chuyển <b>${next}</b>.` : '.'}`, true, undefined, 'erp')
  alertMsg({ p: 'erp', tone: 'ok', icon: 'check', title: `Đã duyệt ${id}`, body: next ? `Đã chuyển ${next}` : 'Hoàn tất' })
}

/* ── Automations ───────────────────────────────────────────── */
var AUTO = null
function renderRules() {
  (AUTO ??= mountAuto({ host: $('#v-auto'), root: ROOT, icon, rules: RULES, prod: () => PROD, runs: r => r.key ? P[r.key] : r.n ?? 0, people: () => PEOPLE.map(p => p.name),
    limit: { get: () => LIMIT, set: v => { LIMIT = v; renderPeople(); renderBars() } },
    // Live page: Telegram is real (Worker /api/notify, cloud/src/notify.ts).
    api: LIVE ? { get: () => fetch('/api/notify', { credentials: 'same-origin' }).then(r => r.json()),
      post: b => fetch('/api/notify', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) }).then(r => r.json()) } : undefined,
    teams: () => LIVE ? LIVE.teams.map(t => ({ id: t.uuid, name: t.name })) : [],
    onChange: (r, what) => { if (what !== 'switch') log('act', `${what === 'new' ? 'Thêm' : 'Sửa'} luật: <b>${r.when}</b> → ${r.then}.`, true, undefined, PROD) } })).draw()
}
/** Flows running in the product on screen: its rules that are on, plus the readers that have no switch. */
const flows = () => RULES.filter(r => r.on && r.p === PROD).length + (PROD === 'crm' ? 5 : 3)

/* ── Guide ─────────────────────────────────────────────────── */
const GUIDE = { crm: [
  { t: 'Nối nguồn dữ liệu', s: 'Facebook · Google · page bán hàng', done: true, btn: ['Xem', 'goto:cost'] },
  { t: 'Thêm nhân sự và mã Ads', s: LIVE ? `${LIVE.people.filter(p => !String(p.uuid).startsWith('unk:')).length} người · ${LIVE.teams.length} Team` : '16 người · 3 Team', done: true, btn: ['Xem', 'goto:cost'] },
  { t: 'Bật báo đơn tự động', s: 'Trong app · Telegram', done: true, btn: ['Xem', 'goto:orders'] },
  { t: 'Hỏi Copilot câu đầu tiên', s: '"Tóm tắt hôm nay"', done: false, btn: ['Hỏi thử', 'ask:Tóm tắt hôm nay'] },
], erp: [
  { t: 'Thêm nhân sự và Team', s: `${COUNT.people} người · ${COUNT.teams} Team`, done: true, btn: ['Xem', 'more:people'] },
  { t: 'Đặt người duyệt từng bước', s: 'Đề xuất · Kế toán · CEO · Chi tiền', done: true, btn: ['Xem', 'goto:approve'] },
  { t: 'Bật nhắc duyệt và nhắc lịch', s: 'Trong app · Telegram', done: true, btn: ['Xem', 'goto:auto'] },
  { t: 'Hỏi Copilot câu đầu tiên', s: '"Việc cần tôi"', done: false, btn: ['Hỏi thử', 'ask:Việc cần tôi'] },
] }
function renderGuide() {
  const G = GUIDE[PROD]
  $('#guide').innerHTML = G.map((g, i) => `<li class="${g.done ? 'done' : ''}"><span class="n">${g.done ? icon('check', 'sm') : i + 1}</span><div><b>${g.t}</b><small>${g.s}</small></div><button class="btn sm ${g.done ? '' : 'primary'}" data-act="${g.btn[1]}" data-guide="${i}">${g.btn[0]}</button></li>`).join('')
  const d = G.filter(g => g.done).length; $('#gCount').textContent = `${d}/4`; $('#gBar').style.width = d / 4 * 100 + '%'
}
const HOWTO = { crm: ['Thêm page bán hàng', 'Đổi ngưỡng %CPQC', 'Gắn mã Ads cho người mới', 'Bật báo đơn qua Telegram', 'Xem đơn bị loại'], erp: ['Thêm nhân sự mới', 'Ai duyệt thanh toán', 'Tạo yêu cầu mới', 'Đặt lịch họp', 'Giao task'] }
const renderHowto = () => { $('#howto').innerHTML = HOWTO[PROD].map(q => `<button data-ask="${q} thế nào?">${q}</button>`).join('') }

/* ── Copilot: Workers AI on the page's figures (ai.ts), the rule answers when it is not there ── */
let unread = 0
const collapsed = () => $('#frame').classList.contains('copilot-off')
function setUnread(n) { unread = n; $('#orbCount').textContent = n; $('#orbCount').hidden = !n }
const scrollChat = () => { const b = $('#cpBody'); b.scrollTop = b.scrollHeight }
function alertMsg(a, fresh = true) {
  const label = { bad: 'Cảnh báo', warn: 'Cần xem', act: 'Nhắc việc', ok: 'Xong' }[a.tone]
  const here = (a.p ?? 'crm') === PROD
  $('#msgs').insertAdjacentHTML('beforeend', `<div class="msg bot alert ${fresh ? 'fresh' : ''}" data-for="${a.p ?? 'crm'}"><div class="bubble"><div class="a-top"><span class="chip ${a.tone}">${icon(a.icon, 'xs')}${label}</span><time>${a.time ?? now()}</time></div><h3>${a.title}</h3>${a.body ? `<p>${a.body}</p>` : ''}${a.acts ? `<div class="acts">${a.acts.map(([l, act], i) => `<button class="btn sm ${i ? '' : 'primary'}" data-act="${act}">${l}</button>`).join('')}</div>` : ''}</div></div>`)
  scrollChat()
  if (fresh && here && collapsed()) {
    setUnread(unread + 1)
    const el = document.createElement('div'); el.className = 'toast'
    el.innerHTML = `<span class="cp-mark">${cubeSvg(30)}</span><div><b>${a.title}</b><p>${a.body ?? ''}</p></div>`
    el.onclick = openCopilot; $('#toasts').prepend(el)
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400) }, 6500)
  }
}
function answer(q) {
  const L = ledger(q); if (L) return L
  const f = fold(q), T = totals()
  const left = todoNow().filter(x => !x.done).length
  if (/viec (can|cho)|cho toi|can toi/.test(f)) { const l = todoNow().filter(x => !x.done); return { html: l.length ? `<ul>${l.map(x => `<li><b>${x.t}</b> · ${x.s}</li>`).join('')}</ul>` : 'Không còn việc nào chờ duyệt.', acts: l.length ? [[l[0].btn[0] + ' ' + l[0].t.split(' · ')[0], l[0].btn[1]]] : undefined } }
  if (PROD === 'erp') {
    const m = REQS.filter(mine), cur = AGENDA.find(a => a.now)
    if (/tom tat|tinh hinh|sang nay|hom nay the nao/.test(f)) return { html: `<ul><li><b>${m.length} yêu cầu</b> chờ duyệt${m.length ? ` · gấp nhất ${m[0].due.toLowerCase()}` : ''}</li><li>Hôm nay <b>${AGENDA.length} lịch</b>${cur ? ` · đang diễn ra ${cur.t} ${cur.title}` : ''}</li><li><b>18 task</b> đang mở · 3 chờ duyệt</li><li><b>22 người</b> · 1 thử việc chờ duyệt</li></ul>`, acts: [['Mở Yêu cầu', 'goto:approve'], ['Việc cần tôi', 'ask:Việc cần tôi']] }
    if (/the nao|lam sao|o dau|cach/.test(f)) {
      if (/nhan su|nguoi moi/.test(f)) return { html: 'Mở <b>Nhân sự</b>, bấm thêm người, chọn Team và Leader.', acts: [['Mở Nhân sự', 'more:people']] }
      if (/tao yeu cau|yeu cau moi/.test(f)) return { html: 'Mở <b>Yêu cầu</b>, bấm <b>+ Tạo</b>, chọn loại. Người duyệt từng bước điền sẵn.', acts: [['Mở Yêu cầu', 'goto:approve']] }
      if (/lich|hop/.test(f)) return { html: 'Mở <b>Lịch</b>, chọn giờ, thêm người. Trước giờ họp 15 phút tôi nhắc.', acts: [['Mở Lịch', 'more:calendar']] }
      if (/task|giao viec/.test(f)) return { html: 'Mở <b>Quản lý Task</b>, tạo task, chọn người làm và hạn.', acts: [['Mở Task', 'more:task']] }
      if (/nghi phep|xin nghi|lam bu/.test(f)) return { html: 'Mở <b>Xin nghỉ</b>, bấm <b>Đăng ký nghỉ phép</b>, chọn loại và ngày.', acts: [['Mở Xin nghỉ', 'more:leave']] }
      if (/tai lieu|van ban/.test(f)) return { html: 'Mở <b>Tài liệu</b>, bấm <b>Tạo tài liệu</b>, chọn Văn bản hoặc Google Sheet.', acts: [['Mở Tài liệu', 'more:docs']] }
    }
    if (/nhan su|thu viec/.test(f)) return { html: '<ul><li><b>22</b> người · 3 Team</li><li><b>1</b> thử việc chờ duyệt</li></ul>', acts: [['Mở Nhân sự', 'more:people']] }
    if (/task|giao viec/.test(f)) return { html: '<ul><li><b>18</b> task đang mở</li><li><b>3</b> chờ duyệt</li></ul>', acts: [['Mở Task', 'more:task']] }
    if (/nghi phep|xin nghi|don nghi|lam bu/.test(f)) return { html: '<ul><li><b>3</b> đơn nghỉ chờ duyệt</li><li><b>2</b> đơn làm bù chờ duyệt</li></ul>', acts: [['Mở Xin nghỉ', 'more:leave']] }
    if (/cham cong|bang cong|di muon/.test(f)) return { html: '<ul><li><b>2</b> lần chấm cần duyệt</li><li><b>1</b> thiết bị chờ duyệt</li></ul>', acts: [['Mở Chấm công', 'more:attend']] }
    if (/tai lieu|van ban|bien ban|quy dinh/.test(f)) return { html: '<ul><li><b>13</b> tài liệu · 5 thư mục</li><li><b>3</b> tài liệu sửa hôm nay</li></ul>', acts: [['Mở Tài liệu', 'more:docs']] }
  }
  if (LIVE) { const a = liveAnswer(f, { fmt, tr, pct, rt, T, left }); if (a) return a }
  const person = PEOPLE.find(p => f.includes(fold(p.name))) || PEOPLE.find(p => f.split(/[^a-z0-9]+/).includes(fold(p.name.split(' ').pop())))
  if (/the nao|lam sao|o dau|cach/.test(f)) {
    if (/page/.test(f)) return { html: 'Vào <b>Tự động</b>, dán link page. Đơn từ page đó tự về.', acts: [['Mở Tự động', 'goto:auto']] }
    if (/nguong/.test(f)) return { html: `Ngưỡng đang là <b>${LIMIT}%</b>. Đổi ngay ở luật "%CPQC vượt ngưỡng".`, acts: [['Đổi ngưỡng', 'goto:auto']] }
    if (/nhan su|nguoi moi/.test(f)) return { html: 'Thêm người và điền <b>mã Ads</b>. Đơn và chi phí của mã đó tự về người ấy.', acts: [['Xem nhân sự', 'goto:cost']] }
    if (/duyet|thanh toan/.test(f)) return { html: 'Thanh toán đi 4 chặng: <b>Đề xuất → Kế toán → CEO → Chi tiền</b>. Tới lượt ai, tôi nhắc người đó.', acts: [['Mở Yêu cầu', 'goto:approve']] }
    if (/telegram|zalo|bao don/.test(f)) return { html: 'Mở <b>Đơn hàng</b>, bật kênh ở khung "Tin báo đơn".', acts: [['Mở Đơn hàng', 'goto:orders']] }
    if (/loai|den|trung/.test(f)) return { html: `Hôm nay tự loại <b>${P.rej} đơn</b>. Mỗi đơn có ghi lý do.`, acts: [['Xem đơn', 'goto:orders']] }
  }
  if (person && /vi sao|tai sao|sao|cpqc|chi phi|cao/.test(f)) {
    const v = rt(person.cost, person.sales)
    if (person.stopped) return { html: `<b>${person.name}</b> không có chi phí <b>2 ngày</b>. Tài khoản quảng cáo bị hạn chế từ 07/12.`, acts: [['Nhắn Leader', 'noop']] }
    return { html: `<b>${person.name}</b>: %CPQC <b>${pct(v)}%</b>${v >= LIMIT ? ', vượt ngưỡng 3 ngày. Chi phí tăng 18%, đơn chỉ tăng 4%.' : ', trong ngưỡng.'}`, table: [['', 'Tháng 12'], ['Doanh số', fmt(person.sales)], ['Chi phí QC', fmt(person.cost)]], acts: [['Mở chi phí', 'goto:cost'], ['Nhắn Leader', 'noop']] }
  }
  if (/tom tat|tinh hinh|sang nay|hom nay the nao/.test(f)) return { html: `<ul><li>Doanh số <b>${tr(T.s)}</b>, %CPQC <b>${pct(rt(T.c, T.s))}%</b></li><li><b>${fmt(P.told)}</b> đơn đã báo, <b>${P.rej}</b> tự loại</li><li><b>${left} việc</b> chờ duyệt</li><li>10:30 gặp GiaoNhanh</li></ul>`, acts: [['Việc chờ tôi', 'goto:home']] }
  if (/cpqc|chi phi|quang cao|ads/.test(f)) return { html: `%CPQC theo Team · ngưỡng ${LIMIT}%`, table: [['Team', '%']].concat(TEAMS.map(t => [t.name, t.sales ? pct(rt(t.cost, t.sales)) : '—'])), after: `Cao nhất: <b>${HOT.name}</b>.`, acts: [['Mở chi phí', 'goto:cost'], [`Vì sao ${HOT.name.split(' ').pop()} cao?`, 'ask:Vì sao CPQC của ' + HOT.name + ' cao?']] }
  if (/duyet|yeu cau|thanh toan|trinh ky|cho toi/.test(f)) { const m = REQS.filter(mine); return { html: m.length ? `<ul>${m.map(r => `<li><b>${r.id}</b> · ${r.amount ? tr(r.amount) : 'trình ký'} · ${r.due}</li>`).join('')}</ul>` : 'Không còn yêu cầu nào chờ duyệt.', acts: m.length ? [['Duyệt ' + m[0].id, 'approve:' + m[0].id], ['Xem tất cả', 'goto:approve']] : [] } }
  if (/lich|hop|gap/.test(f)) return { html: `<ul>${AGENDA.map(a => `<li><span class="mono">${a.t}</span> ${a.title}</li>`).join('')}</ul>`, acts: [['Mở Lịch', 'more:calendar']] }
  if (/don|blacklist|den|trung|huy|giao/.test(f)) return { html: `Hôm nay <b>${fmt(P.in)}</b> đơn về, <b>${fmt(P.told)}</b> đã báo, <b>${fmt(P.done)}</b> đã giao, <b>${P.rej}</b> tự loại.`, acts: [['Mở Đơn hàng', 'goto:orders']] }
  if (/top|xep hang|doanh so|gioi nhat/.test(f)) return { html: 'Top doanh số tháng 12', table: [['#', 'Nhân sự', 'Doanh số']].concat([...PEOPLE].sort((a, b) => b.sales - a.sales).slice(0, 3).map((p, i) => [String(i + 1), p.name, tr(p.sales)])) }
  if (/ket noi|token|loi|api|dong bo/.test(f)) return { html: '<ul><li>Facebook: 42 tài khoản · <b>1 token hết hạn sau 3 ngày</b></li><li>Google: 6 tài khoản · ổn</li><li>Page bán hàng: ổn</li></ul>', acts: [['Đồng bộ ngay', 'sync']] }
  if (/chao|hello|xin chao/.test(f)) return { html: 'Chào anh Nam.' }
  return PROD === 'erp' ? { html: 'Tôi chưa rõ câu này.', acts: [['Tóm tắt hôm nay', 'ask:Tóm tắt hôm nay'], ['Yêu cầu chờ duyệt', 'ask:Yêu cầu chờ duyệt'], ['Lịch hôm nay', 'ask:Lịch hôm nay']] }
    : { html: 'Tôi chưa rõ câu này.', acts: [['Tóm tắt hôm nay', 'ask:Tóm tắt hôm nay'], ['%CPQC ra sao?', 'ask:%CPQC ra sao?'], ['Đơn hôm nay', 'ask:Đơn hôm nay']] }
}
const screenName = () => $('.nav [aria-current]')?.textContent?.trim() || 'Tổng quan'
/** What the model may know of THN ERP (sample data: the same rows the Yêu cầu tab and the calendar show). */
const erpFacts = () => [`Yêu cầu: ${REQS.map(r => `${r.id} ${r.title}, ${r.amount ? fmt(r.amount) + ' đ' : 'trình ký'}, ${r.due}, đang ở bước ${flat(r)[r.step] ?? 'hoàn tất'}`).join(' ; ')}`,
  `Lịch hôm nay: ${AGENDA.map(a => `${a.t} ${a.title} (${a.who})`).join(' ; ')}`, `Nhân sự: ${COUNT.people} người, ${COUNT.teams} Team, 1 thử việc chờ duyệt.`+' Task: 18 đang mở, 3 chờ duyệt.']
/** The model's answer with the buttons the rule answer would have offered; the rule answer alone when the model fails. */
async function smart(q) {
  const rule = answer(q), text = await aiAsk(q, { screen: screenName(), todo: todoNow().filter(x => !x.done), product: PROD, erp: PROD === 'erp' ? erpFacts() : [] })
  if (!text) return rule
  const unsure = /chưa rõ câu này/.test(rule.html)
  return { html: aiHtml(text), acts: unsure ? undefined : rule.acts }
}
function say(q) {
  if (!GUIDE[PROD][3].done) { GUIDE[PROD][3].done = true; renderGuide() }
  // On Tổng quan with the side Copilot folded, the answer shows under the page's own ask box.
  if ($('#v-home').classList.contains('on') && collapsed() && !inApp()) return HOME.ask(q)
  openCopilot()
  const box = $('#msgs'); box.insertAdjacentHTML('beforeend', `<div class="msg me" data-for="${PROD}">${q.replace(/</g, '&lt;')}</div>`)
  const t = document.createElement('div'); t.className = 'msg bot'; t.dataset.for = PROD; t.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>'; box.append(t); scrollChat()
  smart(q).then(a => {
    const table = a.table ? `<table class="mini"><thead><tr>${a.table[0].map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${a.table.slice(1).map(r => `<tr>${r.map((c, i) => `<td class="${i ? 'r num' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : ''
    t.innerHTML = `<div class="bubble">${a.html}${table}${a.after ? `<div style="margin-top:7px">${a.after}</div>` : ''}</div>${a.acts?.length ? `<div class="acts">${a.acts.map(([l, act], i) => `<button class="btn sm ${i ? '' : 'primary'}" data-act="${act}">${l}</button>`).join('')}</div>` : ''}`
    scrollChat()
  })
}
function openCopilot() { $('#frame').classList.remove('copilot-off'); setUnread(0); setTimeout(scrollChat, 50) }
const CHIPS = { crm: ['Tóm tắt hôm nay', ...LEDGER_CHIPS, '%CPQC ra sao?', 'Việc chờ tôi', 'Đơn hôm nay', 'Kết nối'], erp: ['Tóm tắt hôm nay', 'Việc chờ tôi', 'Yêu cầu chờ duyệt', 'Lịch hôm nay', 'Task ra sao?'] }
const renderChips = () => { $('#chips').innerHTML = CHIPS[PROD].map(c => `<button type="button" data-ask="${c}">${c}</button>`).join('') }

/* ── Navigation, actions, tour ─────────────────────────────── */
$('.centre').append(MORE_HOST)
MORE.onLauncher = on => { $('#moreBtn').setAttribute('aria-expanded', String(on)); on ? opened('launcher', () => MORE.launcher(false)) : closed('launcher') }
const inApp = () => ['legacy-on', 'more-on'].some(c => $('#frame').classList.contains(c))
// "Mở rộng": the first press opens Bệ phóng (and its launch board when no screen is open yet); the next ones fold and unfold the board.
function more() {
  closeAll('launcher'); const fr = $('#frame')
  if (fr.classList.contains('more-on')) return MORE.launcher(!MORE.launching)
  fr.classList.remove('legacy-on', 'home-on'); fr.classList.add('more-on')
  $$('.nav button').forEach(b => b.removeAttribute('aria-current')); $('#moreBtn').setAttribute('aria-current', 'page')
  if (!MORE.tabs) MORE.launcher(true)
}
let autoHid = false, homeHid = false // Copilot opens only when asked for
function legacy(url) {
  closeAll()
  if (!$('#frame').classList.contains('legacy-on')) autoHid = !collapsed()
  $('#frame').classList.remove('more-on'); $('#frame').classList.add('legacy-on', 'copilot-off'); MORE.launcher(false)
  $$('.nav button').forEach(b => b.removeAttribute('aria-current'))
  if (url) window.__thnGo(url)
}
/** Opens a screen of "Mở rộng" (of either product). */
function openMore(id) {
  closeAll()
  const fr = $('#frame'); fr.classList.remove('legacy-on', 'home-on'); fr.classList.add('more-on')
  $$('.nav button').forEach(b => b.removeAttribute('aria-current')); $('#moreBtn').setAttribute('aria-current', 'page')
  MORE.launcher(false); MORE.show(id)
}
/** Puts a product on screen: its tabs, map, flows, guide and Copilot chips; `view` is the screen it opens at. */
function setProduct(p, view = 'home') {
  PROD = p; try { sessionStorage.setItem('thn-prod', p) } catch { /* private mode */ }
  const app = $('.app'), name = p === 'erp' ? 'ERP' : 'CRM'
  app.classList.toggle('p-erp', p === 'erp'); app.classList.toggle('p-crm', p === 'crm')
  $('#psNow').textContent = name; $('#psBtn').setAttribute('aria-label', `THN ${name}. Chuyển sản phẩm`)
  $$('#psMenu [data-prod]').forEach(a => { const cur = a.dataset.prod === p; a.classList.toggle('cur', cur); cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') })
  if (!LIVE) { const li = $$('#stream li').find(l => !l.dataset.for || l.dataset.for === p); if (li) $('#liveTx').textContent = li.lastChild.textContent.replace(/\.$/, '') }
  MORE.product(p); HOME.product(); renderRules(); renderGuide(); renderHowto(); renderChips(); renderTodo()
  if (view) go(view)
}
MORE.onNeed = p => setProduct(p, '')
function go(view) {
  closeAll()
  if (VIEW_PROD[view] && VIEW_PROD[view] !== PROD) return setProduct(VIEW_PROD[view], view)
  if ($('#frame').classList.contains('legacy-on') && autoHid) openCopilot()
  $('#frame').classList.remove('legacy-on', 'more-on'); if (MORE.launching) MORE.launcher(false)
  // Tổng quan folds both side columns; leaving it brings the Copilot back unless the user had folded it before.
  const fr = $('#frame'), wasHome = fr.classList.contains('home-on'); fr.classList.toggle('home-on', view === 'home')
  if (view === 'home' && !wasHome) { homeHid = !collapsed(); fr.classList.add('copilot-off') } else if (view !== 'home' && wasHome && homeHid) openCopilot()
  $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view))
  $$('.nav button').forEach(b => b.dataset.view === view ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'))
  $('#main').scrollTop = 0
  if (view === 'cost') renderBars()
}
ROOT.addEventListener('click', e => {
  if (e.target.closest('#moreBtn')) return more()
  const el = e.target.closest('[data-act],[data-ask],[data-view],[data-rule],[data-rqf],[data-team],.chan button')
  if (!el) return
  if (el.matches('.chan button')) return el.setAttribute('aria-pressed', el.getAttribute('aria-pressed') !== 'true')
  if (el.dataset.rqf) { rqF = el.dataset.rqf; $$('#rqSeg button').forEach(b => b.setAttribute('aria-pressed', b === el)); return renderReqs() }
  if (el.dataset.team) { teamF = el.dataset.team; $$('#teamSeg button').forEach(b => b.setAttribute('aria-pressed', b === el)); return renderPeople() }
  if (el.dataset.view) return go(el.dataset.view)
  if (el.dataset.ask) return say(el.dataset.ask)
  const act = el.dataset.act, i = act.indexOf(':'), kind = i < 0 ? act : act.slice(0, i), arg = i < 0 ? '' : act.slice(i + 1)
  if (kind === 'goto') go(arg); else if (kind === 'more') openMore(arg); else if (kind === 'ask') say(arg); else if (kind === 'approve') approve(arg); else if (kind === 'sync') { go('cost'); sync() }
})
/* ── Opening the source of a figure ──
   A linked figure in a Copilot answer names a source; sources.ts knows which screen holds it and sends 'thn:open'.
   The shell opens that screen, marks the records the figure was counted from, and keeps a way back to the answer.
   A screen marks a record exactly with data-rec="<key>". Until every screen does, the record is found by its key in
   the text: the smallest element that holds the key, widened to the repeated item it sits in (a row, card or tile
   that has siblings of the same kind; never an action button), so no screen needs its own rule here. */
const REF_CSS = '.ref-hit{background:var(--t-cobalt-wash,#E9EEFF)!important;box-shadow:inset 3px 0 0 var(--t-cobalt,#1F3FD8);animation:ref-in 1.4s cubic-bezier(.16,1,.3,1)}@keyframes ref-in{0%{background:#C9D5FF}}@media (prefers-reduced-motion:reduce){.ref-hit{animation:none}}'
for (const r of [ROOT, MORE.root]) r.append(Object.assign(document.createElement('style'), { textContent: REF_CSS }))
const BACK = Object.assign(document.createElement('button'), { type: 'button', className: 'ref-back', hidden: true, innerHTML: '<svg class="i sm"><use href="#i-arrow"/></svg><span>Về câu trả lời</span>' })
$('.centre').append(BACK)
const INLINE = /^(SPAN|B|I|EM|SMALL|STRONG|SVG|USE|TD|TH)$/
function itemOf(el, box) {
  for (let e = el; e && e !== box; e = e.parentElement) {
    const p = e.parentElement
    if (!INLINE.test(e.tagName) && !e.matches('.btn') && p && [...p.children].some(c => c !== e && c.tagName === e.tagName && c.className.split(' ')[0] === e.className.split(' ')[0])) return e
  }
  return null
}
function markRefs(box, keys) {
  for (const r of [ROOT, MORE.root]) r.querySelectorAll('.ref-hit').forEach(x => x.classList.remove('ref-hit'))
  if (!box || !keys?.length) return
  const found = new Set()
  for (const k of keys) {
    const exact = box.querySelectorAll(`[data-rec="${CSS.escape(k)}"]`)
    if (exact.length) { exact.forEach(e => found.add(e)); continue }
    for (const e of box.querySelectorAll('*')) if (e.offsetParent && e.textContent.includes(k) && ![...e.children].some(c => c.textContent.includes(k))) { const it = itemOf(e, box); if (it) found.add(it) }
  }
  const hits = [...found].filter(e => ![...found].some(o => o !== e && e.contains(o)))
  hits.forEach(e => e.classList.add('ref-hit')); hits[0]?.scrollIntoView({ block: 'center' })
}
window.addEventListener('thn:open', e => {
  const { screen, product, keys, scope } = e.detail, [kind, id] = screen.split(':')
  if (product && product !== PROD) return
  kind === 'more' ? openMore(id) : go(id)
  // The citation says where the screen should stand (its Team, its filter, the row to open); the screen knows how.
  if (scope && kind === 'more') MORE.focus(id, scope)
  BACK.hidden = false
  // Screens draw as they open; one more pass after a moment catches a screen that fills itself in later.
  const mark = () => markRefs(kind === 'more' ? MORE.root.querySelector('#p-' + id) : $('#v-' + id), keys)
  mark(); setTimeout(() => { if (!(kind === 'more' ? MORE.root : ROOT).querySelector('.ref-hit')) mark() }, 200)
})
BACK.onclick = () => { BACK.hidden = true; go('home'); const f = HOME.from; if (f?.isConnected) { f.scrollIntoView({ block: 'center' }); f.focus({ preventScroll: true }) } }
$('.nav').addEventListener('click', () => { BACK.hidden = true })
$('#askForm').addEventListener('submit', e => { e.preventDefault(); const v = $('#askInput').value.trim(); if (v) { $('#askInput').value = ''; say(v) } })
$('#cmdInput').addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.value.trim()) { say(e.target.value.trim()); e.target.value = '' } })
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); $('#cmdInput').focus() } })
$('#hideCp').onclick = () => $('#frame').classList.add('copilot-off')
$('#orb').onclick = openCopilot
$('#syncBtn').onclick = sync
$('#kiemBtn').addEventListener('click', e => { const b = e.currentTarget as HTMLElement; b.classList.add('busy'); setTimeout(() => b.classList.remove('busy'), 1200) })
$('#fakeOrder').onclick = arrive
if ($('#teamSeg')) $('#teamSeg').innerHTML = `<button aria-pressed="true" data-team="all">Tất cả</button>` + TEAMS.map(t => `<button aria-pressed="false" data-team="${t.id}">${t.name}</button>`).join('')

const TOURS = { crm: [['home', 'Tổng quan: chỉ những việc cần quyết', null], ['orders', 'Đơn về → lọc → gán người → báo đơn', arrive], ['cost', 'Chi phí tự đọc từ Facebook, Google', sync], ['auto', 'Thêm luật tự động bằng 2 lựa chọn', null], ['home', 'Copilot báo trước khi có chuyện', () => say('Tóm tắt hôm nay')]],
  erp: [['home', 'Tổng quan: chỉ những việc cần quyết', null], ['approve', 'Duyệt một chạm, tự chuyển bước', null], ['auto', 'Thêm luật tự động bằng 2 lựa chọn', null], ['home', 'Copilot nhắc trước khi tới hạn', () => say('Tóm tắt hôm nay')]] }
let TOUR = TOURS.erp
let tourT = null
function tour(i = 0) {
  if (!i) TOUR = TOURS[PROD]
  clearTimeout(tourT); if (i >= TOUR.length) return $('#tour').classList.remove('on')
  const [v, text, run] = TOUR[i]; go(v); $('#tour').classList.add('on'); $('#tourText').textContent = `${i + 1}/${TOUR.length} · ${text}`
  if (run) setTimeout(run, 700); tourT = setTimeout(() => tour(i + 1), 8000)
}
$('#tourBtn').onclick = () => tour(0)
$('#tourStop').onclick = () => { clearTimeout(tourT); $('#tour').classList.remove('on') }

/* ── Start ─────────────────────────────────────────────────── */
// Tổng quan is home.ts: the flow map and its ask box, fed by the numbers above.
const HOME = mountHome({ root: ROOT, $, icon, fmt, pct, rt, fold, P, RULES, PEOPLE, answer, smart, renderTodo, limit: () => LIMIT,
  // A question the figures do not answer goes to the model, with what this page knows.
  ai: q => aiAsk(q, { screen: 'Tổng quan', todo: todoNow().filter(x => !x.done), product: PROD, erp: PROD === 'erp' ? erpFacts() : [] }), done: () => done, flows, product: () => PROD,
  get TODO() { return todoNow() }, erp: { reqs: () => REQS, mine, flat, agenda: AGENDA } })
mountGon({ root: ROOT, $, $$, openCopilot, fmt, done: () => done })
mountCost(ROOT); renderPeople(); renderBars(); renderTodo(); renderReqs(); renderOrders(); pipeNums(); renderGuide(); odo($('#tDone'), fmt(done))
bao('Đơn mới · 690.000 đ', rn('Viên Uống Collagen C+<br>Hoàng Gia Huy · LadiPage · #12840')); $('#bao li').classList.remove('fresh')
alertMsg({ tone: 'bad', icon: 'alert', title: HOT.name + ' · %CPQC ' + HOTP + '%', body: 'Vượt ngưỡng 3 ngày liền', time: '10:30', acts: [['Xem', 'goto:cost'], ['Vì sao?', 'ask:Vì sao CPQC của ' + HOT.name + ' cao?']] }, false)
alertMsg({ p: 'erp', tone: 'act', icon: 'doc', title: '2 đề nghị thanh toán', body: '209 triệu · gấp nhất hạn ngày mai', time: '10:05', acts: [['Duyệt YC-0205', 'approve:YC-0205'], ['Xem tất cả', 'goto:approve']] }, false)
alertMsg({ p: 'erp', tone: 'act', icon: 'cal', title: '10:30 · Gặp đối tác GiaoNhanh', body: 'Online · đang diễn ra', time: '10:15' }, false)
const STAGED = false
if (STAGED) { setInterval(arrive, 7000); setInterval(deliver, 11000); setInterval(sync, 24000) }
;[{ tone: 'warn', icon: 'link', title: 'Token Facebook Thái Lan hết hạn sau 3 ngày', body: '8 tài khoản đang dùng token này', acts: [['Kiểm tra', 'ask:Kết nối']] },
  { tone: 'bad', icon: 'alert', title: 'Tạ Quỳnh Anh ngừng chạy quảng cáo', body: 'Không có chi phí 2 ngày', acts: [['Vì sao?', 'ask:Vì sao Tạ Quỳnh Anh không có chi phí?']] },
  { p: 'erp', tone: 'act', icon: 'cal', title: 'Lịch mới · 14:00 Duyệt mẫu quảng cáo', body: 'Team Thái Lan', acts: [['Nhận lời', 'noop']] },
].forEach((a, i) => STAGED && setTimeout(() => { mm += 1; alertMsg(a) }, 16000 + i * 24000))

// The app's own links (ERP to CRM) and a page opened straight at an inner route show the app in the centre.
window.addEventListener('thn:go', () => legacy())
// Product switcher: the name at the top left opens it; THN ERP and THN CRM are this page, THN Kho is its own page at /kho/.
// While the menu is open the top bar rises above the launch board of "Mở rộng", which would otherwise cover the menu.
const psOpen = on => { $('#psMenu').hidden = !on; $('#psBtn').setAttribute('aria-expanded', String(on)); $('.top').classList.toggle('ps-on', on); on ? opened('ps', () => psOpen(false)) : closed('ps') }
$('#psBtn').addEventListener('click', () => psOpen($('#psMenu').hidden))
$$('#psMenu [data-prod]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); psOpen(false); a.dataset.prod === PROD ? go('home') : setProduct(a.dataset.prod) }))
$('#psKho').addEventListener('click', () => psOpen(false))
document.addEventListener('pointerdown', e => { if (!$('#psMenu').hidden && !e.composedPath().includes($('#ps'))) psOpen(false) })
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#psMenu').hidden) { psOpen(false); $('#psBtn').focus() } })
if (window.location.protocol === 'file:') $('#psKho').remove() // the single file opened from disk has no /kho/ beside it
setProduct(PROD, '')
if (window.__thnLoc().pathname !== '/' || window.__thnLoc().search) legacy()
// Mockup of Agent canh chi phí (VITE_AGENT): open straight on that screen.
if (import.meta.env?.VITE_AGENT) { setProduct('crm', ''); openMore('agent') }

// Menu mockup (VITE_NAV3): Copilot box opens screens, icon rail on the left (nav3.ts).
if (import.meta.env?.VITE_NAV3) import('./nav3').then(m => m.mountNav3({ ROOT, go, openMore, say }))
// Menu: one door per screen, "?" for Hướng dẫn, screens opened from the Copilot box (nav4.ts; approved 15/12).
if (!import.meta.env?.VITE_NAV2 && !import.meta.env?.VITE_NAV3) mountNav4({ ROOT, go, openMore, say })
// Phone layout under 760px (mobile.ts; mockup approved 15/12): bottom bar drawn from the top bar, one column.
mountMobile({ ROOT, MORE_ROOT: MORE_HOST.shadowRoot!, openCopilot })
// Menu mockup (VITE_NAV2): each product shows its 5-6 most used screens on the top bar, the rest under "Thêm"; no screen
// has two doors; Hướng dẫn becomes the "?" button.
if (import.meta.env?.VITE_NAV2) {
  const b = (attr, label, prod = '') => `<button ${attr}${prod ? ` data-for="${prod}"` : ''}>${label}</button>`
  $('.nav').innerHTML = [b('data-view="home" aria-current="page"', 'Tổng quan'),
    b('data-act="more:requests"', 'Yêu cầu', 'erp'), b('data-act="more:people"', 'Nhân sự', 'erp'), b('data-act="more:attend"', 'Chấm công', 'erp'), b('data-act="more:task"', 'Task', 'erp'),
    b('data-act="more:orders"', 'Đơn hàng', 'crm'), b('data-view="cost"', 'Chi phí', 'crm'), b('data-act="more:ads"', 'Quảng cáo', 'crm'), b('data-act="more:connect"', 'Kết nối', 'crm'),
    b('data-view="auto"', 'Tự động'), '<button id="moreBtn" aria-expanded="false">Thêm <svg class="i xs"><use href="#i-chev"/></svg></button>'].join('')
  $('.av').insertAdjacentHTML('beforebegin', '<button class="help-q" data-view="guide" title="Hướng dẫn" aria-label="Hướng dẫn">?</button>')
  const st = document.createElement('style')
  st.textContent = '.help-q{width:30px;height:30px;border-radius:50%;border:1px solid var(--t-line,#d9dee7);background:none;color:var(--t-ink-3);font-weight:600;flex:none;cursor:pointer}.help-q:hover{color:var(--t-ink);background:var(--t-sunk)}'
  document.head.append(st)
  // "Thêm" always opens (or closes) the list of the other screens, also when a screen of it is already open.
  ROOT.addEventListener('click', e => {
    if (!e.target.closest('#moreBtn')) return
    e.stopImmediatePropagation()
    const fr = $('#frame'), on = fr.classList.contains('more-on') && MORE.launching
    if (!fr.classList.contains('more-on')) { fr.classList.remove('legacy-on', 'home-on'); fr.classList.add('more-on') }
    $$('.nav button').forEach(x => x.removeAttribute('aria-current')); $('#moreBtn').setAttribute('aria-current', 'page')
    MORE.launcher(!on)
  }, true)
  // A screen opened from the top bar lights its own button, not "Thêm".
  ROOT.addEventListener('click', e => {
    const el = e.target.closest('.nav [data-act^="more:"]'); if (!el) return
    setTimeout(() => { $$('.nav button').forEach(x => x.removeAttribute('aria-current')); el.setAttribute('aria-current', 'page') })
  })
}
