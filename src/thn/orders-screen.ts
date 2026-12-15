// @ts-nocheck
// Quản lý đơn hàng (mockup output/thn-redesign/thn-don-hang.html, approved 15/12/2026; user: show the customer in full).
// One screen for both data sources: the sample (more.ts) and the Worker's /api/orders (more-live.ts) hand it the same
// order shape (cloud/src/orders.ts shape()) through load(team, day). Desktop: a table with every column mrecom.vn has,
// a click opens the order on the right. Phone (< 760px): cards, the order slides up from the bottom.
import css from './orders-screen.css?inline'

/** The order shape /api/orders answers (cloud/src/orders.ts). */
export type Ord = {
  id: string; show: string; at: string; status: string; status_name: string
  name: string; phone: string; address: string; package: string; items: [string, number, number][]
  goods: number; ship: number; cod: number; currency: string; link: string; page_key: string | null; campaign: string
  person_id: string | null; counted: number
}

// What an order is to THN, in the order the filters show them. Copilot citations name these keys (more-live focus).
export const KINDS = { all: ['Tất cả đơn', ''], ok: ['Đã tính', 'ok'], wait: ['Chờ đặt giá', 'act'], unheld: ['Chưa có người giữ', 'warn'], cancel: ['Đã huỷ', 'bad'] }
export const kindOf = (o: Ord) => o.status === '6' ? 'cancel' : !o.counted ? 'wait' : o.person_id ? 'ok' : 'unheld'

// Where the customer bought, from the page the order names: the Team's pages first (platform as Cấu hình kết nối has
// it), then the host. One table, so a new builder is one line.
const HOSTS: [RegExp, string][] = [[/ladi(page)?\.|\.ladi\./i, 'LadiPage'], [/webcake|wcake/i, 'Webcake'], [/shopee\./i, 'Shopee'], [/tiktok\./i, 'TikTok']]
const SRC_TONE = { LadiPage: 'lp', Webcake: 'wc' }
const CUR = { VND: [' đ', ''], THB: ['', '฿'], MYR: ['', 'RM'], PHP: ['', '₱'], USD: ['', '$'] }
const SVG = {
  phone: '<svg class="i sm" viewBox="0 0 24 24"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>',
  place: '<svg class="i sm" viewBox="0 0 24 24"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>',
  copy: '<svg class="i xs" viewBox="0 0 24 24"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
}

type Opts = {
  host: HTMLElement; root: ShadowRoot | Document; icon: (n: string, c?: string) => string; fold: (s: string) => string
  teams: () => { id: string; name: string; currency?: string }[]; personName: (id: string) => string | null
  pages?: () => [string, string][] // [platform, page key]
  load: (team: string, day: string) => Promise<{ orders: Ord[]; err?: string[]; at?: string }>
  firstTeam?: () => string
}

export function mountOrders(o: Opts) {
  const { host, icon, fold } = o
  if (!o.root.querySelector('style[data-od]')) { const s = document.createElement('style'); s.dataset.od = ''; s.textContent = css; ((o.root as Document).head ?? o.root).append(s) }
  const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
  const vnDay = (ms: number) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
  const hm = (s: string) => { if (!s) return '—'; const d = new Date(/Z$|[+-]\d\d:\d\d$/.test(s) ? s : s.slice(0, 19) + 'Z'); return new Date(d.getTime() + 7 * 3600e3).toISOString().slice(11, 16) }
  const dm = (iso: string) => `${+iso.slice(8, 10)}/${+iso.slice(5, 7)}`
  const money = (v: number, cur: string) => { const [a, b] = CUR[cur] ?? [' ' + cur, '']; return b + Math.round(v).toLocaleString('vi-VN') + a }

  let team = '', day = vnDay(Date.now()), kind = 'all', q = '', src = '', who = '', pick = '', rows: Ord[] = [], err: string[] = [], at = '', busy = false, loadedAt = 0, ask = 0

  const platform = (x: Ord) => {
    const p = (o.pages?.() ?? []).find(([, k]) => k && x.page_key && k.toLowerCase() === x.page_key)
    if (p) return /ladi/i.test(p[0]) ? 'LadiPage' : /webcake/i.test(p[0]) ? 'Webcake' : p[0]
    return HOSTS.find(([re]) => re.test(x.link))?.[1] ?? (x.link ? 'Trang khác' : 'POS')
  }
  const tag = (k: string) => `<span class="tag ${KINDS[k][1]}">${KINDS[k][0]}</span>`
  const srcTag = (x: Ord) => { const p = platform(x); return `<span class="od-src ${SRC_TONE[p] ?? ''}">${esc(p)}</span>` }
  const href = (l: string) => /^https?:\/\//i.test(l) ? l : 'https://' + l
  const shortLink = (l: string) => l.replace(/^https?:\/\/(www\.)?/i, '').replace(/\?.*$/, '')
  const runner = (x: Ord) => x.person_id ? o.personName(x.person_id) : null
  const goodsLine = (x: Ord) => x.items.map(i => `${i[0]} × ${i[1]}`).join(' · ')

  function list() {
    const f = fold(q.trim()), digits = q.replace(/\D/g, '')
    return rows.filter(x => (kind === 'all' || kindOf(x) === kind) && (!src || platform(x) === src) && (!who || (who === '-' ? !x.person_id : x.person_id === who))
      && (!f || fold([x.show, x.id, x.name, x.address, x.package, goodsLine(x), x.link].join(' ')).includes(f) || (digits.length >= 3 && x.phone.replace(/\D/g, '').includes(digits))))
  }

  async function load(force = false) {
    if (!team) team = o.firstTeam?.() || o.teams()[0]?.id || ''
    if (!team || busy) return
    if (!force && Date.now() - loadedAt < 60e3 && rows.length) return draw()
    busy = true; const mine = ++ask; draw()
    try { const r = await o.load(team, day); if (mine !== ask) return; rows = r.orders ?? []; err = r.err ?? []; at = r.at ?? new Date().toISOString(); loadedAt = Date.now() }
    catch { if (mine === ask) err = ['Chưa đọc được POS, thử lại sau'] }
    finally { if (mine === ask) { busy = false; draw() } }
  }

  function draw() {
    const L = list(), cur = rows[0]?.currency ?? o.teams().find(t => t.id === team)?.currency ?? 'VND'
    const count = k => k === 'all' ? rows.length : rows.filter(x => kindOf(x) === k).length
    const days = Array.from({ length: 7 }, (_, i) => vnDay(Date.now() - i * 86400e3))
    const people = [...new Map(rows.filter(x => x.person_id).map(x => [x.person_id, runner(x) ?? 'Nhân sự'])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'vi'))
    const srcs = [...new Set(rows.map(platform))]
    const sel = (id: string, label: string, opts: [string, string][], v: string) => `<select class="od-sel" data-od-set="${id}" aria-label="${label}">${opts.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
    const sum = L.filter(x => x.status !== '6').reduce((a, x) => a + x.goods, 0)
    // The package column only when some order names one (POS notes of a Team may never carry it).
    const pkCol = rows.some(x => x.package)
    const row = (x: Ord) => { const k = kindOf(x), r = runner(x); return `<tr data-od="${esc(x.id)}" aria-selected="${pick === x.id}">
      <td class="t"><b class="num">${hm(x.at)}</b><small class="mono">#${esc(x.show)}</small></td>
      <td class="c"><b>${esc(x.name) || '<i>Không tên</i>'}</b><span class="mono">${esc(x.phone) || '—'}</span></td>
      <td class="addr"><span>${esc(x.address) || '—'}</span></td>
      ${pkCol ? `<td class="pk">${x.package ? `<b>${esc(x.package)}</b>` : '<span class="none">—</span>'}</td>` : ''}
      <td class="gd">${x.items.length ? x.items.map(i => `<div>${esc(i[0])} <span>× ${i[1]}</span></div>`).join('') : '<span class="none">—</span>'}</td>
      <td class="r"><b class="num">${x.goods ? money(x.goods, x.currency) : '—'}</b></td>
      <td class="r num">${x.ship ? money(x.ship, x.currency) : '<span class="none">0</span>'}</td>
      <td class="who ${r ? '' : 'none'}"><b>${r ? esc(r) : 'Chưa có người giữ'}</b></td>
      <td class="src">${srcTag(x)}${x.link ? `<a href="${esc(href(x.link))}" target="_blank" rel="noopener noreferrer" title="${esc(x.link)}">${esc(shortLink(x.link))}</a>` : ''}</td>
      <td>${tag(k)}</td></tr>` }
    const card = (x: Ord) => { const k = kindOf(x); return `<button class="od-card" data-od="${esc(x.id)}">
      <span class="l1"><span class="num">${hm(x.at)}</span><span class="mono">#${esc(x.show)}</span>${tag(k)}</span>
      <span class="l2"><b>${esc(x.name) || 'Không tên'}</b><span class="num">${x.goods ? money(x.goods, x.currency) : '—'}</span></span>
      <span class="l3">${esc([x.package, goodsLine(x)].filter(Boolean).join(' · ') || 'Chưa có sản phẩm')}</span>
      <span class="l4">${srcTag(x)}<span>${esc(shortLink(x.link))}</span></span></button>` }

    host.innerHTML = `<div class="od">
      <div class="od-h"><div><h2>Quản lý đơn hàng</h2><p>${sel('team', 'Team', o.teams().map(t => [t.id, 'Team ' + t.name]), team)}<span>${day === days[0] ? 'Hôm nay' : 'Ngày'} ${dm(day)}${at ? ` · POS đọc lúc ${hm(at)}` : ''}</span></p></div>
        <button class="od-btn" data-od-reload ${busy ? 'disabled' : ''}>${icon('sync', 'sm')}${busy ? 'Đang đọc POS…' : 'Đọc lại'}</button></div>
      <div class="od-k" role="group" aria-label="Lọc theo trạng thái">${Object.keys(KINDS).map(k => `<button aria-pressed="${kind === k}" data-od-kind="${k}" class="${k === 'unheld' && count(k) ? 'warn' : ''}"><b class="num">${count(k)}</b><small>${KINDS[k][1] ? `<i class="${KINDS[k][1]}"></i>` : ''}${KINDS[k][0]}</small></button>`).join('')}</div>
      <div class="od-bar"><label class="od-find">${icon('search', 'sm')}<input data-od-q value="${esc(q)}" placeholder="Mã đơn, tên khách, SĐT, địa chỉ, sản phẩm" aria-label="Tìm đơn"></label>
        ${sel('src', 'Nguồn', [['', 'Mọi nguồn'], ...srcs.map(s => [s, s])], src)}
        ${sel('who', 'Nhân sự', [['', 'Mọi nhân sự'], ...people, ['-', 'Chưa có người giữ']], who)}
        ${sel('day', 'Ngày', days.map((d, i) => [d, i === 0 ? 'Hôm nay' : i === 1 ? 'Hôm qua' : dm(d)]), day)}
        <span class="od-n">${L.length} đơn${sum ? ` · ${money(sum, cur)}` : ''}</span></div>
      ${err.length ? `<p class="od-err">${icon('alert', 'sm')}${esc([...new Set(err)].join(' · '))}</p>` : ''}
      ${!rows.length && busy ? '<p class="od-empty">Đang đọc đơn từ POS…</p>'
        : !L.length ? `<p class="od-empty">${rows.length ? 'Không có đơn phù hợp.' : 'Ngày này chưa có đơn nào.'}</p>`
        : `<div class="od-tbl"><table><thead><tr><th>Thời gian</th><th>Khách hàng</th><th>Địa chỉ</th>${pkCol ? '<th>Gói / combo</th>' : ''}<th>Sản phẩm</th><th class="r">Tiền hàng</th><th class="r">Ship</th><th>Nhân sự</th><th>Trang khách mua</th><th>Trạng thái</th></tr></thead><tbody>${L.map(row).join('')}</tbody></table></div>
           <div class="od-cards">${L.map(card).join('')}</div>`}
    </div><div class="od-scrim" data-od-x ${pick ? '' : 'hidden'}></div><aside class="od-dr ${pick ? 'on' : ''}" aria-label="Chi tiết đơn">${pick ? detail(rows.find(x => x.id === pick)) : ''}</aside>`
  }

  function detail(x?: Ord) {
    if (!x) return ''
    const k = kindOf(x), r = runner(x), p = platform(x)
    return `<div class="grab"></div><div class="dr-h"><div><div class="id mono">#${esc(x.show)} · ${dm(vnDay(new Date(/Z$|[+-]\d\d:\d\d$/.test(x.at) ? x.at : x.at.slice(0, 19) + 'Z').getTime()))} ${hm(x.at)} · ${esc(p)}</div><h3>${esc(x.name) || 'Không tên'}</h3><div class="st">${tag(k)}${x.status_name ? `<span>POS: ${esc(x.status_name)}</span>` : ''}</div></div>
      <button class="x" data-od-x aria-label="Đóng">${icon('x')}</button></div>
    <div class="dr-b">
      <section><h4>Khách hàng</h4>
        <div class="cust">${SVG.phone}${x.phone ? `<a class="mono" href="tel:${esc(x.phone.replace(/[^\d+]/g, ''))}">${esc(x.phone)}</a><button class="od-mini" data-od-copy="${esc(x.phone)}">${SVG.copy}Chép</button>` : '<span class="none">Không có SĐT</span>'}</div>
        <div class="cust">${SVG.place}<span>${esc(x.address) || '<span class="none">Không có địa chỉ</span>'}</span></div></section>
      <section><h4>${esc(x.package || 'Hàng trong đơn')}</h4>
        ${x.items.length ? `<table class="lines">${x.items.map(i => `<tr><td>${esc(i[0])}</td><td class="q">× ${i[1]}</td><td class="num">${i[2] ? money(i[2] * i[1], x.currency) : 'Quà'}</td></tr>`).join('')}</table>` : '<p class="none">POS chưa ghi sản phẩm.</p>'}
        <div class="sum"><span>Tiền hàng</span><b class="num">${x.goods ? money(x.goods, x.currency) : '—'}</b><span>Phí ship</span><b class="num">${x.ship ? money(x.ship, x.currency) : '0'}</b><span class="tot">Thu khách (COD)</span><b class="tot num">${x.cod ? money(x.cod, x.currency) : '—'}</b></div></section>
      <section><h4>Nguồn đơn</h4><dl class="facts">
        <dt>Trang mua</dt><dd>${srcTag(x)} ${x.link ? `<a href="${esc(href(x.link))}" target="_blank" rel="noopener noreferrer">${esc(shortLink(x.link))}</a>` : '<span class="none">Đơn không ghi link</span>'}</dd>
        <dt>Campaign</dt><dd class="mono">${esc(x.campaign) || '—'}</dd>
        <dt>Người chạy</dt><dd>${r ? esc(r) : '<b class="warn">Chưa có người giữ</b>'}</dd></dl></section>
      <section><h4>Đường đi của đơn</h4><ol class="road">
        <li><time class="mono">${hm(x.at)}</time><i></i><span><b>Khách đặt${x.link ? ` trên ${esc(p)}` : ''}</b>${x.link ? ` · ${esc(shortLink(x.link).split('/')[0])}` : ''}</span></li>
        <li><time class="mono">${hm(x.at)}</time><i></i><span><b>POS nhận đơn</b> #${esc(x.show)}</span></li>
        <li class="${r ? '' : 'stop'}"><time></time><i></i><span>${r ? `<b>Gán ${esc(r)}</b>` : '<b>Chưa gán người</b> · link không mang mã Ads của ai'}</span></li>
        <li class="${k === 'ok' || k === 'unheld' ? '' : 'stop'}"><time></time><i></i><span>${k === 'cancel' ? '<b>POS đã huỷ</b>' : k === 'wait' ? '<b>Chờ sale đặt giá</b>' : '<b>Đã tính doanh số</b>'}</span></li></ol></section>
    </div>`
  }

  host.addEventListener('click', e => {
    const t = e.target as HTMLElement
    const k = t.closest('[data-od-kind]'); if (k) { kind = k.dataset.odKind; return draw() }
    if (t.closest('[data-od-reload]')) return load(true)
    const c = t.closest('[data-od-copy]'); if (c) { navigator.clipboard?.writeText(c.dataset.odCopy); c.lastChild.textContent = 'Đã chép'; return }
    if (t.closest('[data-od-x]')) { pick = ''; return draw() }
    if (t.closest('a')) return
    const r = t.closest('[data-od]'); if (r) { pick = r.dataset.od; draw() }
  })
  host.addEventListener('input', e => {
    const t = e.target as HTMLInputElement
    if (t.matches('[data-od-q]')) { q = t.value; const pos = t.selectionStart; draw(); const i = host.querySelector<HTMLInputElement>('[data-od-q]'); i.focus(); i.setSelectionRange(pos, pos) }
  })
  host.addEventListener('change', e => {
    const t = e.target as HTMLSelectElement, k = t.dataset.odSet; if (!k) return
    if (k === 'team' || k === 'day') { if (k === 'team') team = t.value; else day = t.value; pick = ''; who = ''; rows = []; return load(true) }
    if (k === 'src') src = t.value; if (k === 'who') who = t.value; draw()
  })
  addEventListener('keydown', e => { if (e.key === 'Escape' && pick && host.isConnected && !host.closest('[hidden]')) { pick = ''; draw() } })

  return {
    /** The screen came to the front: read POS (again after a minute). */
    show() { load() },
    /** Redraw (names or pages changed) without reading POS. */
    draw,
    /** A Copilot citation points here: its Team and kind of order. */
    focus(s: { team?: string; kind?: string } = {}) { if (s.team && s.team !== team) { team = s.team; rows = [] } if (s.kind && KINDS[s.kind]) kind = s.kind; load(!rows.length) },
  }
}
