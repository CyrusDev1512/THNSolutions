// @ts-nocheck
// Answers of the Tổng quan chat. On the live demo every CRM answer is counted from the Worker's figures (/api/live);
// sample answers (chat-data.ts) are used only for ERP, whose screens are sample too, and off the Worker.
//
// One kind of question = one entry of INTENTS: the words that call it and a builder that returns an answer in the
// chat's contract (chat-data.ts header; citations as in sources.ts), or null when the figures cannot answer it.
// Adding a question means adding an entry. A builder says only what the figures show: no reason it cannot count,
// no action the demo cannot take. scope on a citation tells the screen where to stand (Team, filter, open row).
import { LIVE } from './source'
import { pick, PULSE, SUGGEST, MISS } from './chat-data'
import { rnDeep } from './names'

const N = (v, d = 0) => (+v || 0).toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d })
const tr = v => Math.abs(v) >= 1e9 ? N(v / 1e9, 2) + ' tỷ' : N(v / 1e6, 1) + ' tr'
const big = tr
const pc = v => v == null ? '—' : N(v, 1) + '%'
const dong = v => N(Math.round(v / 1000) * 1000) + ' đ'
const vnDay = ms => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const day = n => vnDay(Date.now() + n * 86400e3)
const days = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => day(from + i))
const dm = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7)
const hm = iso => iso ? new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString().slice(11, 16) : ''
// %CPQC needs both sides: no revenue, or no cost read yet, gives no figure rather than 0% or infinity.
const rate = x => x && x.v > 0 && x.c > 0 ? x.c / x.v * 100 : null
const change = (a, b) => b > 0 ? (a - b) / b * 100 : null
const moved = v => v >= 0 ? 'tăng' : 'giảm'
const last = name => name.trim().split(/\s+/).pop()
const KIND = { ok: ['Đã tính', 'ok'], unheld: ['Chưa nhận diện', 'warn'], wait: ['Chờ đặt giá', ''], cancel: ['Đã huỷ', 'bad'] }
const PF = { facebook: ['Facebook', 'crm.facebook'], google: ['Google', 'crm.google'] }

/** The figures of one question, read fresh from LIVE (the page swaps LIVE's rows in place every 10 minutes). */
function figures(fold, L) {
  const team = new Map(LIVE.teams.map(t => [t.uuid, t])), person = new Map(LIVE.people.map(p => [p.uuid, p]))
  const real = p => p && !String(p.uuid).startsWith('unk:')
  const teamOf = pid => String(pid).startsWith('unk:') ? String(pid).slice(4) : person.get(pid)?.team_uuid
  const tname = id => team.get(id)?.name ?? ''
  const t0 = day(0), m0 = t0.slice(0, 8) + '01', mm = +t0.slice(5, 7)
  /** Orders, revenue and cost of the rows keep() lets through, between two days. */
  const tot = (keep, from, to = from) => { const x = { n: 0, v: 0, c: 0 }
    for (const [p, d, n, v, c] of LIVE.days) if (d >= from && d <= to && keep(p)) { x.n += n; x.v += v; x.c += c }
    return x }
  const all = () => true
  /** Real people with figures in the range, each with its Team and %CPQC. */
  const people = (from, to = from) => { const by = new Map()
    for (const [p, d, n, v, c] of LIVE.days) { if (d < from || d > to || !real(person.get(p))) continue
      const x = by.get(p) ?? { p: person.get(p), team: teamOf(p), n: 0, v: 0, c: 0 }; x.n += n; x.v += v; x.c += c; by.set(p, x) }
    return [...by.values()].map(x => ({ ...x, r: rate(x) })) }
  const tone = r => r == null ? '' : r >= L ? 'bad' : r >= L - 3 ? 'warn' : ''
  const intake = d => { const r = (LIVE.intake ?? []).find(x => x[0] === d); return r ? { all: r[1], wait: r[2], cancel: r[3], ok: r[4] } : null }
  const orders = () => (LIVE.orders ?? []).filter(o => vnDay(Date.parse(o[4])) === t0).sort((a, b) => a[4] < b[4] ? 1 : -1)
  const kindOf = o => o[5] === '6' ? 'cancel' : !o[6] ? 'wait' : o[2] ? 'ok' : 'unheld'
  /** Ad accounts with their cost today, yesterday, this month and per day. */
  const accounts = platform => { const by = new Map()
    for (const [k, d, c] of LIVE.acc_days) { const x = by.get(k) ?? new Map(); x.set(d, (x.get(d) ?? 0) + c); by.set(k, x) }
    return LIVE.accounts.filter(a => !platform || a.platform === platform).map(a => { const x = by.get(`${a.platform}:${a.account_id}`) ?? new Map()
      let month = 0; for (const [d, c] of x) if (d >= m0) month += c
      return { ...a, who: person.get(a.employee_uuid)?.name ?? '', today: x.get(t0) ?? 0, yday: x.get(day(-1)) ?? 0, month, at: d => x.get(d) ?? 0 } }) }
  // A person is named in full, or by the last word of the name right after "của / về / cho" or at the start
  // ("CPQC của Huy", "Huy chạy sao?"); a last name alone elsewhere is too often an ordinary word ("đang" is Đăng).
  const who = f => { const ps = LIVE.people.filter(real)
    return ps.find(p => f.includes(fold(p.name))) ?? (() => { const hit = ps.filter(p => { const k = fold(last(p.name))
      return k.length > 1 && new RegExp(`(^|\\b(cua|ve|cho)\\s+)${k}\\b`).test(f) })
      return hit.length === 1 ? hit[0] : null })() }
  // Who costs most over the limit: cost above what the limit allows on that revenue (a high % on a small spend ranks low).
  const over = x => x.c - x.v * L / 100
  const worst = () => people(m0, t0).filter(x => x.r != null && x.r >= L).sort((a, b) => over(b) - over(a))[0] ?? null
  /** Today's %CPQC, once the day has enough revenue to mean something (a third of an average day); null before. */
  const todayRate = () => { const z = tot(all, t0), wk = tot(all, day(-7), day(-1)).v / 7; return z.v >= wk / 3 ? rate(z) : null }
  /** Things the owner should look at, most urgent first: [kind, item for the alerts block, citation row]. */
  const issues = () => { const out = [], ppl = people(m0, t0)
    for (const x of ppl.filter(x => x.r != null && x.r >= L).sort((a, b) => over(b) - over(a)))
      out.push(['person', { t: 'bad', h: x.p.name, v: '%CPQC ' + pc(x.r), d: `${tname(x.team)}, chi ${tr(x.c)} tháng này`, at: '', ask: `Vì sao CPQC của ${x.p.name} cao?` }, x])
    for (const a of LIVE.alerts ?? []) out.push(['source', a.source === 'pos'
      ? { t: 'warn', h: `POS ${a.name}`, v: `Chậm ${a.behind >= 7200 ? Math.round(a.behind / 3600) + ' giờ' : Math.round(a.behind / 60) + ' phút'}`, d: 'Chưa đọc được đơn mới', at: '', ask: 'Kết nối ra sao?' }
      : { t: 'bad', h: `${PF[a.source]?.[0] ?? a.source} Ads`, v: `${a.failed}/${a.of} tài khoản lỗi`, d: a.err || 'Không đọc được chi phí', at: '', ask: 'Kết nối ra sao?' }])
    const gone = ppl.filter(x => x.c > 0 && tot(p => p === x.p.uuid, day(-7), day(-3)).c > 0 && !tot(p => p === x.p.uuid, day(-2), day(0)).c)
    for (const x of gone) out.push(['stop', { t: 'warn', h: x.p.name, v: 'Ngừng chạy', d: `${tname(x.team)}, không có chi phí từ ${dm(day(-2))}`, at: '' }, x])
    const un = tot(p => String(p).startsWith('unk:'), t0)
    if (un.n) out.push(['unheld', { t: 'warn', h: 'Đơn chưa nhận diện', v: `${N(un.n)} đơn`, d: `${tr(un.v)} doanh số hôm nay chưa có người`, at: '', ask: 'Đơn hôm nay' }])
    return out }
  return { L, t0, m0, mm, team, person, real, teamOf, tname, tot, all, people, tone, intake, orders, kindOf, accounts, who, worst, todayRate, issues, at: hm(LIVE.synced_at) }
}

/* ── Citation rows, one shape per source (sources.ts) ── */
const repRows = (x, list) => list.map(r => [r.p.name, x.tname(r.team), tr(r.c), tr(r.v), [pc(r.r), x.tone(r.r)]])
/** The records of the Team holding most of them first: the full screen shows one Team, and opens on that one. */
const teamFirst = (list, teamOf) => { const n = new Map(); for (const r of list) n.set(teamOf(r), (n.get(teamOf(r)) ?? 0) + 1)
  return [...list].sort((a, b) => n.get(teamOf(b)) - n.get(teamOf(a))) }
const repCite = (x, list, title, total = list.length) => { const l = teamFirst(list, r => r.team)
  return { src: 'crm.report', title, total, rows: repRows(x, l.slice(0, 8)), scope: { team: l[0]?.team } } }
const dayCite = (x, p, ds) => ({ src: 'crm.report', title: `${p.name}, ${ds.length} ngày gần đây`, total: ds.length, unit: 'ngày', keys: [p.name], scope: { team: p.team_uuid, open: p.uuid },
  cols: [['Ngày'], ['Chi phí', 'num'], ['Doanh số', 'num'], ['%CPQC', 'st']],
  rows: [...ds].reverse().map(d => { const y = x.tot(q => q === p.uuid, d); return [dm(d), tr(y.c), tr(y.v), [pc(rate(y)), x.tone(rate(y))]] }) })
const ordCite = (x, list, title, total, kind) => ({ src: 'crm.orders', title, total, keys: list.slice(0, 8).map(o => String(o[0])), scope: { kind: kind ?? x.kindOf(list[0] ?? []) },
  cols: [['Mã đơn'], ['Người chạy'], ['Giờ'], ['Giá trị', 'num'], ['Trạng thái', 'st']],
  rows: list.slice(0, 8).map(o => ['#' + o[0], x.person.get(o[2])?.name ?? 'Chưa nhận diện', hm(o[4]), o[7] ? N(o[7]) + ' đ' : 'Chưa có giá', KIND[x.kindOf(o)]]) })
const accCite = (x, all, platform, title, state, list = teamFirst(all, a => a.team_uuid)) => ({ src: PF[platform][1], title, total: list.length, keys: list.slice(0, 8).map(a => String(a.account_id)), scope: { team: list[0]?.team_uuid, ...(state === 'idle' ? { idle: 1 } : {}) },
  rows: list.slice(0, 8).map(a => [a.name || a.account_id, a.who || x.tname(a.team_uuid), tr(a.today), state === 'idle' ? ['Đứng từ ' + dm(day(-1)), 'warn'] : a.today ? ['Đang chạy', 'ok'] : ['Chưa chạy hôm nay', '']]) })
/** The issues in words for an answer, grouped by kind, with a citation behind each group. */
function needs(x, is) {
  const kind = k => is.filter(i => i[0] === k), ps = kind('person'), st = kind('stop'), sr = kind('source'), un = kind('unheld')
  return {
    parts: [ps.length && `[**${ps.length} người**](ps) vượt ngưỡng %CPQC`, st.length && `[**${st.length} người**](st) ngừng chạy`,
      sr.length && `[**${sr.length} nguồn**](sr) đang chậm hoặc lỗi`, un.length && `**${un[0][1].v}** chưa nhận diện`].filter(Boolean),
    cites: { ...(ps.length ? { ps: repCite(x, ps.map(i => i[2]), `${ps.length} người vượt ngưỡng ${x.L}%`, ps.length) } : {}),
      ...(st.length ? { st: repCite(x, st.map(i => i[2]), `${st.length} người ngừng chạy`, st.length) } : {}),
      ...(sr.length ? { sr: { src: 'crm.connect', title: `${sr.length} nguồn chậm hoặc lỗi`, total: sr.length, rows: sr.map(([, a]) => [a.h, a.d, '', [a.v, a.t]]) } } : {}) },
    first: ps[0]?.[2].p.name,
  }
}

/* ── The questions ── */
function sum(x) {
  const now = x.tot(x.all, x.t0), y = x.tot(x.all, day(-1)), M = x.tot(x.all, x.m0, x.t0), it = x.intake(x.t0), is = x.issues()
  const r = x.todayRate(), ry = rate(y), od = x.orders(), ppl = x.people(x.t0).filter(p => p.v > 0 || p.c > 0), need = needs(x, is)
  const w = days(-7, -1)
  return {
    src: [['crm.orders', `${N(it?.all ?? now.n)} đơn`], ...Object.keys(PF).filter(k => x.accounts(k).length).map(k => [PF[k][1], `${x.accounts(k).length} tài khoản`]), ['crm.report', `${ppl.length} nhân sự`]],
    lead: `Đến **${x.at}** hôm nay POS gửi về [**${N(it?.all ?? now.n)} đơn**](od), doanh số [**${tr(now.v)}**](rv)`
      + (r != null ? `, %CPQC [**${pc(r)}**](cp)${ry != null ? ` (hôm qua cả ngày **${pc(ry)}**)` : ''}.` : '.')
      + ` Tháng ${x.mm} tới giờ doanh số **${big(M.v)}**${rate(M) != null ? `, %CPQC **${pc(rate(M))}**` : ''}.`
      + (need.parts.length ? ` Cần xem: ${need.parts.join(', ')}.` : ' Hiện chưa có việc gì cần anh xem.'),
    cites: { od: ordCite(x, od, `${N(it?.all ?? now.n)} đơn hôm nay`, it?.all ?? now.n, 'ok'),
      rv: repCite(x, [...ppl].sort((a, b) => b.v - a.v), 'Doanh số hôm nay theo người'),
      cp: repCite(x, [...ppl].filter(p => p.v > 0).sort((a, b) => b.r - a.r), '%CPQC hôm nay theo người'),
      ...need.cites },
    blocks: [
      { kind: 'kpi', items: [['Đơn hôm nay', N(it?.all ?? now.n), it ? `${N(it.ok)} đã tính` : '', ''], ['Doanh số', tr(now.v), '', ''], ['Chi phí QC', tr(now.c), '', ''],
        r != null ? ['%CPQC', pc(r), ry != null ? `${r >= ry ? '▲' : '▼'} ${N(Math.abs(r - ry), 1)} điểm so với hôm qua` : '', ry != null ? (r > ry ? 'bad' : 'good') : ''] : ['%CPQC hôm qua', pc(ry), '', x.tone(ry)]] },
      { kind: 'line', title: 'Doanh số và chi phí 7 ngày', u: ' tr', d: 1, x: w.map(dm), series: [
        { n: 'Doanh số', data: w.map(d => x.tot(x.all, d).v / 1e6), hi: true }, { n: 'Chi phí', data: w.map(d => x.tot(x.all, d).c / 1e6) }] },
      ...(is.length ? [{ kind: 'alerts', title: 'Cần xem', items: is.slice(0, 4).map(i => i[1]) }] : []),
    ],
    acts: ['crm.report'],
    next: ['Có cảnh báo nào?', '%CPQC ra sao?', 'Đơn hôm nay'],
  }
}

function cpqc(x) {
  const M = x.tot(x.all, x.m0, x.t0), w = days(-7, -1), L = x.L, rt = x.todayRate()
  const teams = LIVE.teams.map(t => { const k = p => x.teamOf(p) === t.uuid, m = x.tot(k, x.m0, x.t0)
    return { t, m, r: rate(m), line: w.map(d => rate(x.tot(k, d))) } }).filter(t => t.m.v > 0)
  if (!teams.length) return null
  const over = teams.filter(t => t.r >= L), drawn = teams.filter(t => t.line.every(v => v != null))
  // The Team whose %CPQC climbs fastest over the week, and when it would reach the limit at that pace.
  const slope = a => { const n = a.length, mx = (n - 1) / 2, my = a.reduce((s, v) => s + v, 0) / n
    return a.reduce((s, v, i) => s + (i - mx) * (v - my), 0) / a.reduce((s, _, i) => s + (i - mx) ** 2, 0) }
  const rise = drawn.map(t => ({ ...t, k: slope(t.line) })).filter(t => t.k > 0.15).sort((a, b) => b.k - a.k)[0]
  const steps = rise && rise.line.at(-1) < L ? Math.ceil((L - rise.line.at(-1)) / rise.k) : 0
  const proj = steps && steps <= 7 ? Array.from({ length: steps }, (_, i) => +(rise.line.at(-1) + rise.k * (i + 1)).toFixed(1)) : null
  const ppl = x.people(x.m0, x.t0).filter(p => p.v > 0).sort((a, b) => b.r - a.r)
  const inTeam = t => ppl.filter(p => p.team === t.t.uuid)
  const why = rise ? inTeam(rise).map(p => { const a = x.tot(q => q === p.p.uuid, day(-3), day(-1)), b = x.tot(q => q === p.p.uuid, day(-6), day(-4))
    return { p, a, b, dc: a.c - b.c } }).filter(z => z.dc > 0).sort((u, v) => v.dc - u.dc).slice(0, 3) : []
  return {
    src: [...Object.keys(PF).filter(k => x.accounts(k).length).map(k => [PF[k][1], `${x.accounts(k).length} tài khoản`]), ['crm.report', `${ppl.length} nhân sự`]],
    lead: `%CPQC tháng ${x.mm} tới giờ là [**${pc(rate(M))}**](cp), ${rate(M) >= L ? 'đang trên' : 'dưới'} ngưỡng **${L}%**.`
      + (over.length ? ` [**${over.length} Team**](ov) đang vượt ngưỡng: ${over.map(t => t.t.name).join(', ')}.` : ` Cả ${teams.length} Team đều dưới ngưỡng.`)
      + (rise ? ` [**${rise.t.name}**](up) tăng 7 ngày qua, từ ${pc(rise.line[0])} lên **${pc(rise.line.at(-1))}**${proj ? `; cứ đà này khoảng **${dm(day(steps - 1))}** sẽ chạm ngưỡng` : ''}.` : ''),
    cites: { cp: repCite(x, ppl, `%CPQC tháng ${x.mm} theo người`),
      ...(over.length ? { ov: repCite(x, ppl.filter(p => over.some(t => t.t.uuid === p.team)), `Nhân sự các Team vượt ngưỡng`) } : {}),
      ...(rise ? { up: repCite(x, inTeam(rise), `${rise.t.name}, %CPQC tháng ${x.mm}`) } : {}) },
    blocks: [
      { kind: 'kpi', items: [['%CPQC tháng', pc(rate(M)), '', ''], ['Chi phí QC', tr(M.c), '', ''], ['Doanh số', tr(M.v), '', ''], rt != null ? ['Hôm nay', pc(rt), '', x.tone(rt)] : ['Hôm qua', pc(rate(x.tot(x.all, day(-1)))), '', x.tone(rate(x.tot(x.all, day(-1))))]] },
      ...(drawn.length ? [{ kind: 'line', title: `%CPQC theo Team, 7 ngày${proj ? ' và dự báo' : ''}`, u: '%', d: 1, x: w.map(dm), lim: L,
        ...(proj ? { xp: proj.map((_, i) => dm(day(i))) } : {}),
        series: drawn.map(t => ({ n: t.t.name, data: t.line.map(v => +v.toFixed(1)), ...(t === rise || (rise && t.t.uuid === rise.t.uuid) ? { hi: true, ...(proj ? { proj } : {}) } : {}) })) }] : []),
      { kind: 'bars', title: `Tháng ${x.mm} theo Team`, u: '%', d: 1, lim: L, max: Math.max(L + 4, ...teams.filter(t => t.r != null).map(t => t.r)) * 1.05,
        rows: teams.filter(t => t.r != null).sort((a, b) => b.r - a.r).map(t => ({ n: t.t.name, v: +t.r.toFixed(1), s: `${tr(t.m.c)} trên ${tr(t.m.v)}`, t: x.tone(t.r) })) },
      ...(why.length ? [{ kind: 'why', title: `Vì sao ${rise.t.name} tăng`, items: why.map(z => [z.p.p.name,
        `chi ${tr(z.a.c)} trong 3 ngày gần đây, ${moved(1)} ${tr(z.dc)} so với 3 ngày trước${z.b.v > 0 ? `; doanh số ${moved(z.a.v - z.b.v)} ${N(Math.abs(change(z.a.v, z.b.v)))}%` : ''}.`]) }] : []),
    ],
    acts: ['crm.report'],
    next: [x.worst() ? `Vì sao CPQC của ${x.worst().p.name} cao?` : 'Top doanh số', 'Có cảnh báo nào?', 'Top doanh số'],
  }
}

function person(x, f) {
  const p = x.who(f) ?? (/vi sao|tai sao/.test(f) && x.worst()?.p); if (!p) return null
  const me = q => q === p.uuid, M = x.tot(me, x.m0, x.t0), r = rate(M), w = days(-8, 0), L = x.L
  const a = x.tot(me, day(-3), day(-1)), b = x.tot(me, day(-6), day(-4)), dc = change(a.c, b.c), dv = change(a.v, b.v)
  const cpo = (z => z.n ? z.c / z.n : null), ca = cpo(a), cb = cpo(b)
  const acc = Object.keys(PF).flatMap(k => x.accounts(k)).filter(z => z.employee_uuid === p.uuid)
    .map(z => ({ ...z, wk: days(-6, 0).reduce((s, d) => s + z.at(d), 0) })).sort((u, v) => v.wk - u.wk)
  const why = [dc != null && ['Chi phí', `3 ngày gần đây ${tr(a.c)}, ${moved(dc)} ${N(Math.abs(dc))}% so với 3 ngày trước.`],
    dv != null && ['Doanh số', `3 ngày gần đây ${tr(a.v)}, ${moved(dv)} ${N(Math.abs(dv))}%.`],
    ca != null && cb != null && ['Giá mỗi đơn', `từ ${dong(cb)} ${ca >= cb ? 'lên' : 'xuống'} ${dong(ca)}.`]].filter(Boolean)
  return {
    src: [...(acc.length ? [[PF[acc[0].platform][1], `${acc.length} tài khoản của ${last(p.name)}`]] : []), ['crm.orders', `đơn của ${last(p.name)}`], ['crm.report', `${w.length} ngày`]],
    lead: `[**${p.name}**](me) đang ở **${pc(r)}** tháng này, ${r >= L ? `trên ngưỡng ${L}%` : `dưới ngưỡng ${L}%`}.`
      + (dc != null && dv != null ? ` 3 ngày gần đây chi phí [**${moved(dc)} ${N(Math.abs(dc))}%**](d3) còn doanh số ${moved(dv)} **${N(Math.abs(dv))}%** so với 3 ngày trước đó.` : '')
      + (acc[0]?.wk ? ` Chi nhiều nhất 7 ngày qua là tài khoản [**${acc[0].name || acc[0].account_id}**](a1).` : ''),
    cites: { me: dayCite(x, p, w), d3: dayCite(x, p, days(-6, -1)), ...(acc.length ? { a1: accCite(x, acc, acc[0].platform, `Tài khoản của ${p.name}`) } : {}) },
    blocks: [
      { kind: 'kpi', items: [['Chi phí tháng', tr(M.c), '', ''], ['Doanh số tháng', tr(M.v), '', ''], ['Đơn', N(M.n), '', ''], ['Giá mỗi đơn', M.n ? dong(M.c / M.n) : '—', '', '']] },
      { kind: 'line', title: `Chi phí và doanh số ${w.length} ngày`, u: ' tr', d: 1, x: w.map(dm), series: [
        { n: 'Doanh số', data: w.map(d => x.tot(me, d).v / 1e6) }, { n: 'Chi phí', data: w.map(d => x.tot(me, d).c / 1e6), hi: true, ...(r >= L ? { t: 'bad' } : {}) }] },
      ...(acc.length ? [{ kind: 'table', title: `Tài khoản của ${last(p.name)}`, cols: ['Tài khoản', 'Chi hôm nay', 'Chi 7 ngày', ''],
        rows: acc.slice(0, 6).map(z => [z.name || z.account_id, tr(z.today), tr(z.wk), [PF[z.platform][0], '']]) }] : []),
      ...(why.length ? [{ kind: 'why', title: r >= L ? 'Vì sao' : 'Đáng chú ý', items: why }] : []),
    ],
    acts: ['crm.report', ...(acc.length ? [PF[acc[0].platform][1]] : [])],
    next: ['Có cảnh báo nào?', 'Top doanh số', '%CPQC ra sao?'],
  }
}

function top(x) {
  const M = x.tot(x.all, x.m0, x.t0), ppl = x.people(x.m0, x.t0).filter(p => p.v > 0).sort((a, b) => b.v - a.v), t5 = ppl.slice(0, 5)
  if (!t5.length) return null
  const s5 = t5.reduce((s, p) => s + p.v, 0), share = M.v ? s5 / M.v * 100 : 0, lead2 = change(t5[0].v, t5[1]?.v ?? 0)
  const hot = t5.map((p, i) => ({ p, i })).filter(z => z.p.r >= x.L).sort((a, b) => b.p.r - a.p.r)[0]
  const un = x.tot(q => String(q).startsWith('unk:'), x.m0, x.t0)
  return {
    src: [['crm.orders', `tháng ${x.mm}`], ['crm.report', `${ppl.length} nhân sự`]],
    lead: `Tháng ${x.mm} tới giờ, [**${t5[0].p.name}**](p1) dẫn đầu với **${tr(t5[0].v)}**${lead2 != null ? `, hơn người thứ hai **${N(lead2)}%**` : ''}. [**Top ${t5.length}**](t5) chiếm **${N(share)}%** doanh số cả công ty.`,
    cites: { p1: dayCite(x, t5[0].p, days(-6, 0)), t5: repCite(x, t5, `Top ${t5.length} doanh số tháng ${x.mm}`) },
    blocks: [
      { kind: 'bars', title: `Top ${t5.length} doanh số tháng ${x.mm}`, u: ' tr', d: 1, rank: true, rows: t5.map(p => ({ n: p.p.name, v: +(p.v / 1e6).toFixed(1), s: `${x.tname(p.team)}, %CPQC ${pc(p.r)}`, t: p.r >= x.L ? 'bad' : '' })) },
      { kind: 'kpi', items: [['Doanh số tháng', big(M.v), '', ''], [`Top ${t5.length}`, tr(s5), `${N(share)}% tổng`, ''], ['Người có doanh số', N(ppl.length), '', '']] },
      ...(hot || un.v / (M.v || 1) >= 0.05 ? [{ kind: 'why', title: 'Đáng chú ý', items: [
        ...(hot ? [[hot.p.p.name, `đứng thứ ${hot.i + 1} nhưng %CPQC ${pc(hot.p.r)}, trên ngưỡng ${x.L}%.`]] : []),
        ...(un.v / (M.v || 1) >= 0.05 ? [['Chưa nhận diện', `${tr(un.v)} doanh số tháng này chưa gắn được người (${N(un.v / M.v * 100)}%).`]] : [])] }] : []),
    ],
    acts: ['crm.report'],
    next: [hot ? `Vì sao CPQC của ${hot.p.p.name} cao?` : '%CPQC ra sao?', 'Đơn hôm nay', 'Có cảnh báo nào?'],
  }
}

function orders(x) {
  const it = x.intake(x.t0), iy = x.intake(day(-1)), now = x.tot(x.all, x.t0), od = x.orders(), w = days(-6, 0)
  const all = it?.all ?? now.n, un = x.tot(q => String(q).startsWith('unk:'), x.t0).n
  const of = k => od.filter(o => x.kindOf(o) === k)
  const byTeam = LIVE.teams.map(t => ({ t, z: x.tot(q => x.teamOf(q) === t.uuid, x.t0) })).filter(r => r.z.n).sort((a, b) => b.z.n - a.z.n)
  return {
    src: [['crm.orders', `${N(all)} đơn`], ['crm.pos', `${(LIVE.sources?.pos ?? []).length} shop`]],
    lead: `Hôm nay POS gửi về [**${N(all)} đơn**](od)` + (it ? `: [**${N(it.ok)}**](ok) đã tính doanh số, **${N(it.wait)}** chờ đặt giá${it.cancel ? `, [**${N(it.cancel)}**](cc) đã huỷ` : ''}.` : '.')
      + (iy ? ` Hôm qua cả ngày **${N(iy.all)} đơn**.` : '') + (un ? ` Có [**${N(un)} đơn**](un) chưa biết của ai.` : ''),
    cites: { od: ordCite(x, od, `${N(all)} đơn hôm nay`, all), ok: ordCite(x, of('ok'), `${N(it?.ok ?? 0)} đơn đã tính`, it?.ok ?? 0, 'ok'),
      cc: ordCite(x, of('cancel'), `${N(it?.cancel ?? 0)} đơn đã huỷ`, it?.cancel ?? 0, 'cancel'), un: ordCite(x, of('unheld'), `${N(un)} đơn chưa nhận diện`, un, 'unheld') },
    blocks: [
      { kind: 'kpi', items: [['Đơn hôm nay', N(all), '', ''],
        ['Đã tính', N(it?.ok ?? now.n), '', ''], ['Chờ đặt giá', N(it?.wait ?? 0), '', ''], ['Đã huỷ', N(it?.cancel ?? 0), '', '']] },
      { kind: 'line', title: 'Đơn đã tính 7 ngày', u: '', d: 0, x: w.map(dm), series: [{ n: 'Đơn', data: w.map(d => x.tot(x.all, d).n), hi: true }] },
      ...(byTeam.length ? [{ kind: 'bars', title: 'Hôm nay theo Team', u: ' đơn', d: 0, rows: byTeam.map(r => ({ n: r.t.name, v: r.z.n, s: tr(r.z.v) })) }] : []),
    ],
    acts: ['crm.orders'],
    next: ['Top doanh số', 'Có cảnh báo nào?', 'Kết nối ra sao?'],
  }
}

function conn(x) {
  const log = src => (LIVE.sources?.log ?? []).filter(l => l[0] === src && l[4]).sort((a, b) => a[2] < b[2] ? 1 : -1)[0]
  const bad = new Set((LIVE.alerts ?? []).map(a => a.source === 'pos' ? 'POS ' + a.name : `${PF[a.source]?.[0] ?? a.source} Ads`))
  const now = Date.now() / 1000
  const rows = [
    ...Object.keys(PF).filter(k => x.accounts(k).length).map(k => { const n = `${PF[k][0]} Ads`, a = (LIVE.alerts ?? []).find(z => z.source === k)
      return [n, `${x.accounts(k).length} tài khoản`, hm(log(k)?.[2]) || '—', a ? [`${a.failed}/${a.of} lỗi`, 'bad'] : ['Ổn', 'ok']] }),
    ...(LIVE.sources?.pos ?? []).map(([name, t, at]) => { const lag = at ? Math.round((now - at) / 60) : null, n = 'POS ' + name
      return [n, x.tname(t), at ? hm(new Date(at * 1000).toISOString()) : '—', bad.has(n) ? [lag != null ? `Chậm ${lag} phút` : 'Chưa đọc', 'warn'] : ['Ổn', 'ok']] }),
  ]
  if (!rows.length) return null
  const off = rows.filter(r => r[3][1] !== 'ok'), posAt = Math.min(...(LIVE.sources?.pos ?? []).map(s => +s[2] || Infinity))
  return {
    src: [['crm.connect', `${rows.length} nguồn`], ...Object.keys(PF).filter(k => x.accounts(k).length).map(k => [PF[k][1], `${x.accounts(k).length} tài khoản`])],
    lead: off.length
      ? `[**${off.length} nguồn**](bd) đang chậm hoặc lỗi, [**${rows.length - off.length} nguồn**](cn) còn lại đọc bình thường.`
      : `Cả [**${rows.length} nguồn**](cn) đều đọc bình thường${isFinite(posAt) ? `, POS đã đọc tới **${hm(new Date(posAt * 1000).toISOString())}**` : ''}. Facebook và Google đọc mỗi giờ, POS mỗi phút.`,
    cites: { cn: { src: 'crm.connect', title: `${rows.length} nguồn đang đọc`, total: rows.length, rows: rows.map(r => [r[0], r[1], r[2], r[3]]) },
      ...(off.length ? { bd: { src: 'crm.connect', title: `${off.length} nguồn chậm hoặc lỗi`, total: off.length, rows: off.map(r => [r[0], r[1], r[2], r[3]]) } } : {}) },
    blocks: [{ kind: 'table', cols: ['Nguồn', 'Đang đọc', 'Lần cuối', ''], rows }],
    acts: ['crm.connect'],
    next: ['Facebook Ads đang đọc gì?', 'Có cảnh báo nào?', 'Đơn hôm nay'],
  }
}

function ads(x, platform) {
  const acc = x.accounts(platform); if (!acc.length) return null
  const name = PF[platform][0], run = acc.filter(a => a.today > 0).sort((a, b) => b.today - a.today)
  const idle = acc.filter(a => !a.today && !a.yday && a.month > 0).sort((a, b) => b.month - a.month)
  const T = acc.reduce((s, a) => s + a.today, 0), Mo = acc.reduce((s, a) => s + a.month, 0), all = x.tot(x.all, x.m0, x.t0).c
  const teams = LIVE.teams.map(t => ({ t, a: acc.filter(z => z.team_uuid === t.uuid) })).filter(r => r.a.length).sort((a, b) => b.a.length - a.a.length)
  return {
    src: [[PF[platform][1], `${acc.length} tài khoản`], ['crm.connect', name]],
    lead: `Đang đọc [**${acc.length} tài khoản**](all) ${name} của ${teams.length} Team. Hôm nay [**${run.length} tài khoản**](run) có chi phí, tổng **${tr(T)}**; tháng này **${tr(Mo)}**.`
      + (idle.length ? ` [**${idle.length} tài khoản**](idle) đã chạy trong tháng nhưng từ hôm qua không có chi phí.` : ''),
    cites: { all: accCite(x, [...acc].sort((a, b) => b.month - a.month), platform, `${acc.length} tài khoản ${name}`),
      run: accCite(x, run, platform, `${run.length} tài khoản có chi phí hôm nay`), ...(idle.length ? { idle: accCite(x, idle, platform, `${idle.length} tài khoản đứng từ hôm qua`, 'idle') } : {}) },
    blocks: [
      { kind: 'kpi', items: [['Chi phí hôm nay', tr(T), '', ''], [`Tháng ${x.mm}`, tr(Mo), all ? `${N(Mo / all * 100)}% tổng chi phí` : '', ''], ['Có chi phí hôm nay', `${run.length}/${acc.length}`, '', ''], ['Đứng từ hôm qua', N(idle.length), '', idle.length ? 'bad' : '']] },
      { kind: 'bars', title: 'Tài khoản theo Team', u: '', d: 0, rows: teams.map(r => ({ n: r.t.name, v: r.a.length, s: `${tr(r.a.reduce((s, a) => s + a.today, 0))} hôm nay` })) },
    ],
    acts: [PF[platform][1], 'crm.connect'],
    next: ['Kết nối ra sao?', '%CPQC ra sao?', 'Có cảnh báo nào?'],
  }
}

function warn(x) {
  const is = x.issues()
  if (!is.length) return { src: [['crm.report', 'tháng ' + x.mm], ['crm.connect', 'nguồn']], lead: `Hiện không có việc gì cần xem: không ai vượt ngưỡng **${x.L}%**, các nguồn đều đọc bình thường.`, cites: {}, blocks: [], acts: ['crm.report'], next: ['%CPQC ra sao?', 'Top doanh số', 'Đơn hôm nay'] }
  const need = needs(x, is)
  return {
    src: [['crm.report', `tháng ${x.mm}`], ['crm.connect', 'nguồn'], ['crm.orders', 'hôm nay']],
    lead: `Cần xem: ${need.parts.join(', ')}.`,
    cites: need.cites,
    blocks: [{ kind: 'alerts', items: is.slice(0, 6).map(i => i[1]) }],
    acts: ['crm.report'],
    next: [need.first ? `Vì sao CPQC của ${need.first} cao?` : '%CPQC ra sao?', 'Kết nối ra sao?', 'Đơn hôm nay'],
  }
}

/** Kinds of question, first match wins. words: what the question (lower case, no accents) contains; when: a test on the figures. */
const INTENTS = [
  { when: (f, x) => x.who(f) || (/vi sao|tai sao/.test(f) && /cao|cpqc|chi phi/.test(f)), build: person },
  { words: /canh bao|can xem|van de/, build: warn },
  { words: /facebook|\bfb\b/, build: x => ads(x, 'facebook') },
  { words: /google|\bgg\b/, build: x => ads(x, 'google') },
  { words: /cpqc|chi phi|quang cao/, build: cpqc },
  { words: /top|doanh so|xep hang|gioi nhat/, build: top },
  { words: /ket noi|token|pos|loi|dong bo|nguon/, build: conn },
  { words: /don/, build: orders },
  { words: /tom tat|hom nay|tinh hinh|the nao/, build: sum },
]

const live = p => p === 'crm' && !!LIVE

/** The answer to q on product p. A question no entry answers comes back with miss: true (the chat then asks the model). */
export function answerOf(p, q, fold, limit) {
  if (!live(p)) { const a = pick(p, q, fold); return p === 'erp' ? rnDeep(a) : a }
  const f = fold(q), x = figures(fold, limit())
  for (const it of INTENTS) if (it.words ? it.words.test(f) : it.when(f, x)) { const a = it.build(x, f); if (a) return a }
  return { ...MISS(p), next: suggest(p, fold, limit).map(s => s[1]).slice(0, 3) }
}

/** Today's figures under the greeting: [text before, figure, text after, the question it asks]. */
export function pulse(p, fold, limit) {
  if (!live(p)) return PULSE[p]
  const x = figures(fold, limit()), it = x.intake(x.t0), is = x.issues(), k = s => is.filter(i => i[0] === s).length
  return [['', N(it?.all ?? x.tot(x.all, x.t0).n), ' đơn hôm nay', 'Đơn hôm nay'], ['%CPQC tháng ', pc(rate(x.tot(x.all, x.m0, x.t0))), '', '%CPQC ra sao?'],
    k('person') ? ['', String(k('person')), ' người vượt ngưỡng', 'Có cảnh báo nào?'] : k('source') ? ['', String(k('source')), ' nguồn chậm', 'Kết nối ra sao?'] : ['', 'Không', ' có việc cần xem', 'Có cảnh báo nào?']]
}

/** The questions offered on the empty page. */
export function suggest(p, fold, limit) {
  if (!live(p)) return SUGGEST[p]
  const w = figures(fold, limit()).worst()
  return [['spark', 'Tóm tắt hôm nay'], w && w.r >= limit() - 5 ? ['alert', `Vì sao CPQC của ${w.p.name} cao?`] : ['alert', 'Có cảnh báo nào?'], ['chart', 'Top doanh số'], ['link', 'Kết nối ra sao?']]
}
