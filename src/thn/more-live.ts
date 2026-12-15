// @ts-nocheck
// Bệ phóng on the Worker's real figures (/api/live): Nhân sự, Quảng cáo, Quản lý đơn hàng (Cấu hình kết nối: conn.ts).
// The demo only reads Facebook, Google and POS and says who an order or a cost belongs to. So these screens show and explain;
// they offer no button that would have to write somewhere. The six other screens have no real source here and stay sample screens.
import { LIVE } from './source'
import { mkLine } from './market'
import { mountOrders } from './orders-screen'
import { mountAds } from './ads-screen'

const SAMPLE = ['feed', 'requests', 'leave', 'attend', 'calendar', 'task', 'docs', 'notes', 'rewards']
const LIMIT = 30, DAYS = 11
const vn = d => new Date(d.getTime() + 7 * 3600e3)
const utc = s => new Date(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s.slice(0, 19) + 'Z')
const hm = s => s ? vn(utc(s)).toISOString().slice(11, 16) : '—'
const dm = iso => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`
const today = () => vn(new Date()).toISOString().slice(0, 10)
const lastDays = () => Array.from({ length: DAYS }, (_, i) => vn(new Date(Date.now() - (DAYS - 1 - i) * 86400e3)).toISOString().slice(0, 10))
const tr = n => (n / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' triệu'
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const last = name => name.trim().split(/\s+/).pop()

export function mountMoreLive({ R, $, $$, say, icon, fmt, pct, ini, fold, APPS }) {
  const team = id => LIVE.teams.find(t => t.uuid === id), person = id => LIVE.people.find(p => p.uuid === id)
  const real = p => !String(p.uuid).startsWith('unk:')
  let T = '', pMore = false, picked = ''

  /** Month to date per person: sales (90%), cost, orders, and the same per day. */
  function tally() {
    const m = today().slice(0, 7), by = new Map()
    for (const [pid, date, n, v, c] of LIVE.days) {
      if (!date.startsWith(m)) continue
      const x = by.get(pid) ?? { s: 0, c: 0, n: 0, d: new Map() }
      x.s += v; x.c += c; x.n += n; x.d.set(date, { s: v, c, n }); by.set(pid, x)
    }
    return by
  }
  /** Cost per ad account: today, month to date, and the last days. */
  function accounts() {
    const t = today(), m = t.slice(0, 7), days = lastDays(), by = new Map()
    for (const [k, date, c] of LIVE.acc_days) { const x = by.get(k) ?? { today: 0, month: 0, d: new Map() }; if (date === t) x.today += c; if (date.startsWith(m)) x.month += c; x.d.set(date, c); by.set(k, x) }
    const off = new Set((LIVE.sources?.log ?? []).filter(l => l[0] === 'google' && !l[4] && /NOT_ENABLED/.test(l[5] ?? '') && Date.now() - utc(l[2]) < 3 * 3600e3).map(l => String(l[1])))
    return LIVE.accounts.map(a => { const x = by.get(`${a.platform}:${a.account_id}`) ?? { today: 0, month: 0, d: new Map() }
      return { ...a, pf: a.platform === 'google' ? 'GG' : 'FB', who: person(a.employee_uuid)?.name ?? '', today: x.today, month: x.month, days: Object.fromEntries([...x.d].filter(([d]) => d.startsWith(m))), bars: days.map(d => x.d.get(d) ?? 0), off: a.platform === 'google' && off.has(String(a.account_id).replace(/-/g, '')) } })
  }
  const intake = () => { const r = (LIVE.intake ?? []).find(x => x[0] === today()); return r ? { all: r[1], wait: r[2], cancel: r[3], ok: r[4] } : { all: 0, wait: 0, cancel: 0, ok: 0 } }
  const unheldToday = () => LIVE.days.filter(r => String(r[0]).startsWith('unk:') && r[1] === today()).reduce((a, r) => a + r[2], 0)
  /** How far POS is read: the shop read least far, and how many minutes that is behind now. */
  const posAt = t => { const at = (LIVE.sources?.pos ?? []).filter(s => !t || s[1] === t).map(s => +s[2] || 0); if (!at.length || !Math.min(...at)) return null
    const min = Math.min(...at); return { iso: new Date(min * 1000).toISOString(), lag: Math.max(0, Math.round((Date.now() / 1000 - min) / 60)) } }

  /* ── Quảng cáo (ads-screen.ts): costs per account and day from /api/live; rows typed by hand stay on this browser ── */
  const manKey = t => 'thn.ad-man.' + t
  const manOf = t => { try { return JSON.parse(localStorage.getItem(manKey(t)) ?? '[]') } catch { return [] } }
  const manPut = (t, l) => { try { localStorage.setItem(manKey(t), JSON.stringify(l)) } catch {} }
  const AD = mountAds({ host: $('#p-ads'), root: R, icon, fold, src: {
    teams: () => LIVE.teams.map(t => ({ id: t.uuid, name: t.name })), first: () => T,
    people: t => LIVE.people.filter(p => p.team_uuid === t && real(p)).map(p => p.name),
    accounts: t => accounts().filter(a => a.team_uuid === t).map(a => ({ id: String(a.account_id), pf: a.pf === 'GG' ? 'gg' : 'fb', name: a.name || String(a.account_id), who: a.who,
      today: a.today, month: a.month, days: a.days, bars: a.bars.slice(-8), st: a.off ? 'bad' : 'ok', why: a.off ? 'Google đang tắt' : '' })),
    manual: { list: manOf, add: (t, m) => manPut(t, [m, ...manOf(t)]), del: (t, i) => { const l = manOf(t); l.splice(i, 1); manPut(t, l) } },
    sales: t => { const by = tally(); return LIVE.people.filter(p => p.team_uuid === t).reduce((a, p) => a + (by.get(p.uuid)?.s ?? 0), 0) },
    read: () => 'Đọc lúc ' + hm(LIVE.synced_at),
  } })
  const ads = () => AD.draw()

  /* ── Nhân sự ── */
  function people() {
    const by = tally(), all = LIVE.people.filter(real), active = all.filter(p => by.has(p.uuid)), noCode = all.filter(p => !p.ads_code).length
    const row = p => `<button class="who" aria-pressed="${picked === p.uuid}" data-lv="who:${p.uuid}" data-name="${fold(p.name)}"><span class="face">${ini(p.name)}</span><span><b>${esc(p.name)}</b><small>${esc(p.title || 'Nhân sự')}${p.ads_code ? `<span class="mono">${esc(p.ads_code)}</span>` : ''}</small></span>${by.has(p.uuid) ? '' : '<span class="tag" style="background:var(--t-sunk);color:var(--t-ink-3)">Chưa chạy</span>'}</button>`
    const keep = R.activeElement?.id === 'whoFind' ? R.activeElement.value : ''
    $('#p-people').innerHTML = say([[all.length, 'Người'], [LIVE.teams.length, 'Team'], [all.length - noCode, 'Có mã Ads'], [active.length, `Có số tháng ${+today().slice(5, 7)}`]],
        `<label class="find">${icon('search', 'sm')}<input id="whoFind" placeholder="Tìm người" aria-label="Tìm người"></label><button class="more" data-lv="pmore" aria-expanded="${pMore}">Chi tiết</button>`)
      + `<div class="extra" ${pMore ? '' : 'hidden'}>${LIVE.teams.map(t => `<span><b>${all.filter(p => p.team_uuid === t.uuid).length}</b> ở ${esc(t.name)}</span>`).join('')}<span><b>${noCode}</b> chưa có mã Ads</span></div>`
      + `<div class="org"><div class="teams" style="grid-template-columns:repeat(${LIVE.teams.length}, minmax(0, 1fr))">${LIVE.teams.map(t => { const ps = all.filter(p => p.team_uuid === t.uuid).sort((a, b) => (by.get(b.uuid)?.s ?? -1) - (by.get(a.uuid)?.s ?? -1) || (by.get(b.uuid)?.c ?? -1) - (by.get(a.uuid)?.c ?? -1) || a.name.localeCompare(b.name, 'vi'))
        return `<section class="team"><h3>${esc(t.name)}<small>${ps.length} người</small></h3>${ps.map(row).join('') || '<p style="padding:8px 0;color:var(--t-ink-3)">Chưa có ai.</p>'}</section>` }).join('')}</div></div>`
    if (keep) { const f = $('#whoFind'); f.value = keep; f.focus(); f.dispatchEvent(new Event('input', { bubbles: true })) }
  }
  function card(id) {
    picked = id
    const p = person(id), x = tally().get(id) ?? { s: 0, c: 0, n: 0 }
    $('#card').innerHTML = `<button class="close" data-card-x aria-label="Đóng">${icon('x', 'sm')}</button><span class="face lg">${ini(p.name)}</span><h3>${esc(p.name)}</h3><p class="role">${esc(p.title || 'Nhân sự')} · Team ${esc(team(p.team_uuid)?.name ?? '')}</p>
      <dl>${p.ads_code ? `<div><dt>Mã Ads</dt><dd class="mono">${esc(p.ads_code)}</dd></div>` : ''}<div><dt>Doanh số tháng</dt><dd class="num">${fmt(x.s)}</dd></div><div><dt>Chi phí QC</dt><dd class="num">${fmt(x.c)}</dd></div><div><dt>%CPQC</dt><dd class="num">${x.s ? pct(x.c / x.s * 100) + '%' : '—'}</dd></div><div><dt>Đơn đã tính</dt><dd class="num">${fmt(x.n)}</dd></div></dl>`
    $('#card').classList.add('on'); $$('.who').forEach(w => w.setAttribute('aria-pressed', w.dataset.lv === 'who:' + id))
  }

  /* ── Quản lý đơn hàng (orders-screen.ts): one Team's day read from POS by the Worker (/api/orders), customer included ── */
  const ORD = mountOrders({ host: $('#p-orders'), root: R, icon, fold,
    teams: () => LIVE.teams.map(t => ({ id: t.uuid, name: t.name, currency: t.currency })), personName: id => person(id)?.name ?? null,
    pages: () => (LIVE.pages ?? []).map(p => [p[0], p[1]]), firstTeam: () => { const n = new Map(); for (const o of LIVE.orders ?? []) n.set(o[1], (n.get(o[1]) ?? 0) + 1); return [...n].sort((a, b) => b[1] - a[1])[0]?.[0] ?? T },
    load: async (team, day) => { const r = await fetch(`/api/orders?team=${encodeURIComponent(team)}&day=${day}`, { credentials: 'same-origin' }); if (!r.ok) throw new Error(String(r.status)); return r.json() } })
  const orders = () => ORD.draw()

  /* ── Launch board lines, refresh, events ── */
  function lines() {
    const by = tally(), acc = accounts(), k = intake(), un = unheldToday(), all = LIVE.people.filter(real)
    const S = [...by.values()].reduce((a, x) => a + x.s, 0), C = [...by.values()].reduce((a, x) => a + x.c, 0)
    const over = all.filter(p => { const x = by.get(p.uuid); return x && x.s > 0 && x.c / x.s * 100 >= LIMIT }).length, off = acc.filter(a => a.off).length
    const line = {
      people: `${all.length} người, ${LIVE.teams.length} Team`,
      ads: `${acc.length} tài khoản, ${acc.filter(a => a.today > 0).length} có chi phí hôm nay`,
      orders: `${fmt(k.all)} đơn hôm nay, ${fmt(un)} chưa có người giữ`,
      recon: mkLine(),
      connect: ['Facebook, Google, POS', off ? `${off} Google tắt` : '', posAt()?.lag > 20 ? `POS chậm ${posAt().lag} phút` : ''].filter(Boolean).join(' · '),
    }
    for (const g of APPS) for (const a of g[2]) a[2] = line[a[0]] ?? 'Mẫu'
  }
  const draw = { ads, people, orders }
  function render(only) {
    if (!team(T)) T = LIVE.teams.map(t => [t.uuid, LIVE.people.filter(p => p.team_uuid === t.uuid).length ? LIVE.days.filter(r => person(r[0])?.team_uuid === t.uuid).reduce((a, r) => a + r[3], 0) : -1]).sort((a, b) => b[1] - a[1])[0][0]
    lines()
    for (const [k, f] of Object.entries(draw)) if (!only || only === k) f()
  }
  R.addEventListener('click', e => {
    const el = e.target.closest('[data-lv]'); if (!el) return
    const [k, ...rest] = el.dataset.lv.split(':'), v = rest.join(':')
    if (k === 'pmore') { pMore = !pMore; return people() }
    if (k === 'who') return card(v)
  })
  for (const id of SAMPLE) $('#p-' + id).classList.add('sample')
  $('#bp').classList.add('live')
  render()
  return {
    /** A screen came to the front. */
    shown(id) { if (id === 'orders') ORD.show() },
    /** A Copilot citation points here: stand on its Team, filter (orders kind, idle accounts) and open its person. */
    focus(id, s = {}) {
      if (s.team && team(s.team)) T = s.team
      if (id === 'orders') ORD.focus({ team: s.team, kind: s.kind })
      if (id === 'ads') AD.focus({ team: s.team, idle: s.idle })
      render()
    },
    /** /api/live was read again: redraw with the new figures. */
    refresh() { render(); if ($('#card').classList.contains('on') && person(picked)) card(picked) },
  }
}
