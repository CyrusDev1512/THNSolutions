// @ts-nocheck
// Agent canh chi phí (CRM): every hour it reads each person's ads cost, orders and sales of today, compares them with the
// same hour over the last 7 days, and when %CPQC goes past the rules it digs for the cause on its own (which account
// jumped, whether orders fell, which landing page went quiet) and proposes a task for the Team's Leader. It only reads:
// ads are never touched; the task waits for someone to approve it. On the Worker (LIVE) it runs on the real figures;
// off it, on the sample Teams below. Mockup only for now (VITE_AGENT): approving writes nothing.
import css from './agent.css?inline'
import { LIVE } from './source'
import { DEMO } from './names'

const P = {
  bolt: 'M13 3 5 13h6l-1 8 8-10h-6l1-8z',
  play: 'M8 5v14l11-7z',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6 6 18',
  up: 'M12 19V5M6 11l6-6 6 6',
  down: 'M12 5v14M6 13l6 6 6-6',
  acc: 'M4 7h16v11H4zM4 11h16M8 15h3',
  cart: 'M4 5h2l2 10h10l2-7H7M10 19.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1zM17 19.5a.5.5 0 1 0 0-1 .5.5 0 0 0 0 1z',
  page: 'M5 4h14v16H5zM5 8h14M8 12h8M8 15h5',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  lock: 'M7 11V8a5 5 0 0 1 10 0v3M5 11h14v9H5z',
  task: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  chev: 'M9 6l6 6-6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
}
const ic = (k, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
const pc = n => n.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%'
const xx = n => '×' + n.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
const dd = d => `${d.slice(8, 10)}/${d.slice(5, 7)}`
const ini = n => { const w = n.trim().split(/\s+/); return w.length > 1 ? w[0][0] + w[w.length - 1][0] : w[0][0] }

/* ── The figures the agent reads: { day, hour, teams, people, acc, days:[pid,d,n,v,c], accDays:[acc,d,c], pages } ── */
function fromLive() {
  const at = new Date(new Date(LIVE.synced_at).getTime() + 7 * 3600e3).toISOString()
  const real = p => !String(p.uuid).startsWith('unk:') && !/^Chưa/.test(p.name ?? '')
  return {
    day: at.slice(0, 10), hour: +at.slice(11, 13),
    teams: LIVE.teams.map(t => ({ id: t.uuid, name: t.name })),
    people: LIVE.people.filter(real).map(p => ({ id: p.uuid, name: p.name, code: p.ads_code || p.code || '', team: p.team_uuid })),
    acc: LIVE.accounts.map(a => ({ id: `${a.platform}:${a.account_id}`, name: a.name || a.account_id, person: a.employee_uuid, team: a.team_uuid })),
    days: LIVE.days, accDays: LIVE.acc_days ?? [],
    pages: (LIVE.pages ?? []).map(([, host, team, person, n, , last, name]) => ({ name: name || host, team, person, n, last })),
  }
}
// Off the Worker: the sample Teams, 8 days of figures, three people who go wrong today.
function sample() {
  let s = 7
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
  const day = '2026-12-14', hour = 10, frac = 0.36, days = [], accDays = [], acc = [], pages = [], people = []
  const DATES = Array.from({ length: 8 }, (_, i) => `2026-12-${String(7 + i).padStart(2, '0')}`)
  const teams = DEMO.map(([t]) => ({ id: t, name: t }))
  const ODD = { ANH06: 'cost', LINH07: 'orders', TUNG12: 'none' }
  for (const [team, rows] of DEMO) {
    const pre = { 'Việt Nam': 'VN', 'Thái Lan': 'TH', Malaysia: 'MY' }[team]
    rows.filter(r => r[1]).forEach(([name, , code], i) => {
      people.push({ id: code, name, code, team })
      const mine = Array.from({ length: 2 + (i % 2) }, (_, k) => ({ id: `${pre}-${code}-${k}`, name: `${pre}-${k === 2 ? 'GG' : 'FB'}-${String(i * 3 + k + 1).padStart(2, '0')}`, person: code, team }))
      acc.push(...mine)
      pages.push({ name: `${pre}-WC-${String(i + 1).padStart(2, '0')}`, team, person: code, n: 0, last: null })
      const base = 3.2e6 + rnd() * 5e6, r0 = 0.21 + rnd() * 0.07
      for (const d of DATES) {
        const today = d === day, f = today ? frac : 1, odd = today ? ODD[code] : ''
        let c = base * (0.9 + rnd() * 0.2) * f, v = c / (r0 * (0.92 + rnd() * 0.16)), n = Math.max(1, Math.round(v / 352000))
        const split = mine.map((_, k) => (k ? 0.7 : 1) * (0.8 + rnd() * 0.4)), sum = split.reduce((a, b) => a + b, 0)
        let ac = split.map(x => c * x / sum)
        if (odd === 'cost') { ac[0] *= 3.4; c = ac.reduce((a, b) => a + b, 0) }
        if (odd === 'orders') { v *= 0.6; n = Math.max(1, Math.round(n * 0.5)) }
        if (odd === 'none') { v = 0; n = 0 }
        days.push([code, d, n, Math.round(v), Math.round(c)]); mine.forEach((a, k) => accDays.push([a.id, d, Math.round(ac[k])]))
        if (today) pages.at(-1).n = n
      }
      const pg = pages.at(-1)
      pg.last = ODD[code] === 'orders' ? `${day}T00:40:00Z` : ODD[code] === 'none' ? null : `${day}T02:${String(10 + i * 4).padStart(2, '0')}:00Z`
    })
  }
  return { day, hour, teams, people, acc, days, accDays, pages }
}

/* ── One run: rules in, findings out. Each finding keeps the steps the agent took to reach it. ── */
const RULE0 = { warn: 35, bad: 45, jump: 1.5, min: 0.5, every: 60, from: 8, to: 23, leader: true, ceo: true }
function run(D, R) {
  const t0 = performance.now(), dates = [...new Set(D.days.map(r => r[1]))].sort(), base = dates.filter(d => d < D.day).slice(-7)
  const frac = Math.max(0.05, D.hour / 24), team = id => D.teams.find(t => t.id === id)?.name ?? ''
  const by = new Map(); for (const r of D.days) { const m = by.get(r[0]) ?? new Map(); m.set(r[1], r); by.set(r[0], m) }
  const accBy = new Map(); for (const [a, d, c] of D.accDays) { const m = accBy.get(a) ?? new Map(); m.set(d, (m.get(d) ?? 0) + c); accBy.set(a, m) }
  const out = []
  let read = 0
  for (const p of D.people) {
    const m = by.get(p.id); if (!m) continue
    read++
    const t = m.get(D.day) ?? [p.id, D.day, 0, 0, 0], [, , n, v, c] = t
    if (c < R.min * 1e6) continue
    const bs = base.map(d => m.get(d)).filter(Boolean)
    if (!bs.length) continue
    const sum = k => bs.reduce((a, r) => a + r[k], 0)
    const rb = sum(3) ? sum(4) / sum(3) * 100 : 0, cb = sum(4) / bs.length * frac, nb = sum(2) / bs.length * frac
    if (!v && !sum(3)) continue // no sales today nor in the last 7 days: the order side is not connected, not a cost problem
    const rt = v ? c / v * 100 : Infinity
    const sev = !v || rt >= R.bad ? 'bad' : rt >= R.warn || (rb && rt >= rb * R.jump && rt >= 30) ? 'warn' : ''
    if (!sev) continue
    const steps = [['Chi phí hôm nay', `chi_phi(${p.code}, ${dd(D.day)})`, tr(c)], ['Đơn, doanh số', `don(${p.code}, ${dd(D.day)})`, `${n} đơn · ${v ? tr(v) : '0'}`],
      ['So 7 ngày cùng giờ', `so_7_ngay(${p.code})`, `${v ? pc(rt) : '—'} · TB ${pc(rb)}`]]
    const causes = [], cj = cb ? c / cb : 0, nj = nb ? n / nb : 1
    let top = null, why = '', fix = ''
    if (cj >= 1.4) {
      causes.push(['up', 'Chi phí', `${tr(c)} · ${xx(cj)} TB`])
      const mine = D.acc.filter(a => a.person === p.id)
      steps.push(['Tài khoản đang chạy', `tai_khoan(${p.code})`, `${mine.length} tài khoản`])
      for (const a of mine) {
        const am = accBy.get(a.id); if (!am) continue
        const ta = am.get(D.day) ?? 0, ba = base.reduce((s, d) => s + (am.get(d) ?? 0), 0) / base.length * frac
        if (ba && (!top || ta - ba > top.d)) top = { a, ta, x: ta / ba, d: ta - ba }
      }
      if (top) { steps.push(['Chi phí từng tài khoản', `chi_phi_tk(${top.a.name})`, `${tr(top.ta)} · ${xx(top.x)}`]); causes.push(['acc', top.a.name, `${tr(top.ta)} · ${xx(top.x)} TB`]) }
      why = 'Chi phí tăng, đơn không tăng'; fix = top ? `Xem ngân sách ${top.a.name}` : 'Xem ngân sách hôm nay'
    }
    if (!n || nj <= 0.6) {
      causes.push(['down', 'Đơn', `${n} · TB ${Math.round(nb)}`])
      const pg = D.pages.filter(x => x.person === p.id)
      steps.push(['Page của người này', `page(${p.code})`, `${pg.length} page`])
      const quiet = pg.find(x => !x.n || !x.last) ?? pg.sort((a, b) => String(a.last).localeCompare(String(b.last)))[0]
      if (quiet) {
        const lt = quiet.last ? new Date(new Date(quiet.last).getTime() + 7 * 3600e3).toISOString() : '', last = !lt ? '' : lt.slice(0, 10) === D.day ? lt.slice(11, 16) : `${lt.slice(11, 16)} ${dd(lt)}`
        steps.push(['Đơn cuối trên page', `don_cuoi(${quiet.name})`, last || 'Chưa có đơn'])
        causes.push(['pg', quiet.name, last ? `Đơn cuối ${last}` : 'Chưa có đơn hôm nay'])
        fix = last ? `Kiểm tra page ${quiet.name}` : `Kiểm tra page ${quiet.name} và form đặt hàng`
      }
      why = !n ? 'Có chi, chưa có đơn' : why ? 'Chi phí tăng, đơn giảm' : 'Đơn giảm'
      fix ||= 'Kiểm tra page và form'
    }
    if (!why) { why = 'Vượt ngưỡng'; fix = 'Xem chiến dịch hôm nay' }
    steps.push(['Đề xuất', 'de_xuat()', 'Giao Leader'])
    const spark = [...bs.map(r => r[3] ? r[4] / r[3] * 100 : 0), v ? rt : R.bad + 15]
    out.push({ id: p.id, name: p.name, code: p.code, team: team(p.team), sev, why, rt, rb, c, cb, n, nb, v, spark, causes, steps,
      fix, ms: 0, score: (sev === 'bad' ? 1e4 : 0) + (v ? rt : 999) })
  }
  out.sort((a, b) => b.score - a.score)
  const ms = Math.max(1, performance.now() - t0)
  out.forEach((f, i) => f.ms = Math.round(380 + f.steps.length * 140 + i * 37))
  return { list: out, read, ms }
}

export function mountAgent(ctx) {
  const { R, say } = ctx
  R.append(Object.assign(document.createElement('style'), { textContent: css }))
  if (!R.querySelector('#p-agent')) R.querySelector('#empty').before(Object.assign(document.createElement('section'), { className: 'page', id: 'p-agent', hidden: true }))
  const host = R.querySelector('#p-agent'), D = LIVE ? fromLive() : sample()
  const HH = h => String(h).padStart(2, '0') + ':00'
  const S = { on: true, rule: { ...RULE0 }, f: 'open', state: new Map(), busy: false, flash: '', log: [], open: '' }
  let res = run(D, S.rule)
  // Earlier runs of today: the hours from the start of the window up to now.
  for (let h = Math.min(D.hour, S.rule.to); h >= S.rule.from && S.log.length < 4; h--) S.log.push({ at: HH(h), read: res.read, n: Math.max(0, res.list.length - (D.hour - h)), ms: (0.6 + ((h * 7) % 5) / 10) })
  // A task the agent proposed at an earlier hour, already approved: shows what "Đã giao" looks like.
  const DONE = { id: '_done', name: D.people[2]?.name ?? '', code: D.people[2]?.code ?? '', team: D.teams.find(t => t.id === D.people[2]?.team)?.name ?? '', sev: 'warn', why: 'Chi phí tăng, đơn không tăng',
    rt: 38.2, rb: 24.6, c: 2.9e6, cb: 1.7e6, n: 6, nb: 7, v: 7.6e6, spark: [23, 25, 22, 26, 24, 27, 25, 38.2], causes: [['up', 'Chi phí', '2,9 tr · ×1,7 TB']],
    steps: [['Chi phí hôm nay', 'chi_phi()', '2,9 tr'], ['So 7 ngày cùng giờ', 'so_7_ngay()', '38,2% · TB 24,6%'], ['Đề xuất', 'de_xuat()', 'Giao Leader']], fix: 'Xem ngân sách nhóm quảng cáo mới', ms: 940, at: HH(Math.max(S.rule.from, D.hour - 1)) }
  S.state.set('_done', { st: 'done', task: 'T-1041', by: 'CEO' })

  const lead = f => `Leader Team ${f.team.replace(/^Team /, '')}`
  const stOf = f => S.state.get(f.id)?.st ?? 'open'
  const all = () => [...res.list.map(f => ({ ...f, at: f.at ?? HH(D.hour) })), DONE]
  const counts = () => { const L = all(); return { open: L.filter(f => stOf(f) === 'open').length, done: L.filter(f => stOf(f) === 'done').length, skip: L.filter(f => stOf(f) === 'skip').length, all: L.length } }
  const next = () => HH(Math.min(D.hour + 1, 23))

  const spark = f => {
    const W = 132, H = 40, pts = f.spark, max = Math.max(S.rule.bad + 10, ...pts.filter(Number.isFinite)), y = v => H - 4 - Math.min(v, max) / max * (H - 8)
    const x = i => 4 + i * (W - 8) / (pts.length - 1), line = pts.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
    return `<svg class="ag-spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true"><line x1="0" x2="${W}" y1="${y(S.rule.warn)}" y2="${y(S.rule.warn)}" class="th"/>
      <path d="${line}" class="ln"/><circle cx="${x(pts.length - 1)}" cy="${y(pts.at(-1))}" r="3.5" class="pt ${f.sev}"/></svg>`
  }
  const card = f => {
    const st = S.state.get(f.id), s = st?.st ?? 'open'
    return `<article class="ag-card ${f.sev} is-${s}" data-ag-card="${esc(f.id)}">
      <header><span class="face">${esc(ini(f.name))}</span><div class="who"><b>${esc(f.name)}</b><small>Team ${esc(f.team.replace(/^Team /, ''))} · ${esc(f.code)}</small></div>
        <span class="ag-sev ${f.sev}">${esc(f.why)}</span><time>${f.at}</time></header>
      <div class="ag-figs">
        <div class="ag-fig main ${f.sev}">${f.v ? `<b class="num">${pc(f.rt)}</b><span>%CPQC · TB ${pc(f.rb)}</span>` : `<b class="num">0 đ</b><span>Doanh số · %CPQC TB ${pc(f.rb)}</span>`}</div>
        <div class="ag-fig"><b class="num">${tr(f.c)}</b><span>Chi phí · TB ${tr(f.cb)}</span></div>
        <div class="ag-fig"><b class="num">${f.n}</b><span>Đơn · TB ${Math.round(f.nb)}</span></div>
        ${spark(f)}
      </div>
      <ul class="ag-cause" aria-label="Nguyên nhân">${f.causes.map(([k, a, b]) => `<li class="${k}">${ic(k === 'pg' ? 'page' : k)}<b>${esc(a)}</b><span class="num">${esc(b)}</span></li>`).join('')}</ul>
      <details class="ag-steps" ${S.open === f.id ? 'open' : ''} data-ag-steps="${esc(f.id)}"><summary>${ic('chev', 'xs')}Các bước <span class="num">${f.steps.length}</span><span class="t num">${(f.ms / 1000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} s</span></summary>
        <ol>${f.steps.map(([l, fn, o]) => `<li><span class="l">${esc(l)}</span><code>${esc(fn)}</code><span class="o num">${esc(o)}</span></li>`).join('')}</ol></details>
      <footer>${s === 'open'
        ? `<div class="ag-prop">${ic('task')}<div><small>Đề xuất · chờ duyệt</small><b>Giao ${esc(lead(f))}: ${esc(f.fix)}</b></div></div>
           <div class="ag-acts"><button class="btn sm" data-ag-skip="${esc(f.id)}">Bỏ qua</button><button class="btn pri sm" data-ag-ok="${esc(f.id)}">${ic('check', 'xs')}Duyệt</button></div>`
        : s === 'done' ? `<div class="ag-prop done">${ic('check')}<div><small>Đã giao · ${esc(st.task)} · ${esc(st.by)} duyệt</small><b>${esc(lead(f))}: ${esc(f.fix)}</b></div></div><div class="ag-acts"><button class="btn sm" data-ag-undo="${esc(f.id)}">Hoàn tác</button></div>`
        : `<div class="ag-prop skip">${ic('x')}<div><small>Đã bỏ qua</small><b>${esc(f.fix)}</b></div></div><div class="ag-acts"><button class="btn sm" data-ag-undo="${esc(f.id)}">Hoàn tác</button></div>`}</footer>
    </article>`
  }
  const num = (k, v, step, unit) => `<label class="ag-num"><span>${unit}</span><input class="num" type="number" inputmode="decimal" step="${step}" value="${v}" data-ag-rule="${k}" aria-label="${unit}"></label>`
  const side = () => {
    const c = counts(), q = all().filter(f => stOf(f) === 'open')
    return `<aside class="ag-side">
      <section class="ag-box"><h3>Chờ duyệt <span class="num">${c.open}</span></h3>${q.length ? `<ul class="ag-queue">${q.slice(0, 6).map(f => `<li><button data-ag-go="${esc(f.id)}"><span class="dot ${f.sev}"></span><span><b>${esc(f.name)}</b><small>${esc(f.fix)}</small></span>${ic('chev', 'xs')}</button></li>`).join('')}</ul>${q.length > 6 ? `<p class="ag-more">+${q.length - 6}</p>` : ''}` : '<p class="ag-none">Không còn việc chờ duyệt</p>'}</section>
      <section class="ag-box"><h3>Luật</h3><div class="ag-rules">
        <div class="r"><span>Cảnh báo khi %CPQC từ</span>${num('warn', S.rule.warn, 1, '%')}</div>
        <div class="r"><span>Nặng khi %CPQC từ</span>${num('bad', S.rule.bad, 1, '%')}</div>
        <div class="r"><span>Hoặc tăng so TB 7 ngày</span>${num('jump', S.rule.jump, 0.1, '×')}</div>
        <div class="r"><span>Bỏ qua khi chi dưới</span>${num('min', S.rule.min, 0.1, 'tr')}</div>
        <div class="r"><span>Nhịp chạy</span><div class="seg sm" role="group" aria-label="Nhịp chạy">${[[30, '30 phút'], [60, '1 giờ']].map(([v, l]) => `<button aria-pressed="${S.rule.every === v}" data-ag-every="${v}">${l}</button>`).join('')}</div></div>
        <div class="r"><span>Giờ chạy</span><b class="num">${HH(S.rule.from)}–${HH(S.rule.to)}</b></div>
        <div class="r"><span>Báo cho</span><div class="ag-to"><button aria-pressed="${S.rule.leader}" data-ag-to="leader">Leader Team</button><button aria-pressed="${S.rule.ceo}" data-ag-to="ceo">CEO</button></div></div>
      </div></section>
      <section class="ag-box"><h3>Quyền</h3><ul class="ag-perm">
        <li>${ic('acc')}<span>Đọc chi phí quảng cáo</span><em class="ok">Được</em></li>
        <li>${ic('cart')}<span>Đọc đơn và page</span><em class="ok">Được</em></li>
        <li>${ic('task')}<span>Tạo việc cho Leader</span><em class="warn">Cần duyệt</em></li>
        <li>${ic('lock')}<span>Bật, tắt, sửa quảng cáo</span><em class="no">Không</em></li>
      </ul></section>
      <section class="ag-box"><h3>Nhật ký</h3><ol class="ag-log">${S.log.map(l => `<li><time class="num">${l.at}</time><span>${l.read} người · ${l.n} cảnh báo</span><span class="num t">${l.ms.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} s</span></li>`).join('')}</ol></section>
    </aside>`
  }
  function draw() {
    const c = counts(), L = all().filter(f => S.f === 'all' || stOf(f) === S.f)
    host.innerHTML = say([[c.open, 'Chờ duyệt', c.open ? 'warn' : ''], [res.list.filter(f => f.sev === 'bad').length, 'Nặng', res.list.some(f => f.sev === 'bad') ? 'bad' : ''], [res.read, 'Người đang canh'], [S.on ? next() : '—', 'Lần chạy sau']],
      `<span class="ag-st ${S.on ? 'on' : ''}" role="status"><i></i>${S.busy ? 'Đang chạy…' : S.on ? `Đang bật · ${S.log[0]?.at ?? ''}` : 'Đã tắt'}</span>
       <button class="btn" data-ag-run ${S.busy || !S.on ? 'disabled' : ''}>${ic('play', 'sm')}Chạy ngay</button>
       <button class="ag-switch" role="switch" aria-checked="${S.on}" aria-label="Bật agent" data-ag-on><i></i></button>`)
      + `<div class="ag"><div class="ag-main">
        <div class="ag-bar"><div class="seg" role="group" aria-label="Lọc">${[['open', 'Chờ duyệt', c.open], ['done', 'Đã giao', c.done], ['skip', 'Bỏ qua', c.skip], ['all', 'Tất cả', c.all]].map(([k, l, n]) => `<button aria-pressed="${S.f === k}" data-ag-f="${k}">${l}<span class="n num">${n}</span></button>`).join('')}</div>
          ${S.flash ? `<span class="ag-flash" role="status">${ic('check', 'xs')}${esc(S.flash)}</span>` : ''}</div>
        <div class="ag-list ${S.busy ? 'busy' : ''}">${L.map(card).join('') || `<div class="ag-empty">${ic('check')}<b>${S.f === 'open' ? 'Không còn việc chờ duyệt' : 'Chưa có mục nào'}</b></div>`}</div>
      </div>${side()}</div>`
  }
  const rerun = (msg, log) => {
    res = run(D, S.rule)
    if (log) S.log.unshift({ at: '10:42', read: res.read, n: res.list.length, ms: 0.8 })
    S.log = S.log.slice(0, 5); S.flash = msg; draw()
    clearTimeout(rerun.t); rerun.t = setTimeout(() => { S.flash = ''; const f = host.querySelector('.ag-flash'); if (f) f.remove() }, 2600)
  }
  let n = 1042
  host.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return
    const d = b.dataset
    if (d.agF) { S.f = d.agF; draw() }
    else if (d.agOk) { S.state.set(d.agOk, { st: 'done', task: `T-${n++}`, by: 'Bạn' }); rerun('Đã giao việc') }
    else if (d.agSkip) { S.state.set(d.agSkip, { st: 'skip' }); rerun('Đã bỏ qua') }
    else if (d.agUndo) { S.state.delete(d.agUndo); rerun('Đã hoàn tác') }
    else if (d.agGo) { S.f = 'open'; S.open = d.agGo; draw(); host.querySelector(`[data-ag-card="${CSS.escape(d.agGo)}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }
    else if (d.agEvery) { S.rule.every = +d.agEvery; rerun('Đã lưu luật') }
    else if (d.agTo) { S.rule[d.agTo] = !S.rule[d.agTo]; rerun('Đã lưu luật') }
    else if ('agOn' in d) { S.on = !S.on; draw() }
    else if ('agRun' in d) { S.busy = true; draw(); setTimeout(() => { S.busy = false; rerun('Đã chạy xong', true) }, 1400) }
  })
  host.addEventListener('toggle', e => { const d = e.target.closest?.('[data-ag-steps]'); if (d) S.open = d.open ? d.dataset.agSteps : S.open === d.dataset.agSteps ? '' : S.open }, true)
  host.addEventListener('change', e => {
    const k = e.target.dataset?.agRule; if (!k) return
    const v = parseFloat(String(e.target.value).replace(',', '.'))
    if (!Number.isFinite(v) || v <= 0) { e.target.value = S.rule[k]; return }
    S.rule[k] = v; rerun('Đã chạy lại theo luật mới')
  })
  draw()
  const c = counts()
  return { line: `${c.open} việc chờ duyệt, ${res.list.filter(f => f.sev === 'bad').length} nặng`, draw }
}
