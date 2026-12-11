// @ts-nocheck
// Chi phí quảng cáo: two views over the same invented figures.
// Mới = MISA AMIS-style report (KPI tiles, combo chart, structure bars, grouped-header table, Xuất Excel).
// Cũ = the old day grid, limited to the week chosen in the Tuần 1–4 box.
import { TODAY, iso } from '../demo/org'
import { daysBetween, monthBounds } from '../demo/crm-data'
import { TEAMS, dayCell, reportPeople, jobTitle, SYNCED_AT } from './source'

const LIMIT = 30
const fmt = n => Math.round(n).toLocaleString('vi-VN')
const pc = n => n.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%'
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 0 }) + ' tr'
const toneOf = p => p >= LIMIT + 3 ? 'bad' : p >= LIMIT ? 'warn' : 'ok'
const ratio = (c, s) => s ? c / s * 100 : 0
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const WD = ['CN', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']

const today = iso(TODAY)
const { from, to } = monthBounds()
const MONTH = daysBetween(from, to)
const PAST = MONTH.filter(d => d <= today)
const MM = from.slice(5, 7), YY = from.slice(0, 4)
const dd = d => `${d.slice(8)}/${d.slice(5, 7)}`
const shift = (d, k) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + k); return iso(x) }
const last7 = Array.from({ length: 7 }, (_, i) => shift(today, -6 + i)), prev7 = last7.map(d => shift(d, -7))
const WEEKS = [[1, 7], [8, 14], [15, 21], [22, MONTH.length]].map(([a, b], i) => ({ n: i + 1, days: MONTH.slice(a - 1, b) }))
const curWeek = WEEKS.find(w => w.days.includes(today))?.n ?? 1

const sum = (p, days) => days.reduce((a, d) => { const c = dayCell(p, d); return c ? { s: a.s + c.value, c: a.c + c.ad_cost, o: a.o + c.count } : a }, { s: 0, c: 0, o: 0 })
const PEOPLE = TEAMS.flatMap(t => reportPeople(t.uuid).map(p => {
  const m = sum(p, PAST), w = sum(p, last7), w0 = sum(p, prev7), td = sum(p, [today])
  const stopped = !dayCell(p, today) && !dayCell(p, shift(today, -1))
  return { p, team: t, name: p.name, code: p.code || '—', platform: jobTitle(p) === 'Ads Google' ? 'google' : 'facebook', m, w, w0, td, stopped }
})).filter(x => x.m.s || x.m.c) // people with spend but no revenue yet still count in the totals
const status = x => !x.m.s && x.m.c ? ['mute', 'Chưa có doanh số'] : x.stopped ? ['mute', 'Ngừng 2 ngày'] : { ok: ['ok', 'Tốt'], warn: ['warn', 'Cần xem'], bad: ['bad', 'Vượt ngưỡng'] }[toneOf(ratio(x.m.c, x.m.s))]
const SEV = { bad: 0, mute: 1, warn: 2, ok: 3 }

let mode = 'new', team = 'all', week = curWeek, who = 'all', q = '', ROOT, $
const scope = () => PEOPLE.filter(x => (team === 'all' || x.team.uuid === team) && (who === 'all' || x.p.uuid === who))
const add = (a, b) => ({ s: a.s + b.s, c: a.c + b.c, o: a.o + b.o })
const Z = { s: 0, c: 0, o: 0 }

/* ── Toolbar (shared) ─────────────────────────────────────── */
function toolbar() {
  const people = PEOPLE.filter(x => team === 'all' || x.team.uuid === team)
  return `<div class="cx-bar">
    <div class="seg cx-mode" role="group" aria-label="Kiểu xem"><button aria-pressed="${mode === 'old'}" data-cx-mode="old">Cũ</button><button aria-pressed="${mode === 'new'}" data-cx-mode="new">Mới</button></div>
    <span class="cx-sp"></span>
    <label class="cx-ctl"><span>Team</span><select data-cx="team"><option value="all">Tất cả Team</option>${TEAMS.map(t => `<option value="${t.uuid}" ${t.uuid === team ? 'selected' : ''}>${t.name.replace(/^Team /, '')}</option>`).join('')}</select></label>
    <span class="cx-ctl static"><span>Kỳ</span><b>Tháng ${MM}/${YY}</b></span>${SYNCED_AT ? `<span class="cx-ctl static cx-live"><i></i><span>Số thật</span><b>${new Date(SYNCED_AT).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</b></span>` : ''}
    ${mode === 'old' ? `<div class="cx-weeks" role="group" aria-label="Tuần">${WEEKS.map(w => `<button aria-pressed="${w.n === week}" data-cx-week="${w.n}"><b>Tuần ${w.n}</b><small>${dd(w.days[0])}–${dd(w.days.at(-1))}</small></button>`).join('')}</div>`
      : `<label class="cx-ctl"><span>Nhân sự</span><select data-cx="who"><option value="all">Tất cả nhân sự</option>${people.map(x => `<option value="${x.p.uuid}" ${x.p.uuid === who ? 'selected' : ''}>${x.code} · ${esc(x.name)}</option>`).join('')}</select></label>`}
  </div>`
}

/* ── Mới: MISA AMIS-style report ──────────────────────────── */
const ICON = {
  sales: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  cost: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.6-1-1.7-1.5-3-1.5-1.7 0-3 .9-3 2.2 0 3 6 1.6 6 4.6 0 1.3-1.3 2.2-3 2.2-1.4 0-2.6-.6-3.1-1.6M12 6v2M12 16v2"/>',
  pct: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  orders: '<path d="M6 7h12l-1 13H7z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
  xls: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M9 13l5 5M14 13l-5 5"/>',
  cols: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
}
const ic = k => `<svg class="i" viewBox="0 0 24 24">${ICON[k]}</svg>`

function kpis(rows) {
  const m = rows.reduce((a, x) => add(a, x.m), Z), w = rows.reduce((a, x) => add(a, x.w), Z), w0 = rows.reduce((a, x) => add(a, x.w0), Z), td = rows.reduce((a, x) => add(a, x.td), Z)
  const r = ratio(m.c, m.s), grow = w0.s ? (w.s / w0.s - 1) * 100 : 0
  const over = rows.filter(x => toneOf(ratio(x.m.c, x.m.s)) === 'bad').length, near = rows.filter(x => toneOf(ratio(x.m.c, x.m.s)) === 'warn').length
  const tile = (k, cls, label, value, sub) => `<div class="cx-kpi"><span class="cx-ic ${cls}">${ic(k)}</span><div><label>${label}</label><b class="num">${value}</b><small>${sub}</small></div></div>`
  return `<div class="cx-kpis">
    ${tile('sales', 'teal', 'Doanh số tháng', fmt(m.s), `<em class="${grow >= 0 ? 'up' : 'down'}">${grow >= 0 ? '▲' : '▼'} ${Math.abs(grow).toFixed(1).replace('.', ',')}%</em> 7 ngày so với 7 ngày trước`)}
    ${tile('cost', 'blue', 'Chi phí quảng cáo', fmt(m.c), `Hôm nay: ${fmt(td.c)}`)}
    ${tile('pct', 'amber', '%CPQC / Doanh số', `<span class="cx-pill ${toneOf(r)}">${pc(r)}</span>`, `${over} vượt ${LIMIT + 3}% · ${near} ở ${LIMIT}–${LIMIT + 3}%`)}
    ${tile('orders', 'green', 'Số đơn', fmt(m.o), `TB ${fmt(m.o ? m.s / m.o : 0)}/đơn`)}
  </div>`
}

function combo(rows) {
  let SPAN = Array.from({ length: 30 }, (_, i) => shift(today, -29 + i))
  let days = SPAN.map(d => rows.reduce((a, x) => { const c = dayCell(x.p, d); return c ? { s: a.s + c.value, c: a.c + c.ad_cost } : a }, { s: 0, c: 0 }))
  // Real figures start where the cost reading starts: drop the leading days that have no spend yet.
  const firstCost = days.findIndex(d => d.c > 0)
  if (SYNCED_AT && firstCost > 0) { SPAN = SPAN.slice(firstCost); days = days.slice(firstCost) }
  const W = 760, H = 300, L = 46, R = 40, T = 14, B = 26, iw = W - L - R, ih = H - T - B
  const max = Math.max(...days.map(d => d.s), 1) * 1.15, PMAX = 50
  const n = SPAN.length, bw = iw / n
  const y = v => T + ih - v / max * ih, yp = v => T + ih - Math.min(v, PMAX) / PMAX * ih
  const bars = days.map((d, i) => `<rect x="${(L + i * bw + bw * .18).toFixed(1)}" y="${y(d.s).toFixed(1)}" width="${(bw * .64).toFixed(1)}" height="${(T + ih - y(d.s)).toFixed(1)}" rx="2" class="${SPAN[i] === today ? 'b today' : 'b'}"><title>${dd(SPAN[i])} · Doanh số ${fmt(d.s)} · %CPQC ${pc(ratio(d.c, d.s))}</title></rect>`).join('')
  const line = days.map((d, i) => `${i ? 'L' : 'M'}${(L + i * bw + bw / 2).toFixed(1)} ${yp(ratio(d.c, d.s)).toFixed(1)}`).join(' ')
  const dots = days.map((d, i) => `<circle cx="${(L + i * bw + bw / 2).toFixed(1)}" cy="${yp(ratio(d.c, d.s)).toFixed(1)}" r="2.6" class="${toneOf(ratio(d.c, d.s))}"/>`).join('')
  const gy = [0, .5, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${T + ih * (1 - f)}" y2="${T + ih * (1 - f)}" class="g"/><text x="${L - 8}" y="${T + ih * (1 - f) + 4}" class="ax" text-anchor="end">${f ? tr(max * f) : '0'}</text><text x="${W - R + 8}" y="${T + ih * (1 - f) + 4}" class="ax">${PMAX * f}%</text>`).join('')
  const xl = SPAN.map((d, i) => (n - 1 - i) % (n > 15 ? 3 : 1) ? '' : `<text x="${(L + i * bw + bw / 2).toFixed(1)}" y="${H - 8}" class="ax" text-anchor="middle">${dd(d)}</text>`).join('')
  const ly = yp(LIMIT + 3)
  return `<section class="panel cx-card"><div class="cx-h"><h2>${SPAN.length} ngày gần nhất</h2><span class="cx-legend"><i class="sw bar"></i>Doanh số <i class="sw line"></i>%CPQC <i class="sw dash"></i>Ngưỡng ${LIMIT + 3}%</span></div>
    <svg class="cx-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Doanh số và %CPQC ${SPAN.length} ngày gần nhất">${gy}${bars}<line x1="${L}" x2="${W - R}" y1="${ly}" y2="${ly}" class="lim"/><text x="${W - R - 4}" y="${ly - 5}" class="lim-t" text-anchor="end">${LIMIT + 3}%</text><path d="${line}" class="ln"/>${dots}${xl}</svg></section>`
}

function structure(rows) {
  const top = [...rows].sort((a, b) => b.m.s - a.m.s).slice(0, 8), total = rows.reduce((a, x) => a + x.m.s, 0) || 1, max = top[0]?.m.s || 1
  return `<section class="panel cx-card"><div class="cx-h"><h2>Cơ cấu doanh số theo nhân sự</h2><span>Top ${top.length}</span></div>
    <ul class="cx-struct">${top.map(x => { const t = x.stopped ? 'mute' : toneOf(ratio(x.m.c, x.m.s)); return `<li><span class="nm">${esc(x.name)}</span><span class="tr"><i class="${t}" style="width:${(x.m.s / max * 100).toFixed(1)}%"></i></span><span class="num">${Math.round(x.m.s / total * 100)}%</span></li>` }).join('')}</ul>
    <div class="cx-key"><span><i class="ok"></i>dưới ${LIMIT}%</span><span><i class="warn"></i>${LIMIT}–${LIMIT + 3}%</span><span><i class="bad"></i>trên ${LIMIT + 3}%</span><span><i class="mute"></i>ngừng chạy</span></div></section>`
}

function detail(rows) {
  const f = fold(q.trim())
  const list = rows.filter(x => !f || fold(x.name).includes(f) || fold(x.code).includes(f))
    .sort((a, b) => SEV[status(a)[0]] - SEV[status(b)[0]] || b.m.s - a.m.s)
  const tot = k => list.reduce((a, x) => add(a, x[k]), Z)
  const M = tot('m'), Wk = tot('w'), W0 = tot('w0'), T = tot('td')
  const g = (w, w0) => { if (!w0.s) return '<span class="muted">—</span>'; const v = (w.s / w0.s - 1) * 100; return `<span class="${v >= 0 ? 'up' : 'down'}">${v >= 0 ? '▲' : '▼'} ${Math.abs(v).toFixed(1).replace('.', ',')}%</span>` }
  const pill = (c, s) => s ? `<span class="cx-pill ${toneOf(ratio(c, s))}">${pc(ratio(c, s))}</span>` : '<span class="cx-pill none">—</span>'
  const body = list.map((x, i) => { const [t, l] = status(x); return `<tr>
    <td class="c muted">${i + 1}</td>
    <td><b>${esc(x.name)}</b><small>${x.code} · ${x.team.name.replace(/^Team /, '')}</small></td>
    <td><span class="cx-st ${t}">${l}</span></td>
    <td class="r num gs">${fmt(x.m.s)}</td><td class="r num">${fmt(x.m.c)}</td><td class="r">${pill(x.m.c, x.m.s)}</td><td class="r num">${fmt(x.m.o)}</td>
    <td class="r num gs">${fmt(x.w.s)}</td><td class="r num">${g(x.w, x.w0)}</td><td class="r">${pill(x.w.c, x.w.s)}</td>
    <td class="r num gs">${x.td.s ? fmt(x.td.s) : '<span class="muted">—</span>'}</td><td class="r">${pill(x.td.c, x.td.s)}</td></tr>` }).join('')
  return `<section class="panel cx-card cx-detail">
    <div class="cx-h"><h2>Chi tiết theo nhân sự</h2><div class="cx-tools">
      <label class="cx-search">${ic('search')}<input data-cx="q" value="${esc(q)}" placeholder="Tìm theo tên, mã" aria-label="Tìm nhân sự"></label>
      <button class="btn sm" data-cx-export>${ic('xls')}Xuất Excel</button>
      <button class="icon-btn" aria-label="Chọn cột">${ic('cols')}</button></div></div>
    <div class="cx-scroll"><table class="cx-t">
      <thead><tr><th rowspan="2" class="c">STT</th><th rowspan="2">Nhân sự</th><th rowspan="2">Tình trạng</th><th colspan="4" class="grp gs">Lũy kế tháng</th><th colspan="3" class="grp gs">7 ngày gần nhất</th><th colspan="2" class="grp gs">Hôm nay ${dd(today)}</th></tr>
      <tr><th class="r gs">Doanh số</th><th class="r">CPQC</th><th class="r">%CPQC</th><th class="r">Số đơn</th><th class="r gs">Doanh số</th><th class="r">So 7 ngày trước</th><th class="r">%CPQC</th><th class="r gs">Doanh số</th><th class="r">%CPQC</th></tr></thead>
      <tbody>${body || `<tr><td colspan="12" class="cx-empty">Không có nhân sự khớp "${esc(q)}". Xóa ô tìm để xem lại cả danh sách.</td></tr>`}</tbody>
      <tfoot><tr><td></td><td colspan="2">Tổng cộng · ${list.length} nhân sự</td><td class="r num gs">${fmt(M.s)}</td><td class="r num">${fmt(M.c)}</td><td class="r">${pill(M.c, M.s)}</td><td class="r num">${fmt(M.o)}</td><td class="r num gs">${fmt(Wk.s)}</td><td class="r num">${g(Wk, W0)}</td><td class="r">${pill(Wk.c, Wk.s)}</td><td class="r num gs">${fmt(T.s)}</td><td class="r">${pill(T.c, T.s)}</td></tr></tfoot>
    </table></div>
    <div class="cx-pager"><span>Hiển thị <b>${list.length}</b> / ${rows.length} nhân sự</span><span>Số dòng/trang <b>50</b></span></div></section>`
}

/* ── Cũ: day grid limited to one week ─────────────────────── */
const METRICS = [['c', 'CPQC'], ['s', 'Doanh số'], ['o', 'Số đơn'], ['p', '%CPQC']]
function oldGrid(rows) {
  const W = WEEKS[week - 1], days = W.days
  const cell = (x, d) => { if (d > today) return null; const c = dayCell(x.p, d); return c ? { s: c.value, c: c.ad_cost, o: c.count } : Z }
  const val = (v, k) => v == null ? '<span class="muted">—</span>' : k === 'p' ? (v.s ? `<span class="t-${toneOf(ratio(v.c, v.s))}">${pc(ratio(v.c, v.s))}</span>` : '<span class="muted">—</span>') : fmt(v[k])
  const block = (label, sub, avatar, weekSum, perDay, cls = '') => METRICS.map(([k, name], i) => `<tr class="${k === 'p' ? 'pr' : ''} ${i === 0 ? 'first' : ''} ${cls}">
      ${i === 0 ? `<td rowspan="4" class="who">${avatar}<div><b>${label}</b><small>${sub}</small></div></td>` : ''}
      <td class="m">${name}</td><td class="r num wk">${val(weekSum, k)}</td>${perDay.map((v, j) => `<td class="r num ${days[j] === today ? 'now' : ''}">${val(v, k)}</td>`).join('')}</tr>`).join('')
  const totalDay = days.map(d => d > today ? null : rows.reduce((a, x) => add(a, cell(x, d) ?? Z), Z))
  const totalWeek = totalDay.filter(Boolean).reduce(add, Z)
  const badge = pf => `<span class="cx-plat ${pf}">${pf === 'google' ? 'G' : 'f'}</span>`
  const people = [...rows].sort((a, b) => b.m.s - a.m.s).map((x, i) => {
    const per = days.map(d => cell(x, d)), ws = per.filter(Boolean).reduce(add, Z)
    return block(esc(x.name), `${x.code} · ${x.team.name.replace(/^Team /, '')}`, `<span class="cx-n">${i + 1}</span>${badge(x.platform)}`, ws, per)
  }).join('')
  const future = days.every(d => d > today)
  return `<section class="panel cx-old">
    <div class="cx-h"><h2>Tuần ${week} · ${dd(days[0])}–${dd(days.at(-1))}</h2><span>${future ? 'Tuần này chưa tới, chưa có số' : `${days.filter(d => d <= today).length}/${days.length} ngày đã có số`}</span></div>
    <div class="cx-scroll"><table class="cx-g">
      <thead><tr><th>Nhân sự</th><th>Chỉ số</th><th class="r wk">Tổng tuần<small>${dd(days[0])}–${dd(days.at(-1))}</small></th>${days.map(d => { const w = new Date(`${d}T12:00:00`).getDay(); return `<th class="r ${w === 0 ? 'sun' : ''} ${d === today ? 'now' : ''}">${dd(d)}<small>${d === today ? 'Hôm nay' : WD[w]}</small></th>` }).join('')}</tr></thead>
      <tbody>${block('Tổng cộng', `${rows.length} nhân sự`, '<span class="cx-n sum">Σ</span>', totalWeek, totalDay, 'total')}${people}</tbody>
    </table></div></section>`
}

/* ── Render + events ──────────────────────────────────────── */
export function renderCost() {
  const host = $('#costView'); if (!host) return
  const rows = scope()
  host.innerHTML = toolbar() + (mode === 'new'
    ? kpis(rows) + `<div class="cx-row">${combo(rows)}${structure(rows)}</div>` + detail(rows)
    : oldGrid(rows))
}
function exportCsv() {
  const rows = scope(), head = ['STT', 'Mã', 'Nhân sự', 'Team', 'Tình trạng', 'Doanh số tháng', 'CPQC tháng', '%CPQC tháng', 'Số đơn tháng', 'Doanh số 7 ngày', '%CPQC 7 ngày', 'Doanh số hôm nay']
  const lines = rows.map((x, i) => [i + 1, x.code, x.name, x.team.name, status(x)[1], Math.round(x.m.s), x.m.c, ratio(x.m.c, x.m.s).toFixed(2), x.m.o, Math.round(x.w.s), ratio(x.w.c, x.w.s).toFixed(2), Math.round(x.td.s)])
  const csv = '﻿' + [head, ...lines].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n')
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = `chi-phi-quang-cao-${YY}-${MM}.csv`; a.click()
}
export function mountCost(root) {
  ROOT = root; $ = s => ROOT.querySelector(s)
  ROOT.addEventListener('click', e => {
    const m = e.target.closest('[data-cx-mode]'); if (m) { mode = m.dataset.cxMode; return renderCost() }
    const w = e.target.closest('[data-cx-week]'); if (w) { week = +w.dataset.cxWeek; return renderCost() }
    if (e.target.closest('[data-cx-export]')) return exportCsv()
  })
  ROOT.addEventListener('change', e => {
    const k = e.target.dataset?.cx; if (!k || k === 'q') return
    if (k === 'team') { team = e.target.value; who = 'all' } else if (k === 'who') who = e.target.value
    renderCost()
  })
  ROOT.addEventListener('input', e => {
    if (e.target.dataset?.cx !== 'q') return
    q = e.target.value; const pos = e.target.selectionStart; renderCost()
    const el = $('[data-cx="q"]'); el.focus(); el.setSelectionRange(pos, pos)
  })
  renderCost()
}
