// @ts-nocheck
// Tổng quan: the flow map (sources → THN Copilot → results) with an ask box under it. Every box on the map is a question,
// and the answer shows under the ask box. Numbers are the shell's own live ones (ctx), so they agree with the other views.
import { cubeSvg } from './cube'
import css from './home.css?inline'
import { liveHome, stats } from './home-live'
import { erpHome } from './home-erp'
import { LIVE } from './source'

const ASK_TODO = 'Việc cần tôi', ASK_DONE = 'Đã tự làm gì?'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** Draws Tổng quan into #homeView: the map of the product on screen (CRM: sources, orders, cost; ERP: home-erp.ts).
 * Returns ask(q) for the shell's say(), refresh() for when the to-do list changes and product() for when the product does. */
export function mountHome(c) {
  const { root, $, icon, fmt, pct, rt, fold, P } = c
  const tr = n => (n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + ' tr'
  root.append(Object.assign(document.createElement('style'), { textContent: css }))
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
    done: () => ({ html: `<b>${fmt(c.done())} việc</b> tự làm hôm nay`, table: [['Luồng đang bật', 'Lần chạy']].concat(c.RULES.filter(r => r.on && r.p === 'crm').map(r => [`${r.limit ? `%CPQC vượt ${c.limit()}%` : r.when} → ${r.then}`, fmt(r.key ? P[r.key] : r.n)])), acts: [['Mở Tự động', 'goto:auto']] }),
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
  const ins = IN.map((_, i) => path(196, y(i) + 24, 314, mid)), outs = [0, 1, 2, 3].map(i => path(446, mid, 564, y(i) + 24))
  const box = ([k, label], i, side) => `<button class="hm-node ${side}" data-hm-k="${k}" data-ask="${BOXES.find(b => b[0] === k)[3]}" style="top:${y(i)}px"><b>${label}</b><small class="num" data-hm-v="${k}"></small></button>`
  el.innerHTML = `<div class="hm-page">
    <p class="hm-say" id="hmHead"></p>
    <div class="hm-stage">
      <svg class="hm-wires" viewBox="0 0 760 264" preserveAspectRatio="none" aria-hidden="true">
        ${ins.map((d, i) => `<path d="${d}" data-hm-k="${IN[i][0]}"/>`).join('')}${outs.map((d, i) => `<path d="${d}" data-hm-k="${i < 3 ? OUT[i][0] : 'todo'}" class="${i === 3 ? 'me' : ''}"/>`).join('')}
        ${ins.map((d, i) => `<circle r="3.5"><animateMotion dur="${3 + i * .4}s" begin="-${(i * .9).toFixed(1)}s" repeatCount="indefinite" path="${d}"/></circle>`).join('')}
        ${outs.map((d, i) => `<circle r="3.5" class="${i < 3 ? 'g' : ''}"><animateMotion dur="${3.2 + i * .3}s" begin="-${(.5 + i * .8).toFixed(1)}s" repeatCount="indefinite" path="${d}"/></circle>`).join('')}
      </svg>
      ${IN.map((b, i) => box(b, i, '')).join('')}
      <button class="hm-core" data-hm-k="done" data-ask="${ASK_DONE}" aria-label="THN Copilot đã tự làm gì">${cubeSvg(82)}<span class="hm-lbl">THN Copilot <span>· <span id="liveN">${flows()}</span> luồng đang chạy</span></span></button>
      ${OUT.map((b, i) => box(b, i, 'r')).join('')}
      <button class="hm-node r me" data-hm-k="todo" data-ask="${ASK_TODO}" style="top:${y(3)}px"><b>Cần anh</b><small class="num" id="hmLeft"></small></button>
    </div>
    <form class="hm-ask" id="hmAsk" autocomplete="off"><input id="hmQ" aria-label="Hỏi Copilot" placeholder="Hỏi Copilot, hoặc bấm một ô trên sơ đồ…"><button aria-label="Gửi">${icon('send', 'sm')}</button></form>
    <div class="hm-chips">${CHIPS.map(q => `<button type="button" data-ask="${q}">${q}</button>`).join('')}</div>
    <div class="hm-answer" id="hmAnswer"></div>
  </div>`
  out = $('#hmAnswer')
  }
  draw()

  function refresh() {
    const n = left()
    $('#hmHead').innerHTML = n ? `<b>${n} việc</b> cần anh` : '<b>Không còn việc nào</b>'
    for (const [k, , value] of BOXES) { const e = el.querySelector(`[data-hm-v="${k}"]`), v = value(); if (e.textContent !== v) e.textContent = v }
    $('#hmLeft').textContent = n ? `${n} việc →` : 'Xong hết'
    $('#liveN').textContent = flows()
    if (live) { const at = stats().at; $('#liveTx').textContent = at ? `Số lúc ${at}` : 'Đang đọc số…' }
    el.querySelector('.hm-node.me').classList.toggle('zero', !n)
    const p = out.querySelector('[data-hm-left]')
    if (p) p.innerHTML = n ? `<b>${n} việc</b> cần anh` : 'Không còn việc nào'
  }
  const render = a => `<div class="hm-text">${a.html}</div>`
    + (a.table ? `<table class="hm-t"><thead><tr>${a.table[0].map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${a.table.slice(1).map(r => `<tr>${r.map((x, i) => `<td class="${i ? 'r num' : ''}">${x}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '')
    + (a.after ? `<div class="hm-text after">${a.after}</div>` : '')
    + (a.acts?.length ? `<div class="hm-acts">${a.acts.map(([l, act], i) => `<button class="btn sm ${i ? '' : 'primary'}" data-act="${act}">${l}</button>`).join('')}</div>` : '')
  const keyOf = q => {
    const hit = BOXES.find(b => b[3] === q); if (hit) return hit[0]
    const f = fold(q)
    return q === ASK_TODO || /viec (can|cho)|cho toi|can toi/.test(f) ? 'todo' : q === ASK_DONE || /tu lam|tu dong|lam gi/.test(f) ? 'done' : /canh bao/.test(f) ? 'warn' : ''
  }
  const reveal = () => out.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  let timer = 0
  /** Shows Copilot's answer to q under the ask box and lights the box on the map it belongs to. */
  function ask(q) {
    const k = keyOf(q)
    el.querySelectorAll('[data-hm-k]').forEach(e => e.classList.toggle(e.tagName === 'path' ? 'hot' : 'on', !!k && e.dataset.hmK === k))
    out.innerHTML = `<div class="hm-ans"><div class="hm-q"><span class="hm-ai">Copilot</span>${esc(q)}</div><div class="hm-body"><span class="typing"><i></i><i></i><i></i></span></div></div>`
    reveal(); clearTimeout(timer)
    timer = setTimeout(() => {
      const body = out.querySelector('.hm-body')
      if (k === 'todo') { body.innerHTML = '<div class="hm-text" data-hm-left></div><ul class="todo" id="todo"></ul>'; c.renderTodo() }
      else if (OWN[k]) body.innerHTML = render(OWN[k]())
      else return Promise.resolve(c.smart ? c.smart(q) : c.answer(q)).then(a => { if (out.querySelector('.hm-body') === body) { body.innerHTML = render(a); reveal() } })
      reveal()
    }, 550)
  }
  el.addEventListener('submit', e => { e.preventDefault(); const v = $('#hmQ').value.trim(); if (v) { $('#hmQ').value = ''; ask(v) } })
  refresh(); setInterval(refresh, 1500)
  return { ask, refresh, product() { clearTimeout(timer); draw(); refresh() } }
}
