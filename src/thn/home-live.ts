// @ts-nocheck
// Tổng quan on the Cloudflare demo: what the flow map shows and answers when the Worker's real figures are there.
// Only things the demo really does are named: it reads Facebook, Google and POS, gives every order and cost row a
// person, and rebuilds the report. It sends no messages and has no page (LadiPage / Webcake) source.
import { LIVE } from './source'

const vn = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10)
const hhmm = iso => iso ? new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' }) : ''

/** This month's figures, counted fresh from LIVE (source.refresh() swaps LIVE's rows in place). */
export function stats() {
  const today = vn(), month = today.slice(0, 8) + '01'
  const s = { today, at: hhmm(LIVE.synced_at), fb: 0, gg: 0, fbOn: 0, ggOn: 0, fbCost: 0, ggCost: 0, fbToday: 0, ggToday: 0,
    orders: 0, held: 0, value: 0, came: 0, wait: 0, cancel: 0, unkOrders: 0, unkValue: 0, unkCost: 0, noSales: [] }
  for (const a of LIVE.accounts) a.platform === 'facebook' ? s.fb++ : s.gg++
  const on = { facebook: new Set(), google: new Set() }
  for (const [k, d, c] of LIVE.acc_days) {
    if (d < month || !c) continue
    const fb = k.startsWith('facebook'); on[fb ? 'facebook' : 'google'].add(k)
    if (fb) { s.fbCost += c; if (d === today) s.fbToday += c } else { s.ggCost += c; if (d === today) s.ggToday += c }
  }
  s.fbOn = on.facebook.size; s.ggOn = on.google.size
  const teamOf = new Map(LIVE.people.map(p => [p.uuid, p.team_uuid])), byTeam = new Map()
  for (const [pid, d, n, v, c] of LIVE.days) {
    if (d < month) continue
    const unk = pid.startsWith('unk:'), t = byTeam.get(teamOf.get(pid)) ?? { v: 0, c: 0 }
    t.v += v; t.c += c; byTeam.set(teamOf.get(pid), t)
    if (d === today) { s.orders += n; s.value += v; if (!unk) s.held += n }
    if (unk) { s.unkOrders += n; s.unkValue += v; s.unkCost += c }
  }
  // A Team that spends but has no revenue at all has no order source connected here.
  // Everything POS sent today, counted or not (older Workers do not send this: then only counted orders are known).
  const it = (LIVE.intake ?? []).find(r => r[0] === today)
  s.came = it ? it[1] : s.orders; s.wait = it ? it[2] : 0; s.cancel = it ? it[3] : 0
  s.noSales = LIVE.teams.filter(t => { const x = byTeam.get(t.uuid); return x && x.c > 0 && !x.v }).map(t => t.name.replace(/^Team /, ''))
  return s
}

const NAME = { facebook: 'Facebook Ads', google: 'Google Ads' }
const since = iso => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3).toISOString(); return `${d.slice(11, 16)} ${d.slice(8, 10)}/${d.slice(5, 7)}` }
/** Sources the Worker says are failing (alert.ts): [title, detail]. */
export const sourceAlerts = () => (LIVE.alerts ?? []).map(a => a.source === 'pos'
  ? [`POS ${a.name} chậm ${a.behind >= 7200 ? Math.round(a.behind / 3600) + ' giờ' : Math.round(a.behind / 60) + ' phút'}`, 'Chưa đọc được đơn mới']
  : [`${NAME[a.source] ?? a.source}: ${a.failed}/${a.of} tài khoản không đọc được`, `${a.err ? a.err + ' · ' : ''}từ ${since(a.since)}`])

/** The things that need the owner, from the figures themselves (the demo has no approval requests). */
export function liveTodo({ hot, hotPct, limit, fmt, tr }) {
  const s = stats(), out = sourceAlerts().map(([t, d]) => ({ tone: 'bad', ic: 'alert', t, s: d, btn: ['Xem', 'ask:Kết nối có lỗi gì?'] }))
  if (hot && hotPct >= limit) out.push({ tone: 'bad', ic: 'alert', t: `${hot.name} · %CPQC ${String(hotPct).replace('.', ',')}%`, s: `Cao nhất tháng này · ngưỡng ${limit}%`, btn: ['Xem', 'goto:cost'] })
  if (s.unkOrders) out.push({ tone: 'warn', ic: 'box', t: `${fmt(s.unkOrders)} đơn chưa nhận diện`, s: `${tr(s.unkValue)} doanh số chưa có người`, btn: ['Xem', 'goto:cost'] })
  if (s.unkCost) out.push({ tone: 'warn', ic: 'alert', t: `${tr(s.unkCost)} chi phí chưa nhận diện`, s: 'Campaign không mang mã Ads', btn: ['Xem', 'goto:cost'] })
  if (s.noSales.length) out.push({ tone: 'act', ic: 'doc', t: `${s.noSales.join(', ')} chưa có doanh số`, s: 'Chưa nối nguồn đơn của Team', btn: ['Vì sao?', 'ask:Page bán hàng đã nối chưa?'] })
  return out
}

/** Boxes ([key, label, value, question]) and answers for the map. */
export function liveHome({ fmt, tr, pct, rt, flagged, limit }) {
  const cost = ['Mở chi phí', 'goto:cost']
  const split = s => `<li><b>${fmt(s.orders)}</b> đã tính · <b>${tr(s.value)}</b></li><li><b>${fmt(s.wait)}</b> chờ đặt giá</li><li><b>${fmt(s.cancel)}</b> POS đã huỷ</li>`
  const ads = (name, n, on, month, today, at) => ({ html: `<ul><li><b>${n}</b> tài khoản ${name} · đọc mỗi giờ</li><li>Tháng này: <b>${on}</b> có chi phí · <b>${tr(month)}</b></li><li>Hôm nay: <b>${tr(today)}</b>${at ? ` · ${at}` : ''}</li></ul>`, acts: [cost] })
  return {
    flows: 4,
    IN: [
      ['fb', 'Facebook Ads', () => stats().fb + ' TK', 'Facebook Ads đang đọc gì?'],
      ['gg', 'Google Ads', () => stats().gg + ' TK', 'Google Ads đang đọc gì?'],
      ['page', 'Page bán hàng', () => 'chưa nối', 'Page bán hàng đã nối chưa?'],
      ['pos', 'POS', () => fmt(stats().came) + ' đơn', 'POS hôm nay có gì?'],
    ],
    OUT: [
      ['told', 'Tính doanh số', () => fmt(stats().orders) + ' đơn', 'Đơn hôm nay ra sao?'],
      ['cost', 'Đọc chi phí', () => { const s = stats(); return (s.fb + s.gg) + ' TK' }, '%CPQC ra sao?'],
      ['warn', 'Cảnh báo', () => String(flagged().length), 'Có cảnh báo nào?'],
    ],
    OWN: {
      fb: () => { const s = stats(); return ads('Facebook', s.fb, s.fbOn, s.fbCost, s.fbToday, s.at) },
      gg: () => { const s = stats(); return ads('Google', s.gg, s.ggOn, s.ggCost, s.ggToday, s.at) },
      page: () => { const s = stats(); return { html: `<ul><li>LadiPage, Webcake: <b>chưa nối</b></li>${s.noSales.length ? `<li><b>${s.noSales.join(', ')}</b>: có chi phí, chưa có doanh số</li>` : ''}<li>Đơn: chỉ từ POS</li></ul>`, acts: [cost] } },
      pos: () => { const s = stats(); return { html: `<ul><li>POS hôm nay: <b>${fmt(s.came)} đơn</b> · đọc mỗi phút</li>${split(s)}</ul>`, acts: [cost] } },
      told: () => { const s = stats(); return { html: `<ul>${split(s)}<li><b>${fmt(s.held)}</b> có người chạy · <b>${fmt(s.orders - s.held)}</b> chưa nhận diện</li></ul>`, acts: [cost] } },
      warn: () => {
        const list = flagged()
        if (!list.length) return { html: 'Không có cảnh báo nào đang mở.' }
        return { html: `<b>${list.length} người</b> cần xem`, table: [['Nhân sự', `%CPQC · ngưỡng ${limit()}%`]].concat(list.slice(0, 5).map(p => [p.name, p.stopped ? 'Không có số 2 ngày' : pct(rt(p.cost, p.sales)) + '%'])), acts: [['Vì sao?', `ask:Vì sao CPQC của ${list[0].name} cao?`], cost] }
      },
      done: () => { const s = stats(); return { html: `<ul><li><b>${fmt(s.came)}</b> đơn POS đã đọc · <b>${fmt(s.cancel)}</b> huỷ tự loại</li><li><b>${fmt(s.orders)}</b> đơn đã tính doanh số</li><li><b>${s.fb + s.gg}</b> tài khoản quảng cáo</li></ul>`,
        table: [['Việc tự chạy', 'Nhịp'], ['Đọc đơn POS, gán người chạy', 'mỗi phút'], ['Đọc chi phí Facebook, Google', 'mỗi giờ'], ['Gán đơn theo campaign trên link', '10 phút'], ['Dựng số cho báo cáo và Copilot', '10 phút']], acts: [cost] } },
    },
  }
}

/** Copilot's answers that would otherwise quote the invented order pipeline. null → the shell's own rules answer. */
export function liveAnswer(f, { fmt, tr, pct, rt, T, left }) {
  const s = stats(), cost = ['Mở chi phí', 'goto:cost']
  if (/tom tat|tinh hinh|sang nay|hom nay the nao/.test(f)) return { html: `<ul><li>Tháng 12: doanh số <b>${tr(T.s)}</b>, chi phí <b>${tr(T.c)}</b>, %CPQC <b>${pct(rt(T.c, T.s))}%</b></li><li>POS hôm nay <b>${fmt(s.came)} đơn</b>: ${fmt(s.orders)} đã tính (<b>${tr(s.value)}</b>), ${fmt(s.wait)} chờ đặt giá, ${fmt(s.cancel)} đã huỷ</li><li>Chi phí quảng cáo hôm nay <b>${tr(s.fbToday + s.ggToday)}</b></li><li><b>${left} việc</b> cần anh</li></ul>`, acts: [['Việc cần tôi', 'ask:Việc cần tôi'], cost] }
  if (/ket noi|token|loi|api|dong bo/.test(f)) return { html: `<ul>${sourceAlerts().map(([t, d]) => `<li><b>${t}</b> · ${d}</li>`).join('')}<li>Facebook: <b>${s.fb} tài khoản</b>, ${s.fbOn} có chi phí tháng này</li><li>Google: <b>${s.gg} tài khoản</b>, ${s.ggOn} có chi phí tháng này</li><li>POS: đang đọc, hôm nay ${fmt(s.came)} đơn</li><li>Page bán hàng: chưa nối</li></ul>${s.at ? `Số lúc ${s.at}` : ''}`, acts: [cost] }
  if (!/cpqc|chi phi|quang cao|ads/.test(f) && /don|huy|giao/.test(f)) return { html: `<ul><li>POS hôm nay: <b>${fmt(s.came)} đơn</b></li>${`<li><b>${fmt(s.orders)}</b> đã tính · <b>${tr(s.value)}</b></li><li><b>${fmt(s.wait)}</b> chờ đặt giá</li><li><b>${fmt(s.cancel)}</b> đã huỷ</li>`}<li><b>${fmt(s.held)}</b> có người chạy</li></ul>`, acts: [cost] }
  return null
}
