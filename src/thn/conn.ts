// @ts-nocheck
// Cấu hình kết nối (CRM): Team → CPQC or Doanh số → platform → the Team's people, each with the accounts, pages and
// shops they hold. Same jobs as the connection settings of the old CRM (check, keys, add, hand over, remove, pull past
// orders, search), drawn in THN's own look. On the Worker (LIVE) the Teams, people, Facebook and Google accounts and POS
// shops are the real ones and only shown: nothing here can write to them; so are the Webcake and LadiPage pages once
// the Worker sends live.pages. The Sheet stays sample lines held by the Team's people; Shopee and TikTok come from market.ts.
import css from './conn.css?inline'
import { LIVE } from './source'
import { srcLogo, srcMark } from './more-logos'
import { MK, mkRow, mkRead, dayStart } from './market'

const P = {
  pen: 'M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4',
  sync: 'M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4',
  key: 'M14.5 9.5a4 4 0 1 1-1.2-2.8M13.3 6.7 21 14.4V18h-3v-2h-2v-2h-2l-.7-.7',
  x: 'M6 6l12 12M18 6 6 18',
  plus: 'M12 5v14M5 12h14',
  clock: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  chev: 'M9 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
}
const ic = (k, c = '') => `<svg class="i ${c}" viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const nf = n => Math.round(n).toLocaleString('vi-VN')
const trm = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr' // sales, always in triệu
const tr = n => n >= 1e6 ? (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr' : nf(n)
const NOW = '10:42'

// The platforms of each side. cols: what the two figure columns and the time column hold.
const SIDES = {
  cpqc: { name: 'CPQC', plats: [
    { k: 'fb', logo: 'facebook', name: 'Facebook Ads', unit: 'tài khoản', key: 'Token', every: 'Đọc 30 phút một lần', add: 'tài khoản', cols: ['Tài khoản', 'Hôm nay', 'Tháng 12', 'Đọc lúc'] },
    { k: 'gg', logo: 'google', name: 'Google Ads', unit: 'tài khoản', key: 'MCC', every: 'Đọc 30 phút một lần', add: 'tài khoản', cols: ['Tài khoản', 'Hôm nay', 'Tháng 12', 'Đọc lúc'] },
    { k: 'spa', logo: 'shopee', name: 'Shopee Ads', unit: 'chiến dịch', market: 'shopee', every: 'Đọc 5 phút một lần', cols: ['Chiến dịch', 'Hôm nay', 'Tháng 12', 'Đọc lúc'] },
    { k: 'tta', logo: 'tiktok', name: 'TikTok Ads', unit: 'chiến dịch', market: 'tiktok', every: 'Đọc 5 phút một lần', cols: ['Chiến dịch', 'Hôm nay', 'Tháng 12', 'Đọc lúc'] },
  ] },
  rev: { name: 'Doanh số', plats: [
    { k: 'pos', logo: 'pos', name: 'POS Pancake', unit: 'shop', key: 'Khóa', every: 'Đọc mỗi phút', hist: true, cols: ['Shop', 'Đơn hôm nay', 'Doanh số', 'Đơn gần nhất'] },
    { k: 'web', logo: 'webcake', name: 'Webcake', unit: 'page', key: 'Khóa API', every: 'Đơn về là nhận', add: 'page', hist: true, cols: ['Page', 'Đơn hôm nay', 'Doanh số', 'Đơn gần nhất'] },
    { k: 'ladi', logo: 'ladipage', name: 'LadiPage', unit: 'page', key: 'Webhook', every: 'Đơn về là nhận', add: 'page', hist: true, cols: ['Page', 'Đơn hôm nay', 'Doanh số', 'Đơn gần nhất'] },
    { k: 'sp', logo: 'shopee', name: 'Shopee', unit: 'shop', market: 'shopee', every: 'Đọc 5 phút một lần', hist: true, cols: ['Shop', 'Đơn hôm nay', 'Doanh số', 'Đơn gần nhất'] },
    { k: 'tt', logo: 'tiktok', name: 'TikTok Shop', unit: 'shop', market: 'tiktok', every: 'Đọc 5 phút một lần', hist: true, cols: ['Shop', 'Đơn hôm nay', 'Doanh số', 'Đơn gần nhất'] },
    { k: 'sheet', logo: 'sheet', name: 'Sheet kế toán', unit: 'tab', key: 'Link Sheet', every: 'Đọc 10 phút một lần', cols: ['Tab', 'Dòng', 'Khớp CRM', 'Đọc lúc'] },
  ] },
}
const PLAT = Object.fromEntries(Object.values(SIDES).flatMap(s => s.plats.map(p => [p.k, { ...p, side: s === SIDES.cpqc ? 'cpqc' : 'rev' }])))
const GOODS = [['Serum Sáng Da A1', 'serum-a1'], ['Collagen C', 'collagen-c'], ['Kem chống nắng S50', 'kem-s50'], ['Trà Thảo Mộc T7', 'tra-t7'], ['Dầu gội Thảo Dược', 'dau-goi'], ['Máy massage M3', 'massage-m3'], ['Mặt nạ ngủ N2', 'mat-na-n2'], ['Son lì L9', 'son-l9']]
// Pages per Team: [Webcake, LadiPage]; 0 LadiPage = the Team has not connected it.
const PAGES = { 'Việt Nam': [14, 5], 'Thái Lan': [8, 3], 'Malaysia': [6, 0] }

export function mountConn(ctx) {
  const { R, $, AD_TEAMS, AD_ACC, adToday, adR, fold, ini } = ctx
  const realP = p => !String(p.uuid).startsWith('unk:')
  const TEAMS = !LIVE ? Object.keys(AD_TEAMS) : LIVE.teams.map(t => t.uuid)
    .map(u => [u, LIVE.people.filter(p => p.team_uuid === u && realP(p)).length + LIVE.accounts.filter(a => a.team_uuid === u).length])
    .filter(([, n]) => n).sort((a, b) => b[1] - a[1]).map(([u]) => u)
  const CODE = t => esc(LIVE ? (LIVE.teams.find(x => x.uuid === t)?.code || NAME(t)).slice(0, 2).toUpperCase() : AD_TEAMS[t][0])
  const NAME = t => LIVE ? esc(LIVE.teams.find(x => x.uuid === t)?.name ?? 'Team') : t
  R.append(Object.assign(document.createElement('style'), { textContent: css }))
  const S = { team: TEAMS[0], side: 'rev', plat: { cpqc: 'fb', rev: 'web' }, q: '', need: false, panel: '', busy: '', edit: '', sure: '', err: '', msg: '', hist: null, flash: '', cOpen: '' }
  const M = {} // Team → { people, plats: { k: { on, st, why, last, keys, items } } }
  let seq = 0
  const id = () => 'i' + (++seq)

  /* ── Sample data, built once per Team and changed in place by the buttons ── */
  function build(team) {
    const [pre, people] = LIVE ? [(LIVE.teams.find(x => x.uuid === team)?.code || 'TM').slice(0, 2).toUpperCase(), LIVE.people.filter(p => p.team_uuid === team && realP(p)).map(p => [p.name, p.ads_code || ''])] : AD_TEAMS[team]
    const s0 = pre.charCodeAt(0) + pre.charCodeAt(1), acc = LIVE ? [] : AD_ACC[team]
    const tail = k => Array.from({ length: 4 }, (_, i) => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(adR(s0 + k * 7 + i) * 32)]).join('')
    const P0 = people.map(([n, code]) => ({ n, code }))
    const fb = acc.filter(a => a.pf === 'FB'), gg = acc.filter(a => a.pf === 'GG'), cut = Math.ceil(fb.length * .6)
    const accItem = (a, i) => ({ id: id(), n: a.name, sub: a.id, who: a.who, v1: tr(adToday(a)), v2: tr(a.month), last: a.st === 'blind' ? '09:00' : '10:30', key: a.pf === 'FB' ? (i < cut ? 0 : 1) : 0,
      st: a.st === 'blind' ? 'bad' : a.st === 'nobody' ? 'warn' : 'ok', note: a.st === 'blind' ? 'Không token nào thấy' : a.st === 'nobody' ? 'Chưa có người giữ' : '' })
    const plats = {}
    plats.fb = { keys: [{ n: 'Token 1', mask: tail(1), sees: cut, exp: '09/02/2027' }, ...(fb.length > cut ? [{ n: 'Token 2', mask: tail(2), sees: fb.length - cut, exp: team === 'Việt Nam' ? '14/12/2026' : '21/01/2027', warn: team === 'Việt Nam' }] : [])], items: fb.map(accItem) }
    plats.gg = { keys: [{ n: 'MCC', mask: `${String(100 + s0 % 800)}-428-${String(1000 + s0 * 7 % 9000)}`, sees: gg.length, plain: true }], items: gg.map(a => accItem(a, 0)) }
    if (!LIVE && team === 'Việt Nam') { plats.fb.why = 'Token 2 hết hạn 14/12'; plats.fb.st = 'warn' }
    const shopWho = k => { const r = mkRow(k, team, P0[0]?.n); return r ? r.items[0].who : null }
    for (const [k, m] of [['spa', 'shopee'], ['tta', 'tiktok']]) {
      const who = shopWho(m), n = m === 'shopee' ? 6 : 4
      plats[k] = { on: who !== null, items: who === null ? [] : Array.from({ length: n }, (_, i) => { const t = Math.round((60 + adR(s0 + i * 3 + k.length) * 420) * 1000)
        return { id: id(), n: `${GOODS[(i + s0) % GOODS.length][0]} ${m === 'shopee' ? 'SP' : 'TT'}${i + 1}`, sub: `${m === 'shopee' ? 'Shopee' : 'TikTok'} Ads`, who: who === 'Chưa có người giữ' ? '' : who, v1: tr(t), v2: tr(t * (8 + adR(s0 + i) * 3)), last: '10:40', st: 'ok' } }) }
    }
    plats.pos = { keys: [{ n: 'Khóa 1', mask: tail(3), sees: 2 }], items: [1, 2].map(i => { const o = 9 + Math.floor(adR(s0 + i) * 14)
      return { id: id(), n: `Shop ${team} ${i}`, sub: `shop ${String(4100000 + s0 * 131 * i).slice(0, 7)}`, who: P0[(i - 1) % P0.length]?.n ?? '', v1: nf(o), v2: trm(o * 352000), last: `10:4${i}`, st: 'ok' } }) }
    const pages = (k, n, host, off) => Array.from({ length: n }, (_, i) => {
      const [name, slug] = GOODS[(i + off + s0) % GOODS.length], o = Math.floor(adR(s0 + i * 5 + off) * 14), who = i % 9 === 8 || !P0.length ? '' : P0[(i + off) % P0.length].n
      const stale = i === n - 1 && n > 4
      return { id: id(), n: `${name} ${Math.floor(i / GOODS.length) + 1}`, sub: `${host}/${slug}${i >= GOODS.length ? '-' + (Math.floor(i / GOODS.length) + 1) : ''}`, who,
        v1: stale ? '0' : nf(o), v2: stale || !o ? '—' : trm(o * (290000 + adR(s0 + i) * 120000)), last: stale ? '09/12' : `${String(7 + (i * 3) % 4).padStart(2, '0')}:${String((i * 17 + off * 7) % 60).padStart(2, '0')}`,
        st: stale ? 'warn' : who ? 'ok' : 'warn', note: stale ? 'Không có đơn 2 ngày' : who ? '' : 'Chưa có người giữ' } })
    const [nw, nl] = PAGES[NAME(team)] ?? [Math.min(14, Math.max(4, P0.length)), 3]
    plats.web = { keys: [{ n: 'Khóa API 1', mask: tail(4), sees: nw }], items: pages('web', nw, `shop-${pre.toLowerCase()}.thn.vn`, 0) }
    plats.ladi = { on: nl > 0, keys: nl ? [{ n: 'Webhook', mask: `…/hook/${tail(5).toLowerCase()}`, sees: nl, plain: true }] : [], items: pages('ladi', nl, `ladi-${pre.toLowerCase()}.thn.vn`, 3) }
    if (!LIVE && team === 'Việt Nam') { Object.assign(plats.ladi, { st: 'bad', why: 'Im từ 08:12', last: '08:12' }); plats.ladi.items.forEach(i => Object.assign(i, { st: 'bad', note: 'Im từ 08:12', v1: '0', v2: '—' })) }
    for (const [k, m] of [['sp', 'shopee'], ['tt', 'tiktok']]) {
      const who = shopWho(m), r = who === null ? null : mkRead(m, dayStart())
      plats[k] = { on: who !== null, items: r ? [{ id: id(), n: MK[m].shop.n, sub: 'shop ' + MK[m].shop.id, who: who === 'Chưa có người giữ' ? '' : who, v1: nf(r.orders), v2: tr(r.sales), last: r.last.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }), st: 'ok', market: m }] : [] }
    }
    plats.sheet = { keys: [{ n: 'Link Sheet', mask: `…/d/${tail(6)}${tail(7)}`, sees: 2, plain: true }], items: [
      { id: id(), n: 'Doanh số tháng 12', sub: 'tab T12', who: 'Kế toán', v1: nf(298 + s0 % 40), v2: `${296 + s0 % 40}/${298 + s0 % 40}`, last: '10:40', st: 'ok' },
      { id: id(), n: 'Danh sách đen', sub: 'tab sdt', who: 'Kế toán', v1: nf(14 + s0 % 9), v2: '—', last: '10:40', st: 'ok' }] }
    if (LIVE) Object.assign(plats, real(team))
    for (const [k, p] of Object.entries(plats)) { p.on ??= true; p.st ??= p.items.some(i => i.st === 'bad') ? 'bad' : 'ok'; p.last ??= k === 'pos' ? '10:41' : k === 'sheet' ? '10:40' : PLAT[k].market ? '10:40' : k === 'web' || k === 'ladi' ? '10:38' : '10:30' }
    return { people: P0, plats }
  }
  /* ── The real sources on the Worker: Facebook and Google accounts with today's and this month's cost, POS shops with how far
     they are read. Read-only (ro) unless the Worker says the screen may write (live.edit); then the keys come from
     live.keys as [team, platform, name, last digits, accounts or pages it sees, expiry dd/mm/yyyy or null, shown whole]
     and a change is sent to the Worker, never to the platform itself. ── */
  const EDIT = !!LIVE?.edit
  const keysOf = (team, pf) => (LIVE.keys ?? []).filter(r => r[0] === team && r[1] === pf).map(([, , n, mask, sees, exp, plain]) => ({ n, mask, sees: sees ?? 0, exp: exp ?? '', plain: !!plain, warn: !!exp && Date.parse(exp.split('/').reverse().join('-')) - Date.now() < 3 * 864e5 }))
  const utc = v => new Date(/Z$|[+-]\d\d:\d\d$/.test(v) ? v : String(v).slice(0, 19) + 'Z')
  const hm = v => v ? new Date(utc(v).getTime() + 7 * 3600e3).toISOString().slice(11, 16) : '—'
  const ymd = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
  const logOf = (src, ok) => (LIVE.sources?.log ?? []).filter(l => l[0] === src && /\.\./.test(l[1]) && (ok == null || !!l[4] === ok)).sort((a, b) => a[2] < b[2] ? 1 : -1)[0]
  function real(team) {
    const day = ymd(), mon = day.slice(0, 7), cost = new Map(), who = u => LIVE.people.find(p => p.uuid === u)?.name ?? ''
    for (const [k, d, c] of LIVE.acc_days ?? []) { const x = cost.get(k) ?? { t: 0, m: 0 }; if (d === day) x.t += c; if (d.startsWith(mon)) x.m += c; cost.set(k, x) }
    const gOff = new Set((LIVE.sources?.log ?? []).filter(l => l[0] === 'google' && !l[4] && /NOT_ENABLED/.test(l[5] ?? '') && Date.now() - utc(l[2]) < 3 * 3600e3).map(l => String(l[1])))
    const acc = pf => { const src = pf === 'facebook' ? 'facebook' : 'google', ok = logOf(src, true), bad = logOf(src, false), fail = bad && (!ok || bad[2] > ok[2]), at = hm((fail ? bad : ok)?.[2])
      const items = LIVE.accounts.filter(a => a.team_uuid === team && a.platform === pf).map(a => { const c = cost.get(`${pf}:${a.account_id}`) ?? { t: 0, m: 0 }, off = pf === 'google' && gOff.has(String(a.account_id).replace(/-/g, ''))
        return { id: id(), n: a.name || a.account_id, sub: a.account_id, who: who(a.employee_uuid), whoText: a.employee_uuid ? '' : 'Theo campaign', v1: c.t ? tr(c.t) : '—', v2: c.m ? tr(c.m) : '—', last: at, st: off ? 'warn' : 'ok', note: off ? 'Đang tắt' : '' } })
      return { ro: !EDIT, live: true, on: items.length > 0, keys: keysOf(team, pf), items, last: at, ...(fail ? { st: 'bad', why: `Lỗi lúc ${at}` } : {}) } }
    const shops = (LIVE.sources?.pos ?? []).filter(s => s[1] === team), mins = shops.map(s => +s[2] || 0).filter(Boolean)
    const today = LIVE.days.filter(r => r[1] === day && LIVE.people.find(p => p.uuid === r[0])?.team_uuid === team), n = today.reduce((a, r) => a + r[2], 0), v = today.reduce((a, r) => a + r[3], 0)
    const pos = { ro: !EDIT, live: true, noRow: true, on: shops.length > 0, keys: keysOf(team, 'pos'), last: mins.length ? hm(new Date(Math.min(...mins) * 1000).toISOString()) : '—', items: shops.map(s => { const at = +s[2] || 0, lag = at ? Math.round((Date.now() / 1000 - at) / 60) : 0
      return { id: id(), n: s[0], sub: '—', who: '', whoText: '—', v1: shops.length === 1 ? nf(n) : '—', v2: shops.length === 1 && v ? trm(v) : '—', last: at ? hm(new Date(at * 1000).toISOString()) : '—', st: !at || lag > 20 ? 'warn' : 'ok', note: !at ? 'Chưa đọc lần nào' : lag > 20 ? `Chậm ${lag} phút` : '' } }) }
    // Webcake and LadiPage pages, once the Worker sends them (live.pages): [platform, invented host, team, person, orders
    // today, sales today (VND, 90%), last order (ISO or null), invented name]. Read-only like the rest.
    const out = { fb: acc('facebook'), gg: acc('google'), pos }
    if (Array.isArray(LIVE.pages)) for (const [k, pf] of [['web', 'webcake'], ['ladi', 'ladipage']]) {
      const items = LIVE.pages.filter(r => r[0] === pf && r[2] === team).map(([, host, , pid, n, v, at, name]) => { const w = who(pid), d = at ? new Date(utc(at).getTime() + 7 * 3600e3).toISOString() : ''
        return { id: id(), n: name || host, sub: host, who: w, v1: nf(n || 0), v2: v ? trm(v) : '—', last: !d ? '—' : d.slice(0, 10) === day ? d.slice(11, 16) : `${d.slice(8, 10)}/${d.slice(5, 7)}`, st: w ? 'ok' : 'warn', note: w ? '' : 'Chưa có người giữ' } })
      out[k] = { ro: !EDIT, live: true, on: items.length > 0, keys: keysOf(team, pf), items, last: items.map(i => i.last).filter(x => /:/.test(x)).sort().pop() ?? '—' }
    }
    return out
  }
  const T = team => (M[team] ??= build(team))
  /* ── Writes for the real sources go to the Worker (POST /api/conn), which keeps them in THN's own store; nothing is
     written to the platforms. Sample lines change only in the page. ── */
  const PF = { fb: 'facebook', gg: 'google', pos: 'pos', web: 'webcake', ladi: 'ladipage' }
  const pidOf = (team, name) => name ? LIVE?.people.find(p => p.team_uuid === team && p.name === name)?.uuid ?? null : null
  async function api(team, k, op, more = {}) {
    if (import.meta.env?.VITE_LIVE_MOCK) { await new Promise(r => setTimeout(r, 500))
      return op === 'key.add' ? { ok: true, key: [team, PF[k], `${PLAT[k].key} ${T(team).plats[k].keys.length + 1}`, k === 'gg' ? more.value : more.value.slice(-4), null, null, k === 'gg' ? 1 : 0] }
        : op === 'item.add' ? { ok: true, item: { ref: more.ref, name: `${CODE(team)}-${k.toUpperCase()}-${String(Date.now()).slice(-3)}` } } : op === 'check' ? { ok: true, st: 'ok' } : { ok: true } }
    try {
      const r = await fetch('/api/conn', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, team, platform: PF[k], ...more }) })
      if (r.status === 401) return { ok: false, err: 'Hết phiên đăng nhập' }
      const j = await r.json().catch(() => null)
      return j && typeof j.ok === 'boolean' ? j : { ok: false, err: `Chưa lưu được (${r.status})` }
    } catch { return { ok: false, err: 'Mất kết nối' } }
  }
  const keyRow = ([, , n, mask, sees, exp, plain]) => ({ n, mask, sees: sees ?? 0, exp: exp ?? '', plain: !!plain, fresh: sees == null })
  const where = iid => { for (const [k, x] of Object.entries(T(S.team).plats)) { const i = x.items.find(y => y.id === iid); if (i) return { k, x, i } } return {} }
  // The market connection can change from its own dialog: re-read those platforms when that happens.
  addEventListener('thn:market', () => { for (const t of TEAMS) if (M[t]) { const fresh = build(t); for (const k of ['spa', 'tta', 'sp', 'tt']) M[t].plats[k] = fresh.plats[k] } draw() })

  /* ── What a filter, a Team or a platform counts ── */
  const hit = (team, i) => { const q = fold(S.q.trim()); if (!q) return true
    const code = T(team).people.find(p => p.n === i.who)?.code ?? ''; return fold(`${i.n} ${i.sub} ${i.who} ${code}`).includes(q) }
  const shown = (team, k) => { const p = T(team).plats[k]; return p.items.filter(i => hit(team, i) && (!S.need || i.st !== 'ok')) }
  const needOf = p => p.items.filter(i => i.st !== 'ok').length

  /* ── Drawing ── */
  function keysBox(p, x) {
    if (p.market) return ''
    return `<div class="kc-sub"><div class="kc-subh"><b>${p.key}</b><small>${x.keys.length}</small></div>
      ${x.keys.map((k, i) => `<div class="kc-key"><span class="kc-kn">${ic('key', 'sm')}<b>${k.n}</b></span><span class="mono">${k.plain ? esc(k.mask) : '•••• ' + esc(k.mask)}</span>
        <span>${k.fresh ? 'Đang kiểm' : `Thấy <b class="num">${k.sees}</b> ${p.unit}`}</span><span class="${k.warn ? 't-warn' : ''}">${k.exp ? `Hết hạn ${k.exp}` : ''}</span>
        <span class="kc-ka">${k.warn ? `<button class="btn sm pri" data-kc-renew="${i}">Đổi ${p.key.toLowerCase()}</button>` : ''}${x.keys.length > 1 || p.k === 'ladi' ? `<button class="btn sm ${S.sure === 'key' + i ? 'bad' : ''}" data-kc-keyoff="${i}">${S.sure === 'key' + i ? 'Xóa thật?' : 'Xóa'}</button>` : ''}</span></div>`).join('')}
      <form class="kc-form" data-kc-form="key"><label class="kc-lbl">${p.key} mới<input class="kc-in mono" name="v" type="password" autocomplete="off" placeholder="${p.k === 'gg' ? '123-456-7890' : p.k === 'sheet' ? 'Link Google Sheet' : 'Dán ' + p.key.toLowerCase()}"></label><button class="btn pri" ${S.busy === 'key' || S.busy === 'add' ? 'disabled' : ''}>${S.busy === 'key' || S.busy === 'add' ? 'Đang lưu…' : `${ic('plus', 'sm')}Thêm`}</button>${S.err && S.panel === 'keys' ? `<span class="kc-err" role="alert">${S.err}</span>` : ''}</form></div>`
  }
  function addBox(team, p) {
    return `<div class="kc-sub"><form class="kc-form" data-kc-form="add"><label class="kc-lbl">${p.add === 'page' ? 'Link page' : 'ID tài khoản'}<input class="kc-in mono" name="v" autocomplete="off" placeholder="${p.k === 'fb' ? 'act_102004…' : p.k === 'gg' ? '123-456-7890' : 'shop-vn.thn.vn/san-pham'}"></label>
      <label class="kc-lbl">Người giữ<select class="kc-in" name="who">${T(team).people.map(x => `<option>${esc(x.n)}</option>`).join('')}<option value="">Chưa có người giữ</option></select></label>
      <button class="btn pri" ${S.busy === 'key' || S.busy === 'add' ? 'disabled' : ''}>${S.busy === 'key' || S.busy === 'add' ? 'Đang lưu…' : `${ic('plus', 'sm')}Thêm`}</button>${S.err && S.panel === 'add' ? `<span class="kc-err" role="alert">${S.err}</span>` : ''}</form></div>`
  }
  function histBox(team, x) {
    const h = S.hist
    return `<div class="kc-sub"><form class="kc-form" data-kc-form="hist"><label class="kc-lbl">Từ ngày<input class="kc-in" type="date" name="from" value="2026-12-01" max="2026-12-11"></label><label class="kc-lbl">Đến ngày<input class="kc-in" type="date" name="to" value="2026-12-11" max="2026-12-11"></label>
      <label class="kc-lbl">Lấy từ<select class="kc-in" name="src"><option value="">Mọi ${PLAT[S.plat[S.side]].unit} (${x.items.length})</option>${x.items.map(i => `<option>${esc(i.n)}</option>`).join('')}</select></label>
      <button class="btn pri" ${h?.run ? 'disabled' : ''}>${ic('clock', 'sm')}${h?.run ? 'Đang lấy…' : 'Lấy đơn'}</button>
      ${h?.done ? `<span class="kc-done">Đã lấy <b class="num">${nf(h.n)}</b> đơn, <b class="num">${nf(h.add)}</b> đơn mới</span>` : ''}</form></div>`
  }
  const offBtn = (k) => { const p = PLAT[k]; return p.market ? `<button class="btn pri" data-mk-add="${p.market}">${ic('plus', 'sm')}Nối ${MK[p.market].name}</button>` : `<button class="btn pri" data-kc-connect="${k}">${ic('plus', 'sm')}Nối ${p.name}</button>` }

  /* ── Look b: people down the side, the side's platforms across, a count in each cell ── */
  const findBox = team => `<label class="find kc-find">${ic('search', 'sm')}<input id="kcFind" value="${esc(S.q)}" placeholder="Tài khoản, ID, page, nhân sự" aria-label="Tìm trong Team ${NAME(team)}"></label>`

  /* ── The open source as a ruled table: one line per page, account or shop, its link and its holder in columns of their
     own; lines that need a look first, then by sales or cost. ── */
  const numOf = v => (parseFloat(String(v).replace(/\./g, '').replace(',', '.')) || 0) * (String(v).endsWith('tr') ? 1e6 : 1)
  function eItems(team, p, x) {
    const people = T(team).people, items = shown(team, p.k), isPage = p.unit === 'page', flat = true
    const idCol = isPage ? 'Link' : p.unit === 'tài khoản' ? 'ID' : p.unit === 'shop' ? 'Mã shop' : p.unit === 'tab' ? 'Tab' : 'Nền tảng'
    const okTxt = PLAT[p.k].side === 'rev' && p.k !== 'sheet' ? 'Đang nhận' : 'Đang đọc'
    const row = i => { const busy = S.busy === i.id, ed = S.edit === i.id, pp = people.find(y => y.n === i.who)
      return `<div class="kt-r ${i.st} ${ed ? 'ed' : ''} ${S.flash === i.id ? 'flash' : ''}"><span class="kt-n" title="${esc(i.n)}">${esc(i.n)}</span>
        <span class="kt-l">${isPage ? `<a href="https://${esc(i.sub)}" target="_blank" rel="noopener noreferrer" title="https://${esc(i.sub)}">${esc(i.sub)}${ic('ext', 'xs')}</a>` : `<span class="mono">${esc(i.sub.replace(/^(shop|tab) /, ''))}</span>`}</span>
        ${flat ? `<span class="kt-w ${i.who || i.whoText ? '' : 'none'}" title="${esc(i.who || i.whoText || 'Chưa có người giữ')}">${i.who ? `<span class="face kt-face" aria-hidden="true">${ini(i.who)}</span>` : ''}${esc(i.who || i.whoText || 'Chưa có người giữ')}${pp && PLAT[p.k].side === 'cpqc' ? `<small>${pp.code}</small>` : ''}</span>` : ''}
        <span class="num r kt-v1">${i.v1}</span><span class="num r kt-v2">${i.v2}</span><span class="mono kt-t">${i.checked ?? i.last}</span>
        ${ed ? '' : `<span class="kt-s ${i.st}" title="${esc(i.st === 'ok' ? okTxt : i.note)}"><i class="kc-dot ${i.st}"></i>${i.st === 'ok' ? (i.checked ? 'Đã kiểm' : okTxt) : esc(i.note)}</span>`}
        ${x.ro || x.noRow ? '' : `<span class="kd-ac">${ed ? `<select class="kc-in sm" data-kc-give="${i.id}" aria-label="Người giữ mới">${people.map(y => `<option ${y.n === i.who ? 'selected' : ''}>${esc(y.n)}</option>`).join('')}<option value="" ${i.who ? '' : 'selected'}>Chưa có người giữ</option></select><button class="kc-ib" data-kc-edit="" aria-label="Thôi">${ic('x', 'sm')}</button>`
          : `<button class="kc-ib" data-kc-check="${i.id}" ${busy ? 'disabled' : ''} title="Kiểm tra" aria-label="Kiểm tra ${esc(i.n)}">${ic('sync', 'sm' + (busy ? ' kd-spin' : ''))}</button>${p.k === 'sheet' ? '' : `<button class="kc-ib" data-kc-edit="${i.id}" title="Đổi người giữ" aria-label="Đổi người giữ ${esc(i.n)}">${ic('pen', 'sm')}</button>`}${i.market ? '' : `<button class="kc-ib ${S.sure === i.id ? 'sure' : ''}" data-kc-off="${i.id}" title="${S.sure === i.id ? 'Bấm lần nữa để gỡ' : 'Gỡ'}" aria-label="Gỡ ${esc(i.n)}">${S.sure === i.id ? 'Gỡ?' : ic('x', 'sm')}</button>`}`}</span>`}</div>` }
    const body = [...items].sort((a, b) => (a.st === 'ok') - (b.st === 'ok') || numOf(b.v2) - numOf(a.v2)).map(row).join('')
    const bar = S.q ? '' : `<div class="kd-bar ke-bar"><span class="kd-f"><button class="${S.need ? '' : 'on'}" data-kc-need="0">Tất cả <span class="num">${x.items.length}</span></button><button class="${S.need ? 'on' : ''}" data-kc-need="1">Cần xem <span class="num">${needOf(x)}</span></button></span>
      ${S.msg ? `<span class="kc-err" role="alert">${esc(S.msg)}</span>` : ''}<span class="kd-tools">${x.ro ? '' : [p.key ? `<button data-kc-panel="keys" aria-expanded="${S.panel === 'keys'}">${p.key} (${x.keys.length})</button>` : '', p.add ? `<button data-kc-panel="add" aria-expanded="${S.panel === 'add'}">Thêm ${p.add}</button>` : '', p.hist && !x.live ? `<button data-kc-panel="hist" aria-expanded="${S.panel === 'hist'}">Lấy đơn cũ</button>` : ''].join('')}</span></div>`
    const tray = S.q ? '' : S.panel === 'keys' && p.key ? keysBox(p, x) : S.panel === 'add' && p.add ? addBox(team, p) : S.panel === 'hist' && p.hist ? histBox(team, x) : ''
    return `${bar}${tray ? `<div class="ke-tray">${tray}</div>` : ''}${body ? `<div class="kt ${flat ? 'flat' : ''}"><div class="kt-h">${flat ? '' : '<span class="kt-hw">Nhân sự</span>'}<span>${p.cols[0]}</span><span>${idCol}</span>${flat ? '<span class="kt-w">Nhân sự</span>' : ''}<span class="r kt-v1">${p.cols[1]}</span><span class="r kt-v2">${p.cols[2]}</span><span class="kt-t">${p.cols[3].replace('Đơn gần nhất', 'Gần nhất')}</span><span class="kt-s">Trạng thái</span></div>${body}</div>`
      : `<p class="kd-none ke-empty">${S.need ? `Không có ${p.unit} nào cần xem` : `Chưa có ${p.unit} nào`}</p>`}`
  }

  /* ── An integration hub: the Team picked in the header, one card per connection, the open one in a drawer. ── */
  const pstOf = x => !x.on ? 'off' : x.st === 'bad' ? 'bad' : x.st === 'warn' || needOf(x) ? 'warn' : 'ok'
  const ST = { ok: 'Đang chạy', warn: 'Cần xem', bad: 'Tắc', off: 'Chưa nối' }
  const holders = x => new Set(x.items.map(i => i.who).filter(Boolean)).size
  const countOf = (team, x) => S.q ? x.items.filter(i => hit(team, i)).length : x.items.length
  const pill = (st, text = ST[st]) => `<span class="hx-st ${st}"><i></i>${text}</span>`
  const curTeam = () => S.team === 'all' || !TEAMS.includes(S.team) ? TEAMS[0] : S.team
  function sourceBody(team, k) { const p = PLAT[k], x = T(team).plats[k]
    return x.on ? eItems(team, p, x) : `<div class="hx-none">${srcLogo(p.logo, 44)}<b>${p.name}</b><small>Team ${NAME(team)}</small>${offBtn(k)}</div>` }
  function headActs(k, x) { const p = PLAT[k]
    return x.on && !x.ro && !p.market ? `<button class="btn sm ${pstOf(x) === 'bad' ? 'pri' : ''}" data-kc-check="${k}" ${S.busy === k ? 'disabled' : ''}>${S.busy === k ? 'Đang kiểm…' : 'Kiểm tra lại'}</button>` : x.on && p.market ? `<button class="btn sm" data-mk-off="${p.market}">Gỡ</button>` : '' }

  // The total of one figure column, in the same unit the rows use (triệu for money, a count otherwise).
  function kpiSum(x, f, p) { const vs = x.items.map(i => i[f]), money = vs.some(v => /tr$/.test(String(v)))
    if (p.k === 'sheet' && f === 'v2') return vs[0] ?? '—'
    const n = vs.reduce((a, v) => a + numOf(v), 0); return !n ? '—' : money || n >= 1e6 ? trm(n) : nf(n) }
  function drawHub() {
    const el = $('#p-connect'), team = curTeam(), m = T(team)
    const card = p => { const x = m.plats[p.k], st = pstOf(x), n = countOf(team, x), nh = holders(x)
      if (S.q && !n) return ''
      return `<button class="ha-card ${st}" data-kc-plat="${p.k}" aria-current="${S.cOpen === p.k}" aria-haspopup="dialog">
        <span class="ha-ch">${srcLogo(p.logo, 36)}${pill(st)}</span><b class="ha-nm">${p.name}</b>
        <span class="ha-meta">${x.on ? `<span class="num">${n}</span> ${p.unit}${nh ? ` · <span class="num">${nh}</span> người giữ` : ''}` : '&nbsp;'}</span>
        <span class="ha-ft"><span class="ha-run ${st}" aria-hidden="true"><i></i></span><span class="mono">${x.on ? (st === 'bad' ? 'Tắc từ ' : '') + (x.checked ?? x.last) : ''}</span></span></button>` }
    const sec = side => { const cards = SIDES[side].plats.map(card).join(''); return cards ? `<section class="ha-sec"><h3>${SIDES[side].name}</h3><div class="ha-grid">${cards}</div></section>` : '' }
    const body = sec('rev') + sec('cpqc'), k = S.cOpen && PLAT[S.cOpen] ? S.cOpen : ''
    const sum = ['ok', 'warn', 'bad'].map(st => { const n = Object.values(m.plats).filter(x => pstOf(x) === st).length; return n ? pill(st, `<span class="num">${n}</span> ${ST[st].toLowerCase()}`) : '' }).join('')
    const drawer = !k ? '' : (() => { const p = PLAT[k], x = m.plats[k], st = pstOf(x)
      const fresh = S.drawn !== k; S.drawn = k
      return `<div class="ha-scrim ${fresh ? 'in' : ''}" data-kc-close></div><aside class="ha-drawer ${fresh ? 'in' : ''}" role="dialog" aria-modal="true" aria-label="${p.name}, Team ${NAME(team)}">
        <header class="ha-dh">${srcLogo(p.logo, 38)}<span class="ha-dt"><b>${p.name}</b><span>${pill(st)}${x.why ? `<em class="${st}">${esc(x.why)}</em>` : ''}<small>Team ${NAME(team)}</small></span></span>
        <span class="ha-da">${headActs(k, x)}<button class="kc-ib ha-x" data-kc-close aria-label="Đóng">${ic('x')}</button></span></header>
        ${x.on ? `<div class="ha-kpi">${[[x.items.length, p.unit[0].toUpperCase() + p.unit.slice(1)], [holders(x), 'Người giữ'], [kpiSum(x, 'v1', p), p.cols[1]], [kpiSum(x, 'v2', p), p.cols[2]]].map(([v, l]) => `<span><b class="num">${v}</b><small>${l}</small></span>`).join('')}</div>` : ''}
        <div class="ke-detail ha-db">${sourceBody(team, k)}</div></aside>` })()
    el.innerHTML = `<div class="ha"><header class="ha-top"><label class="ha-team"><span>Team</span><select id="kcTeamSel" aria-label="Team">${TEAMS.map(t => `<option value="${t}" ${t === team ? 'selected' : ''}>${NAME(t)}</option>`).join('')}</select>${ic('down', 'sm')}</label>
      <span class="ha-sum">${sum}</span>${findBox(team)}</header>${body || `<p class="cn-none">Không có gì khớp "${esc(S.q)}"</p>`}</div>${drawer}`
  }

  function draw() { if (!$('#p-connect')) return; if (!S.cOpen) S.drawn = ''; drawHub() }
  const redrawPanel = draw
  const focusSoon = sel => requestAnimationFrame(() => $(sel)?.focus())

  /* ── Clicks ── */
  R.addEventListener('click', e => {
    const b = e.target.closest('[data-kc-team],[data-kc-go],[data-kc-side],[data-kc-plat],[data-kc-panel],[data-kc-need],[data-kc-check],[data-kc-edit],[data-kc-off],[data-kc-keyoff],[data-kc-renew],[data-kc-connect],[data-kc-close]'); if (!b) return
    const d = b.dataset
    if (!('kcOff' in d) && !('kcKeyoff' in d)) S.sure = ''
    S.msg = ''
    if ('kcClose' in d) { const was = S.cOpen; S.cOpen = S.panel = S.edit = S.err = ''; S.hist = null; draw(); return focusSoon(`[data-kc-plat="${was}"]`) }
    if ('kcTeam' in d) { S.team = d.kcTeam; S.panel = S.err = S.edit = ''; S.hist = null; S.need = false; return draw() }
    if ('kcGo' in d) { const [t, side, k] = d.kcGo.split('|'); Object.assign(S, { team: t, side, panel: '', err: '', edit: '', need: false, cOpen: k }); S.plat[side] = k; S.hist = null; draw(); return focusSoon(`[data-kc-plat="${k}"]`) }
    if ('kcSide' in d) { S.side = d.kcSide; S.panel = S.err = S.edit = S.cOpen = ''; S.hist = null; return draw() }
    if ('kcPlat' in d) { S.side = PLAT[d.kcPlat].side; S.cOpen = S.plat[S.side] = d.kcPlat; S.panel = S.err = S.edit = ''; S.hist = null; S.need = false; draw(); return focusSoon('.ha-x') }
    if ('kcPanel' in d) { S.panel = S.panel === d.kcPanel ? '' : d.kcPanel; S.err = ''; S.hist = null; redrawPanel(); return S.panel && focusSoon('.kc-sub input') }
    if ('kcNeed' in d) { S.need = d.kcNeed === '1'; return redrawPanel() }
    const team = curTeam()
    if ('kcCheck' in d) {
      const target = d.kcCheck, k = target in PLAT ? target : where(target).k, x = T(team).plats[k], item = i => x.items.find(y => y.id === i); S.busy = target; redrawPanel()
      if (x.live) return api(team, k, 'check', target === k ? {} : { ref: item(target)?.sub }).then(r => { S.busy = ''
        if (!r.ok) S.msg = r.err
        else if (target === k) { x.checked = NOW; if (r.st) Object.assign(x, { st: r.st === 'ok' ? '' : r.st, why: r.note ?? '' }) }
        else { const i = item(target); if (i) { i.checked = NOW; if (r.st) Object.assign(i, { st: r.st, note: r.note ?? '' }); S.flash = i.id } }
        draw(); setTimeout(() => { S.flash = '' }, 900); focusSoon(`[data-kc-check="${target}"]`) })
      return setTimeout(() => {
        S.busy = ''
        if (target === k) { // the whole platform
          if (x.st === 'bad') { x.items.forEach(i => { if (i.st === 'bad') Object.assign(i, { st: 'ok', note: '', v1: '3', v2: tr(1010000), last: NOW }) }); Object.assign(x, { st: 'ok', why: '' }) }
          x.checked = NOW
        } else { const i = item(target); if (i) { if (i.st === 'bad') Object.assign(i, { st: 'ok', note: '' }); i.checked = NOW; S.flash = i.id } }
        if (!x.items.some(i => i.st === 'bad') && x.st === 'bad') Object.assign(x, { st: 'ok', why: '' })
        draw(); setTimeout(() => { S.flash = '' }, 900); focusSoon(`[data-kc-check="${target}"]`)
      }, 1000)
    }
    if ('kcEdit' in d) { S.edit = d.kcEdit; redrawPanel(); return S.edit && focusSoon(`[data-kc-give="${S.edit}"]`) }
    if ('kcOff' in d) { const i = d.kcOff
      if (S.sure !== i) { S.sure = i; redrawPanel(); return focusSoon(`[data-kc-off="${i}"]`) }
      const w = where(i); S.sure = ''
      if (w.x?.live) return api(team, w.k, 'item.del', { ref: w.i.sub }).then(r => { if (r.ok) w.x.items = w.x.items.filter(y => y.id !== i); else S.msg = r.err; draw() })
      if (w.x) w.x.items = w.x.items.filter(y => y.id !== i); return draw() }
    const k = S.plat[S.side], x = T(team).plats[k]
    if ('kcKeyoff' in d) { const n = +d.kcKeyoff
      if (S.sure !== 'key' + n) { S.sure = 'key' + n; return redrawPanel() }
      S.sure = ''
      if (x.live) return api(team, k, 'key.del', { name: x.keys[n].n }).then(r => { if (r.ok) x.keys.splice(n, 1); else S.err = r.err; redrawPanel() })
      x.keys.splice(n, 1); return redrawPanel() }
    if ('kcRenew' in d) { S.err = ''; redrawPanel(); return focusSoon('#kcPanel [data-kc-form="key"] input') }
    if ('kcConnect' in d) { x.on = true; x.keys = [{ n: PLAT[k].key, mask: 'mới', sees: 0, plain: true, fresh: true }]; S.panel = 'keys'; return draw() }
  })
  R.addEventListener('change', e => {
    if (e.target.id === 'kcTeamSel') { S.team = e.target.value; S.cOpen = S.panel = S.err = S.edit = ''; S.hist = null; S.need = false; draw(); return focusSoon('#kcTeamSel') }
    const g = e.target.closest('[data-kc-give]'); if (!g) return
    const { i, x: gx, k: gk } = where(g.dataset.kcGive); if (!i) return
    if (gx.live) { const team = curTeam(), was = i.who; S.edit = ''; S.msg = ''
      return api(team, gk, 'item.give', { ref: i.sub, person: pidOf(team, g.value) }).then(r => { if (!r.ok) { S.msg = r.err; i.who = was } else { i.who = g.value; Object.assign(i, i.who ? (i.note === 'Chưa có người giữ' ? { st: 'ok', note: '' } : {}) : { st: 'warn', note: 'Chưa có người giữ' }); S.flash = i.id }
        draw(); setTimeout(() => { S.flash = '' }, 900) }) }
    i.who = g.value; if (i.note === 'Chưa có người giữ') Object.assign(i, { st: i.who ? 'ok' : 'warn', note: i.who ? '' : 'Chưa có người giữ' })
    if (!i.who) Object.assign(i, { st: 'warn', note: 'Chưa có người giữ' })
    S.edit = ''; S.flash = i.id; draw(); setTimeout(() => { S.flash = '' }, 900)
  })
  R.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#p-connect')?.hidden) {
      if (S.edit || S.sure) { S.edit = S.sure = ''; return redrawPanel() }
      if (S.panel && e.target.closest?.('.kc-sub')) { const was = S.panel; S.panel = ''; redrawPanel(); return focusSoon(`[data-kc-panel="${was}"]`) }
      if (S.cOpen) { const was = S.cOpen; S.cOpen = S.panel = ''; S.hist = null; draw(); return focusSoon(`[data-kc-plat="${was}"]`) }
    }
    if (e.key === 'Enter' && e.target.matches('[data-kc-give]')) e.target.dispatchEvent(new Event('change', { bubbles: true }))
  })
  // Focus can leave the shadow root when a drawer redraws: Escape on the page still closes the open drawer.
  document.addEventListener('keydown', e => { if (e.key !== 'Escape' || !S.cOpen || e.composedPath().includes(R) || $('#p-connect')?.hidden) return
    const was = S.cOpen; S.cOpen = S.panel = ''; S.hist = null; draw(); focusSoon(`[data-kc-plat="${was}"]`) })
  R.addEventListener('input', e => {
    if (e.target.id !== 'kcFind') return
    S.q = e.target.value; const pos = e.target.selectionStart; draw(); const f = $('#kcFind'); if (f) { f.focus(); f.setSelectionRange(pos, pos) }
  })
  R.addEventListener('submit', e => {
    const f = e.target.closest('[data-kc-form]'); if (!f) return
    e.preventDefault()
    const team = curTeam(), k = S.plat[S.side], p = PLAT[k], x = T(team).plats[k], v = (f.elements.v?.value ?? '').trim()
    if (f.dataset.kcForm === 'key') {
      if (v.length < (k === 'gg' ? 12 : 8)) { S.err = `${p.key} chưa đúng`; return redrawPanel() }
      if (k === 'gg' && !/^\d{3}-\d{3}-\d{4}$/.test(v)) { S.err = 'MCC dạng 123-456-7890'; return redrawPanel() }
      if (x.live) { S.err = ''; S.busy = 'key'; redrawPanel()
        return api(team, k, 'key.add', { value: v }).then(r => { S.busy = ''; if (!r.ok) S.err = r.err; else { x.keys.push(keyRow(r.key)); f.reset() } redrawPanel() }) }
      const fresh = { n: x.keys.some(y => /\d$/.test(y.n)) ? `${p.key} ${x.keys.length + 1}` : p.key, mask: k === 'gg' ? v : v.slice(-4), plain: k === 'gg', sees: 0, fresh: true }
      x.keys.push(fresh); const w = x.keys.find(y => y.warn); if (w) { x.keys.splice(x.keys.indexOf(w), 1); x.why = ''; x.st = 'ok' }
      S.err = ''; redrawPanel()
      return setTimeout(() => { fresh.fresh = false; fresh.sees = w ? w.sees : Math.max(1, x.items.length ? 2 : 0); redrawPanel() }, 1200)
    }
    if (f.dataset.kcForm === 'add') {
      const who = f.elements.who.value
      const ok = k === 'fb' ? /^(act_)?\d{8,}$/.test(v) : k === 'gg' ? /^\d{3}-\d{3}-\d{4}$/.test(v) : /^[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(v.replace(/^https?:\/\//, ''))
      if (!ok) { S.err = k === 'fb' ? 'ID dạng act_ và 8 số trở lên' : k === 'gg' ? 'ID dạng 123-456-7890' : 'Link page chưa đúng'; return redrawPanel() }
      const sub = k === 'fb' ? (v.startsWith('act_') ? v : 'act_' + v) : v.replace(/^https?:\/\//, '')
      if (x.items.some(i => i.sub === sub)) { S.err = 'Đã có trong danh sách'; return redrawPanel() }
      if (x.live) { S.err = ''; S.busy = 'add'; redrawPanel()
        return api(team, k, 'item.add', { ref: sub, person: pidOf(team, who) }).then(r => { S.busy = ''
          if (!r.ok) { S.err = r.err; return redrawPanel() }
          const i = { id: id(), n: r.item?.name || sub, sub: r.item?.ref || sub, who, v1: '0', v2: '—', last: '—', st: who ? 'warn' : 'warn', note: who ? 'Đang đọc lần đầu' : 'Chưa có người giữ' }
          x.items.unshift(i); S.flash = i.id; draw(); setTimeout(() => { S.flash = '' }, 900) }) }
      const i = { id: id(), n: p.add === 'page' ? sub.split('/').pop() || sub : `${CODE(team)}-${k.toUpperCase()}-MỚI`, sub, who, v1: '0', v2: '—', last: NOW, st: 'warn', note: 'Đang đọc lần đầu' }
      x.items.unshift(i); S.err = ''; S.flash = i.id; draw()
      return setTimeout(() => { Object.assign(i, { st: who ? 'ok' : 'warn', note: who ? '' : 'Chưa có người giữ' }); S.flash = ''; draw() }, 1500)
    }
    if (f.dataset.kcForm === 'hist') {
      const from = f.elements.from.value, to = f.elements.to.value
      if (!from || !to || from > to) { S.hist = null; return }
      const days = (Date.parse(to) - Date.parse(from)) / 864e5 + 1, n = Math.round(days * (f.elements.src.value ? 9 : 9 * x.items.length) * (0.8 + adR(days) * 0.4))
      S.hist = { run: true }; redrawPanel()
      return setTimeout(() => { S.hist = { done: true, n, add: Math.round(n * 0.03) }; redrawPanel() }, 1400)
    }
  })

  return { draw, teams: () => TEAMS, team: () => curTeam(), people: () => T(curTeam()).people.map(p => p.n),
    /** /api/live was read again: the real sources and people of every Team drawn so far follow it; sample lines keep their edits. */
    refresh() { if (!LIVE) return; for (const t of Object.keys(M)) { const f = build(t); M[t].people = f.people; for (const k of ['fb', 'gg', 'pos']) M[t].plats[k] = f.plats[k] } draw() } }
}
