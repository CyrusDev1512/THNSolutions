// @ts-nocheck
// Tổng quan: the flow map (sources → THN Copilot → results) with an ask box under it. Every box on the map is a question,
// and the answer shows under the ask box. Numbers are the shell's own live ones (ctx), so they agree with the other views.
import { cubeSvg } from './cube'
import css from './home.css?inline'
import { model, sayOf, AZ_CSS } from './answer-ui'
import { liveHome, stats } from './home-live'
import { erpHome } from './home-erp'
import { LIVE } from './source'

const ASK_TODO = 'Cần xử lý', ASK_DONE = 'Tự động hôm nay'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Draws Tổng quan into #homeView: the map of the product on screen (CRM: sources, orders, cost; ERP: home-erp.ts).
 * Returns ask(q) for the shell's say(), refresh() for when the to-do list changes and product() for when the product does. */
export function mountHome(c) {
  const { root, $, icon, fmt, pct, rt, fold, P } = c
  const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
  root.append(Object.assign(document.createElement('style'), { textContent: css + AZ_CSS }))
  const left = () => c.TODO.filter(x => !x.done).length
  const flagged = () => c.PEOPLE.filter(p => !p.name.startsWith('Chưa nhận diện') && (p.stopped || rt(p.cost, p.sales) >= c.limit())).sort((a, b) => rt(b.cost, b.sales) - rt(a.cost, a.sales))
  const reads = () => c.RULES.find(r => /30 phút/.test(r.when))?.n ?? 21
  // [key, label, value shown on the box, the question the box asks]
  // On the Cloudflare demo the map shows the Worker's real figures (home-live.ts); otherwise the invented ones below.
  const live = LIVE ? liveHome({ fmt, tr, pct, rt, flagged, limit: c.limit }) : null
  const CRM_IN = live?.IN ?? [
    ['fb', 'Facebook Ads', () => '42 TK', 'Facebook Ads đang đọc gì?'],
    ['gg', 'Google Ads', () => '6 TK', 'Google Ads đang đọc gì?'],
    ['page', 'Page bán hàng', () => fmt(P.in) + ' đơn', 'Page bán hàng hôm nay?'],
    ['pos', 'POS', () => 'đã nối', 'POS có gì thay đổi?'],
  ]
  const CRM_OUT = live?.OUT ?? [
    ['told', 'Báo đơn', () => fmt(P.told), 'Đơn hôm nay ra sao?'],
    ['cost', 'Đọc chi phí', () => '48 TK', '%CPQC ra sao?'],
    ['warn', 'Cảnh báo', () => String(flagged().length), 'Có cảnh báo nào?'],
  ]
  /** Answers the map knows by heart; anything else goes to the Copilot's own rules (ctx.answer). */
  const CRM_OWN = live?.OWN ?? {
    fb: () => ({ html: `<ul><li><b>42</b> tài khoản Facebook · 30 phút một lần</li><li>Hôm nay đã đọc <b>${reads()} lần</b></li><li>1 token hết hạn sau 3 ngày</li></ul>`, acts: [['Đồng bộ ngay', 'sync'], ['Mở chi phí', 'goto:cost']] }),
    gg: () => ({ html: `<b>6</b> tài khoản Google · 30 phút một lần · đang ổn`, acts: [['Mở chi phí', 'goto:cost']] }),
    page: () => ({ html: `<ul><li><b>${fmt(P.in)} đơn</b> hôm nay · LadiPage, Webcake, POS</li><li><b>${P.rej} đơn</b> tự loại · trùng, số đen</li></ul>`, acts: [['Mở Đơn hàng', 'goto:orders']] }),
    pos: () => ({ html: `POS <b>đã nối</b> · đơn đổi gói hoặc huỷ tự tính lại`, acts: [['Mở Đơn hàng', 'goto:orders']] }),
    told: () => ({ html: `<ul><li><b>${fmt(P.told)} đơn</b> đã báo</li><li><b>${fmt(P.done)} đơn</b> đã giao</li><li><b>${P.rej} đơn</b> tự loại</li></ul>`, acts: [['Mở Đơn hàng', 'goto:orders']] }),
    warn: () => {
      const list = flagged()
      if (!list.length) return { html: 'Không có cảnh báo nào đang mở.' }
      return { html: `<b>${list.length} người</b> cần xem · đã báo Leader`, table: [['Nhân sự', `%CPQC · ngưỡng ${c.limit()}%`]].concat(list.slice(0, 5).map(p => [p.name, p.stopped ? 'Ngừng chạy 2 ngày' : pct(rt(p.cost, p.sales)) + '%'])), acts: [['Vì sao?', `ask:Vì sao CPQC của ${list[0].name} cao?`], ['Mở chi phí', 'goto:cost']] }
    },
    done: () => ({ html: `<b>${fmt(c.done())} lần</b> chạy hôm nay`, table: [['Luật đang bật', 'Lần chạy']].concat(c.RULES.filter(r => r.on && r.p === 'crm').map(r => [`${r.limit ? `%CPQC vượt ${c.limit()}%` : r.when} → ${r.then}`, fmt(r.key ? P[r.key] : r.n)])), acts: [['Mở Tự động', 'goto:auto']] }),
  }

  const ERP = erpHome(c)
  let IN, OUT, BOXES, OWN, CHIPS, out
  const flows = () => c.product() === 'crm' && live ? live.flows : c.flows()
  const el = $('#homeView')
  function draw() {
  const erp = c.product() === 'erp'
  IN = erp ? ERP.IN : CRM_IN; OUT = erp ? ERP.OUT : CRM_OUT; OWN = erp ? ERP.OWN : CRM_OWN; BOXES = [...IN, ...OUT]
  CHIPS = erp ? ERP.chips : ['Tóm tắt hôm nay', ASK_TODO, '%CPQC ra sao?', ASK_DONE]
  const y = i => i * 72, mid = 132
  const path = (x1, y1, x2, y2) => `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`
  const ins = IN.map((_, i) => path(196, y(i) + 24, 314, mid)), outs = [0, 1, 2].map(i => path(446, mid, 564, y(i) + 24))
  const box = ([k, label], i, side) => `<button class="hm-node ${side}" data-hm-k="${k}" data-ask="${BOXES.find(b => b[0] === k)[3]}" style="top:${y(i)}px"><b>${label}</b><small class="num" data-hm-v="${k}"></small></button>`
  el.innerHTML = `<div class="hm-page">
    <div class="hm-stage">
      <svg class="hm-wires" viewBox="0 0 760 264" preserveAspectRatio="none" aria-hidden="true">
        ${ins.map((d, i) => `<path d="${d}" data-hm-k="${IN[i][0]}"/>`).join('')}${outs.map((d, i) => `<path d="${d}" data-hm-k="${i < 3 ? OUT[i][0] : 'todo'}" class="${i === 3 ? 'me' : ''}"/>`).join('')}
      </svg>
      ${IN.map((b, i) => box(b, i, '')).join('')}
      <button class="hm-core" data-hm-k="done" data-ask="${ASK_DONE}" aria-label="Tự động hôm nay">${cubeSvg(82)}</button>
      ${OUT.map((b, i) => box(b, i, 'r')).join('')}
    </div>
    <form class="hm-ask" id="hmAsk" autocomplete="off"><input id="hmQ" aria-label="Hỏi Copilot"><button aria-label="Gửi">${icon('send', 'sm')}</button></form>
    <div class="hm-answer" id="hmAnswer"></div>
  </div>`
  out = $('#hmAnswer')
  }
  draw()

  function refresh() {
    const n = left()
    for (const [k, , value] of BOXES) { const e = el.querySelector(`[data-hm-v="${k}"]`), v = value(); if (e.textContent !== v) e.textContent = v }
    if (live) { const at = stats().at; $('#liveTx').textContent = at ? `Số lúc ${at}` : 'Đang đọc số…' }
  }
  const keyOf = q => {
    const hit = BOXES.find(b => b[3] === q); if (hit) return hit[0]
    const f = fold(q)
    return q === ASK_TODO || /viec (can|cho)|cho toi|can toi/.test(f) ? 'todo' : q === ASK_DONE || /tu lam|tu dong|lam gi/.test(f) ? 'done' : /canh bao/.test(f) ? 'warn' : ''
  }
  let quiet = true; const reveal = () => { if (!quiet) (out.lastElementChild ?? out).scrollIntoView({ behavior: 'smooth', block: 'nearest' }) }; setTimeout(() => { quiet = false }, 800)
  let timer = 0
  /** Shows Copilot's answer to q and lights the box on the map it belongs to. */
  const page = () => el.querySelector('.hm-page')
  function ask(q) {
    const k = keyOf(q)
    el.querySelectorAll('[data-hm-k]').forEach(e => e.classList.toggle(e.tagName === 'path' ? 'hot' : 'on', !!k && e.dataset.hmK === k))
    clearTimeout(timer)
    if (k === 'todo') {
      page().classList.remove('open'); clear()
      out.innerHTML = `<div class="hm-ans"><h3 class="hm-q"><span>${esc(q)}</span></h3><div class="hm-body"><ul class="todo" id="todo"></ul></div></div>`
      timer = setTimeout(() => c.renderTodo(), 0); return
    }
    const box = BOXES.find(b => b[0] === k), src = IN.some(b => b[0] === k) ? [k] : IN.slice(0, 3).map(b => b[0])
    const show = a => { clear(); const m = model(a, { q, src: src.map(k => BOXES.find(b => b[0] === k)?.[1] ?? k), label: box?.[1] })
      onMap(m, src)
      out.innerHTML = `<div class="az">${sayOf(m)}<div class="az-l">${m.acts.map(([l, act]) => `<button type="button" data-act="${act}">${l}</button>`).join('')}<button type="button" data-hm-x>Đóng</button></div></div>`
      page().classList.add('open'); reveal() }
    if (OWN[k]) show(OWN[k]()); else Promise.resolve(c.smart ? c.smart(q) : c.answer(q)).then(show)
  }
  const clear = () => { el.querySelectorAll('.ax-n,.ax-w').forEach(e => e.remove()); el.querySelectorAll('.src,.dim').forEach(e => e.classList.remove('src', 'dim')) }
  /** The answer is drawn on the map: the right-hand branches become the results, the sources it read stay lit. */
  function onMap(m, src) {
    const items = (m.bars ? m.bars.list.map(x => ({ name: x.name, txt: x.txt, bad: x.over, w: x.val / m.bars.top }))
      : m.rows ? m.rows.map(x => ({ name: x.name, txt: x.tag, bad: x.bad, w: .5 }))
      : m.stats.map(x => ({ name: x.l, txt: x.v, w: .5 })).concat(m.texts.map(t => ({ name: t, txt: '', w: .3 })))).slice(0, 4)
    const stage = el.querySelector('.hm-stage'), svg = el.querySelector('.hm-wires'), y0 = (264 - (items.length * 48 + (items.length - 1) * 24)) / 2
    el.querySelectorAll('.hm-node:not(.r)').forEach(n => n.classList.add(src.includes(n.dataset.hmK) ? 'src' : 'dim'))
    svg.querySelectorAll('path').forEach(p => p.classList.add(src.includes(p.dataset.hmK) ? 'src' : 'dim'))
    items.forEach((x, i) => {
      const y = y0 + i * 72
      svg.insertAdjacentHTML('beforeend', `<path class="ax-w ${x.bad ? 'bad' : ''}" pathLength="1" style="stroke-width:${(1.5 + x.w * 5).toFixed(1)}px;--k:${i}" d="M446,132 C505,132 505,${y + 24} 564,${y + 24}"/>`)
      stage.insertAdjacentHTML('beforeend', `<div class="hm-node r ax-n ${x.bad ? 'bad' : ''}" style="top:${y}px;--k:${i}"><span>${x.name}</span><b class="num">${x.txt}</b></div>`)
    })
  }
  const shut = () => { if (page().classList.contains('open')) { clear(); first() } }
  el.addEventListener('click', e => { if (e.target.closest('[data-hm-x]')) shut() })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') shut() })
  el.addEventListener('submit', e => { e.preventDefault(); const v = $('#hmQ').value.trim(); if (v) { $('#hmQ').value = ''; ask(v) } })
  const first = () => { ask(ASK_TODO); el.querySelectorAll('.on,.hot').forEach(e => e.classList.remove('on', 'hot')) }
  refresh(); setInterval(refresh, 1500); first()
  return { ask, refresh, product() { clearTimeout(timer); draw(); refresh(); first() } }
}
