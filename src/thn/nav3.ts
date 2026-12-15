// Menu mockup (VITE_NAV3): Copilot is the way in (one box opens a screen or asks), a rail of icons on the left lists every
// screen of the product for those who would rather click. Mounted by shell.ts only in that build.
type Api = { ROOT: ShadowRoot; go: (v: string) => void; openMore: (id: string) => void; say: (q: string) => void }

// [action, label, icon, product ('' = both), waiting]; action 'v:x' is a view of the shell, 'm:x' a screen of Mở rộng.
const ITEMS: [string, string, string, string, number][] = [
  ['v:home', 'Tổng quan', 'home', '', 0],
  ['m:requests', 'Yêu cầu', 'inbox', 'erp', 4], ['m:people', 'Nhân sự', 'users', 'erp', 1], ['m:attend', 'Chấm công', 'clock', 'erp', 2],
  ['m:leave', 'Xin nghỉ', 'plane', 'erp', 3], ['m:task', 'Quản lý Task', 'list', 'erp', 3], ['m:calendar', 'Lịch', 'cal', 'erp', 0],
  ['m:feed', 'Bảng tin', 'news', 'erp', 2], ['m:docs', 'Tài liệu', 'folder', 'erp', 0], ['m:notes', 'Ghi chú', 'note', 'erp', 0],
  ['m:rewards', 'Đổi thưởng', 'star', 'erp', 2],
  ['m:orders', 'Đơn hàng', 'cart', 'crm', 5], ['v:cost', 'Chi phí', 'coin', 'crm', 0], ['m:report', 'Báo cáo chi phí', 'chart', 'crm', 1],
  ['m:ads', 'Quảng cáo', 'speaker', 'crm', 2], ['m:connect', 'Cấu hình kết nối', 'plug', 'crm', 1], ['m:recon', 'Đối soát sàn', 'scale', 'crm', 0],
  ['v:auto', 'Tự động', 'bolt', '', 0],
]
// The rail's groups per product ('' = no heading).
const GROUPS: Record<string, [string, string[]][]> = {
  erp: [['', ['v:home', 'm:requests']], ['Nhân sự', ['m:people', 'm:attend', 'm:leave', 'm:rewards']],
    ['Công việc', ['m:task', 'm:calendar', 'm:feed', 'm:docs', 'm:notes']], ['', ['v:auto']]],
  crm: [['', ['v:home']], ['Bán hàng', ['m:orders', 'v:cost', 'm:report', 'm:ads']], ['Nguồn', ['m:connect', 'm:recon']], ['', ['v:auto']]],
}
const P: Record<string, string> = {
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', inbox: 'M4 13h4l2 3h4l2-3h4M4 13l2-8h12l2 8v6H4z',
  users: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .8 3 3 3 6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', plane: 'M3 13l18-8-6 16-3-7z', list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  cal: 'M4 6h16v14H4zM8 3v4M16 3v4M4 10h16', news: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5',
  folder: 'M3 6h6l2 2h10v11H3z', note: 'M5 4h14v16H5zM9 8h6M9 12h6M9 16h3', star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z',
  cart: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 20h.01M17 20h.01', coin: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9h-4a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9M12 7v10',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', speaker: 'M4 10v4h4l6 4V6l-6 4zM18 9a4 4 0 0 1 0 6', plug: 'M9 3v5M15 3v5M6 8h12v3a6 6 0 0 1-12 0zM12 17v4',
  scale: 'M12 4v16M5 20h14M4 9l3-5 3 5a3 3 0 0 1-6 0zM14 9l3-5 3 5a3 3 0 0 1-6 0z', bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5h.01', spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
}
const SHORT: Record<string, string> = { 'Quản lý Task': 'Task', 'Báo cáo chi phí': 'Báo cáo', 'Cấu hình kết nối': 'Kết nối', 'Đối soát sàn': 'Đối soát' }
const svg = (k: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k]}"/></svg>`
const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').toLowerCase()

const CSS = `
.app { grid-template-columns: 216px minmax(0, 1fr); transition: grid-template-columns .25s var(--t-ease, ease); }
.app.rail-min { grid-template-columns: 60px minmax(0, 1fr); }
.app > .top { grid-column: 2; } .app > .frame { grid-column: 2; }
.rail { grid-row: 1 / 3; grid-column: 1; display: flex; flex-direction: column; gap: 1px; padding: 12px 10px; overflow: hidden auto; scrollbar-width: none; background: var(--t-sheet); border-right: 1px solid var(--t-rule); z-index: 6; min-width: 0; }
.rail .gap { flex: 1; min-height: 12px; }
.rail h6 { margin: 14px 10px 4px; font: 600 11px var(--t-font); letter-spacing: .02em; color: var(--t-ink-3); white-space: nowrap; overflow: hidden; }
.rail .sep { height: 12px; flex: none; }
.rail button { position: relative; height: 34px; padding: 0 10px; border: 0; border-radius: 9px; background: none; color: var(--t-ink-2); display: flex; align-items: center; gap: 11px; cursor: pointer; flex: none; font: 500 13.5px var(--t-font); white-space: nowrap; text-align: left; }
.rail button span { flex: 1; overflow: hidden; text-overflow: ellipsis; }
.rail button svg { width: 18px; height: 18px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; color: var(--t-ink-3); }
.rail button em { font: 500 12px var(--t-font); font-style: normal; color: var(--t-ink-3); }
.rail button:hover { background: var(--t-sunk); color: var(--t-ink); }
.rail button[aria-current=page] { background: rgba(31,63,216,.08); color: var(--t-cobalt, #1F3FD8); font-weight: 600; }
.rail button[aria-current=page] svg, .rail button[aria-current=page] em { color: var(--t-cobalt, #1F3FD8); }
.rail .fold { color: var(--t-ink-3); }
.rail .fold svg { transition: transform .25s; }
.app.rail-min .rail { padding: 12px 8px; }
.app.rail-min .rail button { padding: 0; justify-content: center; }
.app.rail-min .rail button span, .app.rail-min .rail button em { display: none; }
.app.rail-min .rail h6 { height: 1px; margin: 10px 8px; background: var(--t-rule); color: transparent; }
.app.rail-min .rail button.wait::before { content: ''; position: absolute; top: 6px; left: 25px; width: 7px; height: 7px; border-radius: 50%; background: var(--t-cobalt, #1F3FD8); box-shadow: 0 0 0 2px var(--t-sheet); }
.app.rail-min .rail .fold svg { transform: rotate(180deg); }
.app.rail-min .rail button::after { content: attr(data-tip); position: absolute; left: 50px; top: 50%; transform: translate(-4px, -50%); padding: 6px 10px; border-radius: 8px; background: var(--t-ink); color: #fff; font: 500 12.5px var(--t-font); white-space: nowrap; opacity: 0; pointer-events: none; transition: .12s; z-index: 40; }
.app.rail-min .rail button:hover::after { opacity: 1; transform: translate(0, -50%); }
.app.rail-min .rail { overflow: visible; }
.top .nav, .top #moreBtn { display: none !important; }
.top .cmd { position: relative; margin: 0 auto; width: min(620px, 52vw); height: 42px; border-radius: 14px; padding: 0 14px; border-color: var(--t-rule-2); background: var(--t-paper); box-shadow: 0 1px 2px rgba(15,23,42,.04); }
.top .cmd:focus-within { border-color: var(--t-cobalt, #1F3FD8); box-shadow: 0 0 0 4px rgba(31,63,216,.12); background: var(--t-sheet); }
.top .cmd > svg { color: var(--t-cobalt, #1F3FD8); }
.top .cmd input { font-size: 14.5px; }
.go { position: absolute; left: -1px; right: -1px; top: 48px; background: var(--t-sheet); border: 1px solid var(--t-rule-2); border-radius: 14px; box-shadow: 0 18px 40px rgba(15,23,42,.14); padding: 8px; z-index: 30; }
.go h6 { margin: 6px 10px 4px; font: 600 11px var(--t-font); letter-spacing: .04em; color: var(--t-ink-3); text-transform: uppercase; }
.go button { width: 100%; display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 0; border-radius: 9px; background: none; color: var(--t-ink); font: 500 13.5px var(--t-font); text-align: left; cursor: pointer; }
.go button svg { width: 18px; height: 18px; fill: none; stroke: var(--t-ink-3); stroke-width: 1.7; stroke-linecap: round; stroke-linejoin: round; flex: none; }
.go button small { margin-left: auto; color: var(--t-ink-3); font-weight: 400; }
.go button.hi, .go button:hover { background: var(--t-sunk); }
.go button.ask svg { stroke: var(--t-cobalt, #1F3FD8); }
.go .chips { display: flex; flex-wrap: wrap; gap: 6px; padding: 4px 10px 8px; }
.go .chips button { width: auto; padding: 5px 11px; border: 1px solid var(--t-rule-2); border-radius: 99px; font-size: 12.5px; }
`

export function mountNav3({ ROOT, go, openMore, say }: Api) {
  const $ = (s: string) => ROOT.querySelector(s) as HTMLElement, app = $('.app')
  const st = document.createElement('style'); st.textContent = CSS; ROOT.append(st)
  const prod = () => app.classList.contains('p-crm') ? 'crm' : 'erp'
  const item = (act: string) => ITEMS.find(x => x[0] === act)!
  const btn = ([act, label, ic, , n]: (typeof ITEMS)[number]) =>
    `<button data-go="${act}" class="${n ? 'wait' : ''}" data-tip="${label}${n ? ' · ' + n + ' chờ' : ''}" aria-label="${label}">${svg(ic)}<span>${SHORT[label] ?? label}</span>${n ? `<em>${n}</em>` : ''}</button>`
  const rail = document.createElement('nav'); rail.className = 'rail'; rail.setAttribute('aria-label', 'Các màn')
  let cur = 'v:home'
  // Open or folded (icons only), kept between visits; Ctrl+B folds it too.
  let min = false; try { min = localStorage.getItem('thn-rail') === 'min' } catch { /* private mode */ }
  const setMin = (v: boolean) => { min = v; app.classList.toggle('rail-min', v); try { localStorage.setItem('thn-rail', v ? 'min' : 'open') } catch { /* private mode */ } drawRail() }
  function drawRail() {
    rail.innerHTML = GROUPS[prod()].map(([h, acts], i) => (h ? `<h6>${h}</h6>` : i ? '<div class="sep"></div>' : '') + acts.map(a => btn(item(a))).join('')).join('')
      + `<span class="gap"></span><button data-go="v:guide" data-tip="Hướng dẫn" aria-label="Hướng dẫn">${svg('help')}<span>Hướng dẫn</span></button>`
      + `<button class="fold" data-fold="1" data-tip="${min ? 'Mở rộng menu' : 'Thu gọn menu'} · Ctrl B" aria-label="${min ? 'Mở rộng menu' : 'Thu gọn menu'}" aria-expanded="${!min}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6"/></svg><span>Thu gọn</span></button>`
    mark(cur)
  }
  app.prepend(rail); app.classList.toggle('rail-min', min)
  const mark = (act: string) => { cur = act; rail.querySelectorAll<HTMLElement>('[data-go]').forEach(b => b.dataset.go === act ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')) }
  const open = (act: string) => { const [k, id] = act.split(':'); k === 'v' ? go(id) : openMore(id); mark(act); close() }
  rail.addEventListener('click', e => { const b = (e.target as Element).closest('button') as HTMLElement; if (!b) return; b.dataset.fold ? setMin(!min) : open(b.dataset.go!) })
  document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); setMin(!min) } })
  drawRail()

  // The box: an empty box offers the screens used most and two questions; typing lists the screens it names and, last,
  // the question itself for Copilot. Enter takes the highlighted line.
  const input = $('#cmdInput') as HTMLInputElement, box = input.closest('.cmd') as HTMLElement
  // The bar keeps showing the latest automatic action (gon.ts); its hint says the box also opens screens.
  const hint = () => { if (input.placeholder.includes('gõ để hỏi Copilot')) input.placeholder = input.placeholder.replace('gõ để hỏi Copilot', 'gõ tên màn hoặc câu hỏi') }
  new MutationObserver(hint).observe(input, { attributes: true, attributeFilter: ['placeholder'] }); hint()
  const drop = document.createElement('div'); drop.className = 'go'; drop.hidden = true; box.append(drop)
  let lines: string[] = [], hi = 0
  const mine = () => ITEMS.filter(x => !x[3] || x[3] === prod())
  const line = (act: string, label: string, ic: string, note = '', cls = '') => `<button class="${cls}" data-line="${lines.push(act) - 1}">${svg(ic)}${label}${note ? `<small>${note}</small>` : ''}</button>`
  function draw() {
    const q = input.value.trim(); lines = []
    if (!q) {
      const top = mine().filter(x => x[4]).slice(0, 4)
      const asks = prod() === 'crm' ? ['Hôm nay ai vượt ngưỡng %CPQC?', 'Đơn nào chưa có người nhận?'] : ['Hôm nay ai đi muộn?', 'Còn bao nhiêu đơn nghỉ chờ duyệt?']
      drop.innerHTML = '<h6>Đang chờ anh</h6>' + top.map(x => line(x[0], x[1], x[2], x[4] + ' chờ')).join('')
        + '<h6>Hỏi nhanh</h6><div class="chips">' + asks.map(a => `<button data-line="${lines.push('ask:' + a) - 1}">${a}</button>`).join('') + '</div>'
    } else {
      const f = fold(q), hits = mine().filter(x => fold(x[1]).includes(f) || f.split(/\s+/).some(w => w.length > 2 && fold(x[1]).includes(w))).slice(0, 5)
      drop.innerHTML = (hits.length ? '<h6>Mở màn</h6>' + hits.map(x => line(x[0], x[1], x[2], x[4] ? x[4] + ' chờ' : '')).join('') : '')
        + '<h6>Hỏi Copilot</h6>' + line('ask:' + q, q, 'spark', 'Enter', 'ask')
    }
    hi = 0; paint(); drop.hidden = false
  }
  const paint = () => drop.querySelectorAll<HTMLElement>('[data-line]').forEach(b => b.classList.toggle('hi', +b.dataset.line! === hi))
  const close = () => { drop.hidden = true }
  const pick = (i: number) => { const a = lines[i]; if (!a) return; if (a.startsWith('ask:')) { say(a.slice(4)); close() } else open(a); input.value = ''; input.blur() }
  input.addEventListener('focus', draw); input.addEventListener('input', draw)
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = (hi + (e.key === 'ArrowDown' ? 1 : lines.length - 1)) % Math.max(1, lines.length); paint() }
    else if (e.key === 'Enter') { e.preventDefault(); e.stopImmediatePropagation(); pick(hi) }
    else if (e.key === 'Escape') { close(); input.blur() }
  }, true)
  drop.addEventListener('mousedown', e => { const b = (e.target as Element).closest('[data-line]') as HTMLElement; if (b) { e.preventDefault(); pick(+b.dataset.line!) } })
  input.addEventListener('blur', () => setTimeout(close, 120))
  // Product switch: back to its Tổng quan in the rail.
  ROOT.addEventListener('click', e => { if ((e.target as Element).closest('#psMenu [data-prod]')) setTimeout(() => { cur = 'v:home'; drawRail() }) })
}
