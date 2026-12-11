// @ts-nocheck
// Copilot đối soát: reads the same day figures as the Chi phí screen (dayCell), so every answer matches the report.
// Handles: "chi phí 300 triệu là của ai", "ngày 7/12 tổng chi phí bao nhiêu", "doanh số tuần 2 Team Thái",
// "chi phí Hoàng Gia Huy từ 1/12 đến 7/12", "đối soát tháng này".
import { TODAY, iso } from '../demo/org'
import { daysBetween, monthBounds } from '../demo/crm-data'
import { TEAMS, dayCell, reportPeople, ACCOUNTS, LIVE } from './source'

const LIMIT = 30
const fold = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase()
const vnd = n => Math.round(n).toLocaleString('vi-VN') + ' đ'
const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
const pc = (c, s) => s ? (c / s * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—'
const dd = d => `${d.slice(8)}/${d.slice(5, 7)}`
const today = iso(TODAY), Y = today.slice(0, 4)
const { from: M0, to: M1 } = monthBounds()
const MONTH = daysBetween(M0, M1), PAST = MONTH.filter(d => d <= today)
const shift = (d, k) => { const x = new Date(`${d}T12:00:00`); x.setDate(x.getDate() + k); return iso(x) }
const WEEKS = [[1, 7], [8, 14], [15, 21], [22, MONTH.length]].map(([a, b], i) => ({ n: i + 1, days: MONTH.slice(a - 1, b) }))

const PEOPLE = TEAMS.flatMap(t => reportPeople(t.uuid).map(p => ({ p, team: t, name: p.name })))
// Each person's spend is split over their ad accounts by a fixed weight (first account carries more).
// Live demo: real spend per ad account and day ([account key, date, cost VND]).
const ACC_DAY = new Map((LIVE?.acc_days ?? []).map(([k, d, c]) => [`${k}/${d}`, c]))
const accCost = (a, days) => days.reduce((t, d) => t + (ACC_DAY.get(`${a.platform}:${a.account_id}/${d}`) ?? 0), 0)
const ACC = ACCOUNTS.filter(a => a.employee_uuid).map(a => {
  const mine = ACCOUNTS.filter(x => x.employee_uuid === a.employee_uuid), i = mine.indexOf(a)
  return { a, who: PEOPLE.find(x => x.p.uuid === a.employee_uuid), w: mine.length === 1 ? 1 : i === 0 ? 0.62 : 0.38 }
}).filter(x => x.who)

const sum = (list, days) => { const z = { c: 0, s: 0, o: 0, idle: 0 }; for (const x of list) for (const d of days) { const k = dayCell(x.p, d); if (k) { z.c += k.ad_cost; z.s += k.value; z.o += k.count; if (!k.count && k.ad_cost) z.idle += k.ad_cost } } return z }
const label = days => days.length === 1 ? `ngày ${dd(days[0])}` : `${dd(days[0])}–${dd(days.at(-1))}`

/* ── Parsing ───────────────────────────────────────────────── */
function amountOf(f) {
  const re = /(\d+(?:[.,]\d+)*)\s*(ty|ti|trieu|tr|cu|k|nghin|ngan|vnd|dong|d)?(?![a-z])/g
  let m
  while ((m = re.exec(f))) {
    const raw = m[1], unit = m[2] || ''
    const mul = /^t[yi]$/.test(unit) ? 1e9 : /^(trieu|tr|cu)$/.test(unit) ? 1e6 : /^(k|nghin|ngan)$/.test(unit) ? 1e3 : 1
    const decimal = mul > 1 && /^\d+[.,]\d{1,2}$/.test(raw)
    const v = decimal ? parseFloat(raw.replace(',', '.')) : parseInt(raw.replace(/[.,]/g, ''), 10)
    if (mul > 1 || String(v).length >= 6) return { v: v * mul, text: m[0] }
  }
  return null
}
const day = (d, m, y = Y) => { const D = +d, Mo = +m; return D >= 1 && D <= 31 && Mo >= 1 && Mo <= 12 ? `${y}-${String(Mo).padStart(2, '0')}-${String(D).padStart(2, '0')}` : null }
function periodOf(f) {
  const D = '(?<!\\d)(\\d{1,2})\\s*(?:[/\\-.]|\\s+thang\\s+)(\\d{1,2})(?:[/\\-.](\\d{4}))?(?!\\d)'
  let m = f.match(new RegExp(`${D}\\s*(?:den|toi|->|–|-)\\s*(?:ngay\\s*)?${D}`))
  if (m) { const a = day(m[1], m[2], m[3]), b = day(m[4], m[5], m[6]); if (a && b) return { days: daysBetween(a, b), name: label(daysBetween(a, b)) } }
  m = f.match(/tu\s*(?:ngay\s*)?(\d{1,2})\s*(?:den|toi|-)\s*(?:ngay\s*)?(\d{1,2})(?!\d)(?:\s*thang\s*(\d{1,2}))?/)
  if (m) { const mo = m[3] || today.slice(5, 7), a = day(m[1], mo), b = day(m[2], mo); if (a && b) return { days: daysBetween(a, b), name: label(daysBetween(a, b)) } }
  m = f.match(new RegExp(D)) || f.match(/ngay\s*(\d{1,2})(?!\d)()/)
  if (m) { const d = day(m[1], m[2] || today.slice(5, 7), m[3]); if (d) return { days: [d], name: `ngày ${dd(d)}` } }
  if (/hom qua/.test(f)) return { days: [shift(today, -1)], name: `hôm qua (${dd(shift(today, -1))})` }
  if (/hom nay/.test(f)) return { days: [today], name: `hôm nay (${dd(today)}, tới giờ)` }
  m = f.match(/tuan\s*([1-4])/); if (m) { const w = WEEKS[+m[1] - 1]; return { days: w.days, name: `Tuần ${w.n} (${label(w.days)})` } }
  if (/tuan nay/.test(f)) { const w = WEEKS.find(w => w.days.includes(today)); return { days: w.days, name: `tuần này (${label(w.days)})` } }
  if (/7 ngay/.test(f)) { const d = daysBetween(shift(today, -6), today); return { days: d, name: `7 ngày (${label(d)})` } }
  if (/thang nay|thang \d+|luy ke/.test(f)) return { days: PAST, name: `tháng ${today.slice(5, 7)} (tới ${dd(today)})` }
  return null
}
const teamOf = f => TEAMS.find(t => { const n = fold(t.name.replace(/^Team /, '')); return f.includes(n) || new RegExp(`(?<![a-z])${t.code.toLowerCase()}(?![a-z0-9])`).test(f) || (t.code === 'TH' && /thai/.test(f)) || (t.code === 'MY' && /malay/.test(f)) })
// Full name anywhere, or "của <tên>" (a bare given name alone would catch words like "bao nhiêu", "tuần").
const personOf = f => PEOPLE.find(x => f.includes(fold(x.name))) || PEOPLE.find(x => new RegExp(`cua\\s+(?:anh |chi |ban )?${fold(x.name.split(' ').pop())}(?![a-z])`).test(f))

/* ── Answers ───────────────────────────────────────────────── */
function whoIs(target, f, period) {
  const metric = /doanh so|doanh thu/.test(f) && !/chi phi/.test(f) ? 's' : 'c'
  const word = metric === 's' ? 'Doanh số' : 'Chi phí'
  const prev = monthBounds(shift(M0, -1).slice(0, 7)), PREV = daysBetween(prev.from, prev.to)
  const periods = period ? [period] : [{ days: PAST, name: `tháng ${today.slice(5, 7)}` }, { days: PREV, name: `tháng ${prev.from.slice(5, 7)}` }, { days: daysBetween(prev.from, today), name: `từ ${dd(prev.from)} tới nay` }, ...WEEKS.filter(w => w.days[0] <= today).map(w => ({ days: w.days.filter(d => d <= today), name: `Tuần ${w.n}` })), ...PAST.map(d => ({ days: [d], name: `ngày ${dd(d)}` }))]
  const owners = [
    ...PEOPLE.map(x => ({ kind: 'Nhân sự', name: x.name, sub: x.team.name.replace(/^Team /, ''), list: [x], w: 1 })),
    ...ACC.map(x => ({ kind: 'Tài khoản QC', acc: x.a, name: x.a.name, sub: `${x.who.name} · ${x.a.platform === 'google' ? 'Google' : 'Facebook'}`, list: [x.who], w: x.w })),
    ...[...new Set(TEAMS.map(t => t.market))].filter(m => TEAMS.filter(t => t.market === m).length > 1).map(m => ({ kind: 'Thị trường', name: m, sub: TEAMS.filter(t => t.market === m).map(t => t.code).join(' + '), list: PEOPLE.filter(x => x.team.market === m), w: 1 })),
    ...TEAMS.map(t => ({ kind: 'Team', name: t.name, sub: 'cả Team', list: PEOPLE.filter(x => x.team.uuid === t.uuid), w: 1 })),
    { kind: 'Công ty', name: 'Tất cả Team', sub: '', list: PEOPLE, w: 1 },
  ]
  const hits = []
  for (const o of owners) {
    if (metric === 's' && o.kind === 'Tài khoản QC') continue
    for (const p of periods) { const v = LIVE && o.acc ? accCost(o.acc, p.days) : sum(o.list, p.days)[metric] * o.w; if (v) hits.push({ o, p, v, gap: v - target }) }
  }
  hits.sort((a, b) => Math.abs(a.gap) - Math.abs(b.gap))
  // The same owner with the same amount under two periods (no spend in the earlier one) shows once.
  const seen = new Set(), uniq = hits.filter(h => { const k = h.o.name + '|' + Math.round(h.v); if (seen.has(k)) return false; seen.add(k); return true })
  const top = uniq.slice(0, 4), best = top[0]
  if (!best) return { html: `Chưa có số liệu ${word.toLowerCase()} trong kỳ này.` }
  const near = Math.abs(best.gap) / target
  const head = near <= 0.005 ? `${word} <b>${vnd(best.v)}</b> là của <b>${best.o.name}</b>${best.o.sub ? ` (${best.o.sub})` : ''}, ${best.p.name}.`
    : near <= 0.03 ? `Khớp nhất với <b>${tr(target)}</b>: <b>${best.o.name}</b>${best.o.sub ? ` (${best.o.sub})` : ''}, ${best.p.name}: <b>${vnd(best.v)}</b> (lệch ${best.gap > 0 ? '+' : ''}${tr(best.gap)}).`
    : `Không có khoản ${word.toLowerCase()} nào đúng <b>${tr(target)}</b>${period ? ` trong ${period.name}` : ''}. Gần nhất:`
  return {
    html: head,
    table: [['Ai / kỳ', word]].concat(top.map(h => [`${h.o.name}<small>${h.o.kind}${h.o.sub ? ' · ' + h.o.sub : ''} · ${h.p.name}</small>`, `${tr(h.v)}<small>lệch ${h.gap > 0 ? '+' : ''}${tr(h.gap)}</small>`])),
    after: 'Tìm trên nhân sự, tài khoản QC, Team và công ty; theo ngày, tuần và cả tháng.',
    acts: [['Mở Chi phí', 'goto:cost']],
  }
}
function total(f, period) {
  const t = teamOf(f), x = personOf(f)
  const days = period.days.filter(d => d <= today)
  if (!days.length) return { html: `${period.name[0].toUpperCase() + period.name.slice(1)} chưa tới, chưa có số liệu.` }
  const scope = x ? [x] : t ? PEOPLE.filter(p => p.team.uuid === t.uuid) : PEOPLE
  const all = sum(scope, days)
  const who = x ? `<b>${x.name}</b>` : t ? `<b>${t.name}</b>` : 'Tổng'
  const askS = /doanh so|doanh thu/.test(f) && !/chi phi/.test(f)
  const head = askS ? `${who} doanh số ${period.name}: <b>${vnd(all.s)}</b>` : `${who} chi phí ${period.name}: <b>${vnd(all.c)}</b>`
  const rows = x ? days.length > 1 ? days.slice(-10).map(d => { const z = sum([x], [d]); return [dd(d), tr(z.c), tr(z.s), pc(z.c, z.s)] }) : []
    : t ? scope.map(p => { const z = sum([p], days); return [p.name, tr(z.c), tr(z.s), pc(z.c, z.s)] }).filter(r => r[1] !== '0 tr')
    : TEAMS.map(tm => { const z = sum(PEOPLE.filter(p => p.team.uuid === tm.uuid), days); return [tm.name.replace(/^Team /, ''), tr(z.c), tr(z.s), pc(z.c, z.s)] })
  return {
    html: `${head}<div style="margin-top:4px;color:var(--t-ink-3);font-size:12.5px">${askS ? `Chi phí ${tr(all.c)}` : `Doanh số ${tr(all.s)}`} · ${all.o.toLocaleString('vi-VN')} đơn · %CPQC ${pc(all.c, all.s)}</div>`,
    table: rows.length ? [[x ? 'Ngày' : t ? 'Nhân sự' : 'Team', 'Chi phí', 'Doanh số', '%CPQC']].concat(rows, x ? [] : [['<b>Tổng</b>', `<b>${tr(all.c)}</b>`, `<b>${tr(all.s)}</b>`, `<b>${pc(all.c, all.s)}</b>`]]) : null,
    after: days.includes(today) ? 'Hôm nay mới tính tới giờ này.' : '',
    acts: [['Mở Chi phí', 'goto:cost']],
  }
}
function reconcile(f, period) {
  const days = (period?.days ?? PAST).filter(d => d <= today), name = period?.name ?? `tháng ${today.slice(5, 7)}`
  const rows = TEAMS.map(t => { const z = sum(PEOPLE.filter(p => p.team.uuid === t.uuid), days); return { t, z } })
  const over = [], idle = []
  // A Team with no revenue source at all (no orders in the period) is named once, not listed person by person.
  const noSales = new Set(rows.filter(r => !r.z.s && r.z.c).map(r => r.t.uuid))
  for (const x of PEOPLE) {
    if (noSales.has(x.team.uuid)) continue
    const z = sum([x], days); if (z.s && z.c / z.s * 100 >= LIMIT) over.push(`${x.name} ${pc(z.c, z.s)}`)
    for (const d of days) { const k = dayCell(x.p, d); if (k && !k.count && k.ad_cost) idle.push(`${x.name} ${dd(d)} (${tr(k.ad_cost)})`) }
  }
  const all = rows.reduce((a, r) => ({ c: a.c + r.z.c, s: a.s + r.z.s }), { c: 0, s: 0 })
  return {
    html: `Đối soát ${name}: chi phí <b>${tr(all.c)}</b>, doanh số <b>${tr(all.s)}</b>, %CPQC <b>${pc(all.c, all.s)}</b>.`,
    table: [['Team', 'Chi phí', 'Doanh số', '%CPQC']].concat(rows.map(r => [r.t.name.replace(/^Team /, ''), tr(r.z.c), tr(r.z.s), pc(r.z.c, r.z.s)])),
    after: `<ul style="margin:4px 0 0;padding-left:18px"><li>Vượt ngưỡng ${LIMIT}%: ${over.length ? `<b>${over.join(', ')}</b>` : 'không ai'}</li><li>Có chi phí, không có đơn: ${idle.length ? `<b>${idle.length} ngày</b> · ${idle.slice(0, 3).join('; ')}${idle.length > 3 ? '…' : ''}` : 'không có'}</li>${noSales.size ? `<li>Chưa có nguồn doanh số: <b>${rows.filter(r => noSales.has(r.t.uuid)).map(r => r.t.name.replace(/^Team /, '')).join(', ')}</b></li>` : ''}</ul>`,
    acts: [['Mở Chi phí', 'goto:cost']],
  }
}

/** Returns an answer, or null when the question is not about cost / revenue figures. */
export function ledger(q) {
  const f = fold(q)
  const amount = amountOf(f)
  const rest = amount ? f.replace(amount.text, ' ') : f
  const period = periodOf(rest)
  const money = /chi phi|doanh so|doanh thu|cpqc|tien|bao nhieu|tong|ngan sach|quang cao/.test(f)
  if (/doi soat|khop|lech/.test(f)) return reconcile(f, period)
  if (amount && (money || /cua ai|la ai|ai |khoan nao|o dau/.test(f))) return whoIs(amount.v, f, period)
  if (period && (money || /\d/.test(rest)) && !/lich|hop|gap|don hom nay|tom tat/.test(f)) return total(f, period)
  return null
}
export const LEDGER_CHIPS = ['Chi phí 300 triệu là của ai?', 'Ngày 7/12 tổng chi phí bao nhiêu?', 'Đối soát tháng này']
