/* Invented company data, rule-based answers and small helpers shared by both mockups. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const fmt = n => Math.round(n).toLocaleString('vi-VN')
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' triệu'
const pct = n => n.toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[rnd(0, a.length - 1)]
const pad = n => String(n).padStart(2, '0')
const clock = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`
const HOUR = new Date().getHours()
const at = (dh, m) => `${pad(Math.min(22, Math.max(8, HOUR + dh)))}:${pad(m)}`
const DAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']
let LIMIT = 30

const TEAMS = [
  { id: 'vn1', name: 'Việt Nam 1', leader: 'Nguyễn Đức Long', sales: 215566296, cost: 56847075, orders: 434 },
  { id: 'vn2', name: 'Việt Nam 2', leader: 'Bùi Thanh Tâm', sales: 153848875, cost: 35850686, orders: 310 },
  { id: 'th', name: 'Thái Lan', leader: 'Trịnh Văn Khoa', sales: 222103644, cost: 59062457, orders: 200 },
  { id: 'my', name: 'Malaysia', leader: 'Phan Hải Yến', sales: 176589530, cost: 45293958, orders: 139 },
]
const PEOPLE = [
  ['Hoàng Gia Huy', 'vn1', 60843659, 19188454, [26, 28, 30, 33, 31, 34, 35, 33, 32]],
  ['Đặng Quốc Bảo', 'vn1', 62417025, 16722468], ['Võ Thị Mai', 'vn1', 54246321, 13096786], ['Nguyễn Đức Long', 'vn1', 34504291, 6879367],
  ['Ngô Phương Linh', 'vn2', 88110400, 19310200], ['Đỗ Khánh Vy', 'vn2', 65738475, 16540486],
  ['Lý Bảo Ngọc', 'th', 121400200, 33960900], ['Mai Anh Tuấn', 'th', 100703444, 25101557],
  ['Cao Minh Đức', 'my', 112120400, 29290100], ['Tạ Quỳnh Anh', 'my', 64469130, 16003858, [27, 26, 28, 27, 26, 28, 27, 0, 0]],
].map(([name, team, sales, cost, days]) => {
  const base = cost / sales * 100
  return { name, team, sales, cost, stopped: name === 'Tạ Quỳnh Anh', days: days ?? Array.from({ length: 9 }, (_, i) => Math.round(base + Math.sin(i * 1.7 + sales % 7) * 2.2)) }
})
const PRODUCTS = [['Viên Uống Collagen C+', 690000], ['Trà Thảo Mộc T7', 450000], ['Serum Sáng Da A1', 459000], ['Kem Chống Nắng S50', 329000], ['Máy Massage Cổ M3', 1290000], ['Combo 2 hộp Trà T7', 850000]]
const SOURCES = ['LadiPage', 'Webcake', 'POS']
const teamOf = id => TEAMS.find(t => t.id === id)
const ratio = x => x.cost / x.sales * 100
const tone = p => p >= LIMIT + 2 ? 'bad' : p >= LIMIT ? 'warn' : 'ok'
const totals = () => TEAMS.reduce((a, t) => ({ s: a.s + t.sales, c: a.c + t.cost, o: a.o + t.orders }), { s: 0, c: 0, o: 0 })
const HUY = PEOPLE[0]
let REQS = [
  { id: 'YC-0205', title: 'Quảng cáo Facebook tuần 2', who: 'Nguyễn Đức Long · Việt Nam 1', amount: 185000000, due: 'Hạn ngày mai', next: 'Thủ quỹ chi' },
  { id: 'YC-0211', title: 'Thuê KOC review sản phẩm', who: 'Phan Hải Yến · Malaysia', amount: 24000000, due: 'Còn 2 ngày', next: 'Thủ quỹ chi' },
  { id: 'YC-0212', title: 'Hợp đồng thuê văn phòng 2027', who: 'Lê Thu Hà · Nhân sự', amount: 0, due: 'Còn 3 ngày', next: 'Lưu trữ' },
]
const AGENDA = [
  { t: at(-2, 0), title: 'Giao ban đầu tuần', who: 'Phòng họp lớn · 6 người' },
  { t: at(0, 30), title: 'Gặp đối tác GiaoNhanh', who: 'Online', now: true },
  { t: at(3, 0), title: 'Duyệt mẫu quảng cáo tháng 1', who: 'Team Thái Lan', fresh: true },
  { t: at(5, 30), title: 'Chốt bảng công tuần', who: 'Lê Thu Hà' },
]
const STATS = { in: 1086, rej: 3, done: 682 }

/** Rolling digits: each digit is a 0–9 column that slides to its value. */
function odo(el, text) {
  if (!el) return
  const cs = [...String(text)]
  if (el.childElementCount !== cs.length || cs.some((c, i) => /\d/.test(c) !== el.children[i].classList.contains('d')))
    el.innerHTML = cs.map(c => /\d/.test(c) ? `<span class="d"><span>${[...'0123456789'].map(d => `<i>${d}</i>`).join('')}</span></span>` : `<span class="s">${c}</span>`).join('')
  cs.forEach((c, i) => { const k = el.children[i]; if (/\d/.test(c)) requestAnimationFrame(() => (k.firstChild.style.transform = `translateY(-${c * 1.2}em)`)); else k.textContent = c })
}
/** Press and hold to confirm: a fill runs across the button, release early cancels. */
function holdify(btn, done, ms = 850) {
  let t = 0
  const start = e => { if (btn.classList.contains('held')) return; e.preventDefault(); btn.style.setProperty('--hold', ms + 'ms'); btn.classList.add('holding'); t = setTimeout(() => { btn.classList.remove('holding'); btn.classList.add('held'); done(btn) }, ms) }
  const stop = () => { clearTimeout(t); btn.classList.remove('holding') }
  btn.addEventListener('pointerdown', start); ['pointerup', 'pointerleave', 'pointercancel'].forEach(v => btn.addEventListener(v, stop))
  btn.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) start(e) }); btn.addEventListener('keyup', stop)
}
function burst(x, y, colors, n = 28) {
  for (let i = 0; i < n; i++) {
    const s = document.createElement('i'); s.className = 'cf'; s.style.background = pick(colors); s.style.left = x + 'px'; s.style.top = y + 'px'; document.body.append(s)
    const a = Math.random() * Math.PI * 2, d = 50 + Math.random() * 110
    s.animate([{ transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d + 50}px) rotate(${rnd(180, 720)}deg)`, opacity: 0 }], { duration: 900 + Math.random() * 600, easing: 'cubic-bezier(.2,.8,.3,1)' }).onfinish = () => s.remove()
  }
}
/** Endless horizontal tape; new items enter just past the right edge. */
function Ticker(track, speed = 42) {
  let off = 0, last = performance.now()
  const step = now => {
    off -= speed * Math.min(.05, (now - last) / 1000); last = now
    const f = track.firstElementChild; if (f && -off > f.offsetWidth) { off += f.offsetWidth; track.append(f) }
    track.style.transform = `translate3d(${off}px,0,0)`; requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
  return {
    add(html) {
      const s = document.createElement('span'); s.className = 'tk'; s.innerHTML = html
      let w = off, ref = null; for (const c of track.children) { w += c.offsetWidth; if (w > track.parentElement.offsetWidth) { ref = c.nextSibling; break } }
      track.insertBefore(s, ref); s.animate([{ opacity: 0 }, { opacity: 1 }], 600)
      while (track.childElementCount > 26) track.lastElementChild.remove()
    },
  }
}
function newOrder() {
  const [prod, val] = pick(PRODUCTS), p = pick(PEOPLE.filter(x => !x.stopped)), r = Math.random()
  return { id: 12840 + ++STATS.in - 1086, prod, val, who: p.name, team: p.team, src: pick(SOURCES), bad: r < .16 ? (r < .08 ? 'trùng đơn' : 'số trong danh sách đen') : null }
}
function addOrder(o) {
  if (o.bad) { STATS.rej++; return }
  const t = teamOf(o.team), p = PEOPLE.find(x => x.name === o.who)
  t.sales += o.val; t.orders += 1; p.sales += o.val
}

/** Nova's answers: rules over the data above. */
function answer(q) {
  const f = fold(q), T = totals()
  const person = PEOPLE.find(p => f.includes(fold(p.name))) || PEOPLE.find(p => f.split(/[^a-z0-9]+/).includes(fold(p.name.split(' ').pop())))
  if (person && /vi sao|tai sao|sao|cpqc|cao|chi phi/.test(f)) {
    if (person.stopped) return { html: `<strong>${person.name}</strong> không có chi phí 2 ngày. Tài khoản quảng cáo bị hạn chế từ hôm kia.`, acts: [['Nhắn Leader', 'noop']] }
    const v = ratio(person)
    return { html: `<strong>${person.name}</strong>: %CPQC <strong>${pct(v)}%</strong>${v >= LIMIT ? ', vượt ngưỡng 3 ngày. Chi phí tăng 18%, đơn chỉ tăng 4%.' : ', trong ngưỡng.'}<table><tr><td>Doanh số</td><td>${fmt(person.sales)}</td></tr><tr><td>Chi phí QC</td><td>${fmt(person.cost)}</td></tr></table>`, acts: [['Nhắn Leader', 'noop']] }
  }
  if (/tom tat|tinh hinh|hom nay the nao|bao cao nhanh/.test(f)) return { html: `<ul><li>Doanh số tháng <strong>${tr(T.s)}</strong></li><li>%CPQC <strong>${pct(T.c / T.s * 100)}%</strong>, ngưỡng ${LIMIT}%</li><li><strong>${REQS.length}</strong> việc chờ anh duyệt</li><li>${STATS.rej} đơn tự loại hôm nay</li></ul>`, acts: [['Việc chờ tôi', 'ask:Việc chờ tôi']] }
  if (/cpqc|chi phi|quang cao|ads/.test(f)) return { html: `%CPQC theo Team<table>${TEAMS.map(t => `<tr><td>${t.name}</td><td>${pct(ratio(t))}%</td></tr>`).join('')}</table>`, acts: [['Vì sao Huy cao?', 'ask:Vì sao Huy cao?']] }
  if (/duyet|cho toi|yeu cau|thanh toan|viec/.test(f)) return { html: REQS.length ? `<ul>${REQS.map(r => `<li><strong>${r.id}</strong> · ${r.amount ? tr(r.amount) : 'trình ký'} · ${r.due}</li>`).join('')}</ul>` : 'Không còn việc nào chờ anh.', acts: REQS.length ? [['Tới chỗ duyệt', 'goto:desk']] : [] }
  if (/lich|hop|gap/.test(f)) return { html: `<ul>${AGENDA.map(a => `<li>${a.t} · ${a.title}</li>`).join('')}</ul>` }
  if (/don|trung|den|huy|giao/.test(f)) return { html: `Tháng này <strong>${fmt(T.o)}</strong> đơn. Hôm nay tự loại <strong>${STATS.rej}</strong> đơn trùng hoặc số đen, mỗi đơn có ghi lý do.` }
  if (/top|xep hang|gioi nhat|doanh so/.test(f)) return { html: `Top doanh số tháng 12<table>${[...PEOPLE].sort((a, b) => b.sales - a.sales).slice(0, 3).map((p, i) => `<tr><td>${i + 1}. ${p.name}</td><td>${tr(p.sales)}</td></tr>`).join('')}</table>` }
  if (/ket noi|token|api|loi/.test(f)) return { html: 'Facebook 42 tài khoản, <strong>1 token hết hạn sau 3 ngày</strong>. Google 6 tài khoản ổn. Page bán hàng ổn.' }
  if (/chao|hello|hi\b/.test(f)) return { html: 'Chào anh Nam. Em đang trực đây.' }
  if (/ten|la ai|ban la/.test(f)) return { html: 'Em là Nova, trợ lý của THN. Em đọc số trong hệ thống và báo anh khi có chuyện.' }
  return { html: 'Em chưa hiểu câu này. Anh thử một gợi ý bên dưới nhé.' }
}
const CHIPS = ['Tóm tắt hôm nay', '%CPQC ra sao?', 'Việc chờ tôi', 'Lịch hôm nay', 'Top doanh số', 'Kết nối']
