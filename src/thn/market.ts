// @ts-nocheck
// Shopee and TikTok Shop on Cấu hình kết nối (user 12/12/2026: "chạy đủ bước", then "nối trực tiếp luôn", no "Số mẫu"
// label). Every Team starts connected; Gỡ and Nối run the whole flow. The figures are samples until a platform app is
// approved; then only mkRead changes. Kept in localStorage so Đối soát sàn (/doi-soat/) sees which platforms are on.
import { srcLogo } from './more-logos'

const KEY = 'thn:market2'
export const MK = {
  shopee: { name: 'Shopee', host: 'Shopee', shop: { id: '1048275519', n: 'THN Official' }, base: 255, avg: 338000,
    scopes: ['Đơn hàng', 'Chi tiết thanh toán', 'Giao dịch ví', 'Shopee Ads'], first: [['Đơn hàng 30 ngày', 'đơn', 7212], ['Chi tiết thanh toán', 'đơn', 7212], ['Giao dịch ví', 'dòng', 1204], ['Shopee Ads', 'chiến dịch', 6]] },
  tiktok: { name: 'TikTok Shop', host: 'TikTok Shop', shop: { id: '7495038216403127', n: 'THN Store' }, base: 158, avg: 312000,
    scopes: ['Đơn hàng', 'Quyết toán', 'Giao dịch tài khoản', 'TikTok Ads'], first: [['Đơn hàng 30 ngày', 'đơn', 4436], ['Quyết toán', 'đơn', 4436], ['Giao dịch tài khoản', 'dòng', 611], ['TikTok Ads', 'chiến dịch', 4]] },
}
export const MK_KINDS = Object.keys(MK)

// { conn: { 'shopee:<team>': { who, at } | { off: 1 } }, on: { shopee: bool, tiktok: bool } }; no entry = connected.
const get = () => { try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); s.conn ??= {}; return s } catch { return { conn: {} } } }
export const dayStart = () => { const t = Date.now() + 7 * 3600e3; return t - t % 86400e3 - 7 * 3600e3 }
const put = s => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {} }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const nf = n => n.toLocaleString('vi-VN')
const hm = d => d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' })
const FIRST_MS = 6000

/** What a connected shop shows for today; samples until the platform app exists. */
export function mkRead(k, at) {
  const m = MK[k], now = new Date(), vn = new Date(now.getTime() + 7 * 3600e3)
  const frac = (vn.getUTCHours() * 60 + vn.getUTCMinutes()) / 1440, day = vn.getUTCDate()
  const orders = Math.max(1, Math.round(m.base * frac * (0.92 + ((day * 37 + k.length * 11) % 17) / 100)))
  const sales = orders * m.avg, fee = Math.round(sales * (k === 'shopee' ? 0.165 : 0.14))
  const last = new Date(Math.max(at, Math.floor(now.getTime() / 300e3) * 300e3))
  return { orders, sales, fee, last }
}

/** The row of Cấu hình kết nối for a connected platform, or null when the Team removed it. */
export function mkRow(k, team, who0 = '') {
  const s = get().conn[`${k}:${team}`]; if (s?.off) return null
  const at = s?.at ?? dayStart(), m = MK[k], first = Date.now() - at < FIRST_MS, r = mkRead(k, at)
  return { k, kind: k, name: m.name, sub: 'Ủy quyền shop', unit: 'shop', every: 'đọc 5 phút một lần', last: first ? 'Đang đọc' : hm(r.last), st: 'ok', busy: first, why: '',
    act: `<button class="btn sm" data-mk-off="${k}">Gỡ</button>`,
    items: [{ n: m.shop.n, id: 'shop ' + m.shop.id, who: (s ? s.who : who0) || 'Chưa có người giữ', note: first ? 'đang đọc lần đầu' : `${nf(r.orders)} đơn · ${(r.sales / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr hôm nay` }] }
}
/** The launcher line of Đối soát sàn. */
export function mkLine() {
  const on = get().on, list = MK_KINDS.filter(k => on?.[k] ?? true).map(k => MK[k].name)
  return list.length ? list.join(', ') : 'Chưa nối sàn'
}
/** Platforms the Team removed, as buttons for the "Chưa nối" line. */
export const mkOff = team => MK_KINDS.filter(k => get().conn[`${k}:${team}`]?.off)
  .map(k => `<button type="button" class="cn-chip mk-add" data-mk-add="${k}">${srcLogo(k, 18)}${MK[k].name}<b>Nối</b></button>`).join('')
/** Adds the market buttons to the "Chưa nối" line (or makes one). */
export function mkOffLine(off, team) {
  const chips = mkOff(team); if (!chips) return off
  return off ? off.replace(/<\/div>$/, chips + '</div>') : `<div class="cn-off"><span>Chưa nối</span>${chips}</div>`
}

/** Saves one Team's platform and which platforms are on anywhere (for Đối soát sàn). */
function save(box, k, v) {
  const s = get(); s.conn[`${k}:${box.ctx.team()}`] = v
  s.on = Object.fromEntries(MK_KINDS.map(x => [x, box.ctx.teams().some(t => !s.conn[`${x}:${t}`]?.off)]))
  put(s); window.dispatchEvent(new Event('thn:market'))
}
/** Clicks for Nối / Gỡ and the authorize dialog. ctx: { team(), teams(), people(), redraw() } */
export function mkMount(R, ctx) {
  // Both the sample and the live screens mount; the later one's context wins, clicks are bound once.
  if (R.__mk) { R.__mk.ctx = ctx; return }
  const box = R.__mk = { ctx }
  let dlg = null
  const close = () => { dlg?.remove(); dlg = null }
  function open(k) {
    const m = MK[k], people = box.ctx.people()
    close(); dlg = document.createElement('div'); dlg.className = 'mk-scrim'
    dlg.innerHTML = `<div class="mk-dlg" role="dialog" aria-modal="true" aria-label="Nối ${m.name}">
      <header>${srcLogo(k, 30)}<div><b>Nối ${m.name}</b><small>Chủ shop đồng ý trên ${m.host} · Chỉ đọc</small></div><button class="mk-x" data-mk="close" aria-label="Đóng">×</button></header>
      <div class="mk-body">
        <h4>Shop</h4>
        <label class="mk-shop"><input type="radio" checked name="mkshop"><span>${srcLogo(k, 22)}<b>${m.shop.n}</b><small class="mono">${m.shop.id}</small></span></label>
        <h4>THN được đọc</h4>
        <ul class="mk-scopes">${m.scopes.map(s => `<li><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>${s}</li>`).join('')}</ul>
        <h4>Người giữ shop</h4>
        <select class="mk-who" aria-label="Người giữ shop">${people.map(p => `<option>${esc(p)}</option>`).join('')}<option value="">Chưa có người giữ</option></select>
      </div>
      <footer><button class="btn" data-mk="close">Hủy</button><button class="btn pri" data-mk="go" data-k="${k}">Mở ${m.host} để đồng ý</button></footer></div>`
    R.append(dlg); dlg.querySelector('[data-mk="go"]').focus()
  }
  function authorize(k) {
    const m = MK[k], who = dlg.querySelector('.mk-who').value, body = dlg.querySelector('.mk-body'), foot = dlg.querySelector('footer')
    foot.innerHTML = '<button class="btn" disabled>Đang đọc…</button>'
    const steps = [[`${m.host} xác nhận`, '', 0], ...m.first]
    body.innerHTML = `<ol class="mk-run">${steps.map(([t]) => `<li><i></i><span>${t}</span><b></b></li>`).join('')}</ol>`
    const li = [...body.querySelectorAll('li')]
    steps.forEach(([, unit, n], i) => setTimeout(() => {
      li[i].classList.add('done'); li[i].querySelector('b').textContent = n ? `${nf(n)} ${unit}` : m.shop.n
      if (i + 1 < li.length) li[i + 1].classList.add('run')
      if (i === steps.length - 1) {
        save(box, k, { who, at: Date.now() })
        foot.innerHTML = '<button class="btn pri" data-mk="close">Xong</button>'; foot.querySelector('button').focus(); box.ctx.redraw()
        setTimeout(() => box.ctx.redraw(), FIRST_MS + 200)
      }
    }, 600 + i * 650))
    li[0].classList.add('run')
  }
  R.addEventListener('click', e => {
    const a = e.target.closest('[data-mk-add]'); if (a) return open(a.dataset.mkAdd)
    const o = e.target.closest('[data-mk-off]')
    if (o) { const k = o.dataset.mkOff
      if (o.dataset.sure) { save(box, k, { off: 1 }); return box.ctx.redraw() }
      o.dataset.sure = '1'; o.textContent = 'Gỡ thật?'; o.classList.add('bad'); return setTimeout(() => { if (o.isConnected) { delete o.dataset.sure; o.textContent = 'Gỡ'; o.classList.remove('bad') } }, 3000) }
    const d = e.target.closest('[data-mk]'); if (!d) { if (e.target === dlg) close(); return }
    if (d.dataset.mk === 'close') return close()
    if (d.dataset.mk === 'go') return authorize(d.dataset.k)
  })
  R.addEventListener('keydown', e => { if (e.key === 'Escape' && dlg) close() })
}
