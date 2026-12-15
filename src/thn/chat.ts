// @ts-nocheck
// Tổng quan as a chat: an empty page with one ask box; each question becomes a turn. A turn shows the sources
// as Copilot reads them, a short answer whose figures are links, then the figures, chart, reasons and next steps behind it.
// A linked figure opens the records it was counted from in a side panel, and from there the full screen. Which screen,
// which columns and which filter words belong to a source is known only to sources.ts.
import css from './chat.css?inline'
import { answerOf, pulse, suggest } from './chat-live'
import { aiHtml } from './ai'
import { SOURCES, filterText, openSource } from './sources'

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const wait = ms => new Promise(r => setTimeout(r, still ? 0 : ms))
const num = (v, d = 0, u = '') => v.toLocaleString('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d }) + u

// Icons: the shell's own grid and stroke (24, 1.75, round), so the page keeps one icon family.
const sv = (d, w = 18) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
const I = {
  send: sv('<path d="M12 19V5M6 11l6-6 6 6"/>'), stop: sv('<rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" stroke="none"/>'),
  copy: sv('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>', 16),
  up: sv('<path d="M7 11v9H4v-9zM7 11l4-7a2 2 0 0 1 3 2l-1 4h5a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/>', 16),
  down: sv('<path d="M17 13V4h3v9zM17 13l-4 7a2 2 0 0 1-3-2l1-4H6a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 7.2 4H17"/>', 16),
  again: sv('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6"/>', 16), arrow: sv('<path d="M5 12h14M13 6l6 6-6 6"/>', 16),
  check: sv('<path d="M20 6 9 17l-5-5"/>', 14), pen: sv('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>', 16),
  rise: sv('<path d="M7 17 17 7M9 7h8v8"/>', 13), fall: sv('<path d="M7 7l10 10M17 9v8H9"/>', 13),
  spark: sv('<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'),
  alert: sv('<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>'),
  chart: sv('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), link: sv('<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>'),
  doc: sv('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>'),
  user: sv('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  x: sv('<path d="M6 6l12 12M18 6 6 18"/>', 16),
}
/** The short answer as HTML: **figure** is bold, [text](id) links text to citation id of the answer. */
const md = s => esc(s).replace(/\[(.+?)\]\((\w+)\)/g, '<button type="button" class="lk" data-cite="$2" aria-haspopup="dialog" aria-expanded="false">$1</button>').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
const srcName = k => SOURCES[k]?.name ?? k

/* ── Blocks ───────────────────────────────────────────── */
const head = b => b.title ? `<h3>${esc(b.title)}</h3>` : ''
const cell = c => Array.isArray(c) ? `<span class="st ${c[1]}">${esc(c[0])}</span>` : esc(c)
const isNum = c => /tiền|sách|Chi|Đơn|Lần/.test(c)
const delta = (d, t) => { const m = /^([▲▼])\s*(.*)$/.exec(d); return `<em class="${t}">${m ? (m[1] === '▲' ? I.rise : I.fall) + esc(m[2]) : esc(d)}</em>` }
const B = {
  kpi: b => `<dl class="b-kpi" style="--n:${b.items.length}">${b.items.map(([l, v, d, t]) => `<div><dt>${esc(l)}</dt><dd><b>${esc(v)}</b>${d ? delta(d, t) : ''}</dd></div>`).join('')}</dl>`,
  why: b => `${head(b)}<ol class="b-why">${b.items.map(([h, t]) => `<li><b>${esc(h)}</b> ${esc(t)}</li>`).join('')}</ol>`,
  alerts: b => `${head(b)}<ul class="b-al">${b.items.map(a => { const inner = `<i></i><span class="x"><b>${esc(a.h)}</b><span>${esc(a.d)}</span></span><span class="y"><b>${esc(a.v)}</b><time>${a.at}</time></span>`
    return `<li class="${a.t}">${a.ask ? `<button type="button" class="al" data-ask="${esc(a.ask)}">${inner}</button>` : `<div class="al">${inner}</div>`}</li>` }).join('')}</ul>`,
  table: b => `${head(b)}<div class="b-tb"><table><thead><tr>${b.cols.map((c, i) => `<th scope="col" class="${i && i < b.cols.length - 1 && isNum(c) ? 'r' : ''}">${esc(c)}</th>`).join('')}</tr></thead><tbody>${b.rows.map(r => `<tr>${r.map((c, i) => `<td class="${i && i < r.length - 1 && isNum(b.cols[i]) ? 'r' : ''}">${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
  time: b => `${head(b)}<ol class="b-time">${b.items.map(e => `<li class="${e.st ?? ''}"><time>${e.at}</time><i></i><div><b>${esc(e.h)}</b><span>${esc(e.s)}</span></div>${e.st === 'now' ? '<em>Đang diễn ra</em>' : ''}</li>`).join('')}</ol>`,
  flow: b => `${head(b)}<ol class="b-flow">${b.steps.map((s, i) => `<li class="${i < b.cur ? 'done' : i === b.cur ? 'cur' : ''}"${i === b.cur ? ' aria-current="step"' : ''}><i>${i < b.cur ? I.check : ''}</i><span>${esc(s)}</span></li>`).join('')}</ol>`,
  plan: b => `${head(b)}<ol class="b-plan">${b.items.map(t => `<li><span class="n">${I.check}</span><span class="t">${esc(t)}</span><span class="k"><button type="button" data-pl="do">Làm</button><button type="button" data-pl="skip">Bỏ qua</button></span></li>`).join('')}</ol>`,
  bars(b) {
    const max = b.max ?? Math.max(...b.rows.map(r => r.v)) * 1.08, lim = b.lim ? (b.lim / max * 100).toFixed(1) : ''
    return `${head(b)}<ol class="b-bars${b.rank ? ' rank' : ''}${b.lim ? ' lim' : ''}">${b.rows.map((r, i) => `<li class="${r.t ?? ''}"><span class="nm">${b.rank ? `<i>${i + 1}</i>` : ''}<span>${esc(r.n)}${r.s ? `<small>${esc(r.s)}</small>` : ''}</span></span><span class="tr"><span class="fill" style="--w:${(r.v / max * 100).toFixed(1)}%;--k:${i}"></span>${b.lim ? `<span class="mk" style="left:${lim}%">${i ? '' : `<em>Ngưỡng ${num(b.lim, 0, b.u)}</em>`}</span>` : ''}</span><b>${num(r.v, b.d, b.u)}</b></li>`).join('')}</ol>`
  },
  cols(b) {
    const max = Math.max(...b.v) || 1
    return `${head(b)}<div class="b-cols">${b.v.map((v, i) => `<div class="${v === max ? 'hi' : ''}"><b>${v}</b><span style="--h:${(v / max * 100).toFixed(0)}%;--k:${i}"></span><small>${b.x[i]}</small></div>`).join('')}</div>`
  },
  /** Lines with their names at the line ends; one line is the subject (hi), the rest are context. A series with proj
   * continues as a dashed forecast over the days in xp. */
  line(b) {
    const W = 700, H = 240, L = 44, R = 150, T = 20, Bm = 30
    const xs = b.x.concat(b.xp ?? []), n0 = b.x.length, n = xs.length
    const all = b.series.flatMap(s => s.data.concat(s.proj ?? [])).concat(b.lim ? [b.lim] : [])
    let lo = Math.min(...all), hi = Math.max(...all)
    const span = hi - lo || 1, raw = span / 4, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw)
    lo = Math.floor((lo - span * .08) / step) * step; hi = Math.ceil((hi + span * .08) / step) * step
    if (Math.min(...all) >= 0) lo = Math.max(0, lo)
    const X = i => L + (W - L - R) * i / (n - 1), Y = v => T + (H - T - Bm) * (1 - (v - lo) / (hi - lo))
    const ticks = []; for (let v = lo; v <= hi + 1e-9; v += step) ticks.push(v)
    const dd = step < 1 ? 1 : 0, every = n > 9 ? 2 : 1
    const path = (vals, from = 0) => vals.map((v, i) => `${i ? 'L' : 'M'}${X(from + i).toFixed(1)},${Y(v).toFixed(1)}`).join('')
    const ends = b.series.map((s, j) => ({ j, y: Y(s.data.at(-1)) })).sort((a, c) => a.y - c.y)
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 17) ends[k].y = ends[k - 1].y + 17
    const ey = Object.fromEntries(ends.map(e => [e.j, e.y]))
    const cls = s => `${s.hi ? 'hi' : 'lo'} ${s.t ?? ''}`
    const tip = { x: xs, n0, s: b.series.map(s => [s.n, s.data.concat(s.proj ?? Array(n - n0).fill(null))]), d: b.d, u: b.u, L, R, W, n }
    return `${head(b)}<figure class="b-line" data-line='${esc(JSON.stringify(tip))}'>
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(b.title ?? '')}">
        ${b.xp ? `<rect class="fc" x="${X(n0 - 1)}" y="${T}" width="${X(n - 1) - X(n0 - 1) + 10}" height="${H - T - Bm}"/><text class="ax" x="${X(n0 - 1) + 10}" y="${H - Bm - 10}">Dự báo</text>` : ''}
        ${ticks.map(v => `<line class="gr" x1="${L}" x2="${W - R + 10}" y1="${Y(v)}" y2="${Y(v)}"/><text class="ax" x="${L - 10}" y="${Y(v) + 4}" text-anchor="end">${num(v, dd)}</text>`).join('')}
        ${xs.map((x, i) => i % every ? '' : `<text class="ax" x="${X(i)}" y="${H - 8}" text-anchor="middle">${x}</text>`).join('')}
        ${b.lim ? `<line class="lim" x1="${L}" x2="${W - R + 10}" y1="${Y(b.lim)}" y2="${Y(b.lim)}"/><text class="lim-t" x="${L + 6}" y="${Y(b.lim) - 7}">Ngưỡng ${num(b.lim, 0, b.u)}</text>` : ''}
        ${b.series.map(s => `<path class="ln ${cls(s)}" d="${path(s.data)}" pathLength="1"/>${s.proj ? `<path class="pj ${s.t ?? ''}" d="${path([s.data.at(-1), ...s.proj], n0 - 1)}"/><circle class="ring ${s.t ?? ''}" cx="${X(n - 1)}" cy="${Y(s.proj.at(-1))}" r="4.5"/>` : ''}`).join('')}
        ${b.series.filter(s => s.hi).map(s => `<circle class="dot ${s.t ?? ''}" cx="${X(n0 - 1)}" cy="${Y(s.data.at(-1))}" r="4.5"/>`).join('')}
        ${b.series.map((s, j) => `<text class="end ${cls(s)}" x="${W - R + 22}" y="${ey[j] + 4}"><tspan class="v">${num(s.data.at(-1), b.d, b.u)}</tspan><tspan class="k" dx="7">${esc(s.n)}</tspan></text>`).join('')}
        <line class="guide" x1="0" x2="0" y1="${T}" y2="${H - Bm}" style="opacity:0"/>
        <rect class="hit" x="${L}" y="0" width="${W - L - R + 10}" height="${H}" fill="transparent"/>
      </svg><div class="tip" hidden></div></figure>`
  },
}

export function mountChat(c) {
  const { root, $, fold } = c
  root.append(Object.assign(document.createElement('style'), { textContent: css }))
  const el = $('#homeView')
  let busy = 0, live = false
  const greet = () => { const h = new Date().getHours(); return h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối' }
  /** The send button sends while there is text and stops the answer while one is being written. */
  const sync = () => { const ta = $('#hmQ'), send = el.querySelector('.ch-send'); if (!ta) return
    ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 180) + 'px'
    send.disabled = !ta.value.trim() && !live; send.setAttribute('aria-label', live && !ta.value.trim() ? 'Dừng' : 'Gửi'); el.querySelector('.ch').classList.toggle('busy', live) }
  function draw() {
    const p = c.product()
    live = false
    el.innerHTML = `<div class="ch empty">
      <button type="button" class="ch-new" data-ch-new>${I.pen}<span>Chat mới</span></button>
      <div class="ch-log" id="chLog" aria-live="polite"></div>
      <div class="ch-hero"><h1>${greet()}</h1>
        <p class="ch-pulse">${pulse(p, fold, c.limit).map(([a, v, z, q]) => `<button type="button" data-ask="${esc(q)}">${esc(a)}<b>${v}</b>${esc(z)}</button>`).join('')}</p></div>
      <div class="ch-dock"><form class="ch-box" id="hmAsk" autocomplete="off">
        <textarea id="hmQ" rows="1" aria-label="Hỏi Copilot" placeholder="Anh muốn xem gì?"></textarea>
        <div class="ch-bar"><button class="ch-send" aria-label="Gửi" disabled>${I.send}${I.stop}</button></div>
      </form></div>
      <div class="ch-sugg">${suggest(p, fold, c.limit).map(([ic, q]) => `<button type="button" data-ask="${esc(q)}">${I[ic]}<span>${esc(q)}</span></button>`).join('')}</div>
    </div>
    <aside class="ch-side" id="chSide" role="dialog" aria-labelledby="sdT" hidden></aside>`
    const ta = $('#hmQ')
    ta.addEventListener('input', sync)
    ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#hmAsk').requestSubmit() } })
  }
  draw()

  /** Stops the answer being written and says so on its turn. */
  function halt() {
    if (!live) return
    busy++; live = false
    const t = [...el.querySelectorAll('.m-ai')].at(-1), st = t?.querySelector('.m-st')
    if (st && !st.classList.contains('done')) { st.className = 'm-st halt'; st.textContent = 'Đã dừng' } else t?.insertAdjacentHTML('beforeend', '<p class="m-st halt">Đã dừng</p>')
    sync()
  }

  async function ask(q) {
    halt()
    const me = ++busy, log = $('#chLog'), p = c.product()
    let a = answerOf(p, q, fold, c.limit)
    const n = a.src.length, think = a.miss && c.ai
    shut()
    live = true; sync()
    el.querySelector('.ch').classList.remove('empty')
    log.querySelectorAll('.m-next').forEach(x => x.remove())
    log.insertAdjacentHTML('beforeend', `<div class="m-me"><p>${esc(q)}</p></div>`)
    const turn = document.createElement('article'); turn.className = 'm-ai'; turn.setAttribute('aria-busy', 'true'); turn.answer = a
    turn.innerHTML = `${n || think ? `<div class="m-src"><p class="m-st" role="status"><span class="m-tt"></span></p>${n ? '<ol class="m-chips" aria-label="Nguồn đã đọc"></ol>' : ''}</div>` : ''}<div class="m-body"></div>`
    log.append(turn)
    turn.previousElementSibling.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' })
    $('#hmQ').focus({ preventScroll: true })
    // The sources arrive one by one: this is the loading state, and what is left after it is the list the answer cites.
    const st = turn.querySelector('.m-st'), chips = turn.querySelector('.m-chips')
    for (let i = 0; i < n; i++) {
      st.firstElementChild.textContent = 'Đang đọc ' + srcName(a.src[i][0])
      await wait(i ? 340 : 420); if (me !== busy) return
      chips.insertAdjacentHTML('beforeend', `<li><button type="button" data-src="${a.src[i][0]}" title="${esc(a.src[i][1])}">${esc(srcName(a.src[i][0]))}</button></li>`)
    }
    // A question no figure answers goes to the model; its words come back as the answer, with the questions to try.
    let said = ''
    if (think) {
      st.firstElementChild.textContent = 'Đang trả lời'
      const text = await c.ai(q).catch(() => null); if (me !== busy) return
      if (text) { said = aiHtml(text); a = turn.answer = { ...a, lead: '' } }
    }
    // Once read, the reading line goes: the sources stay, without a word about them.
    if (st) { await wait(n ? 260 : 0); if (me !== busy) return; (chips ? st : st.parentElement).remove() }
    else { await wait(250); if (me !== busy) return }
    const body = turn.querySelector('.m-body')
    const lead = document.createElement(said ? 'div' : 'p'); lead.className = 'm-lead'; body.append(lead)
    const parts = said ? [said] : md(a.lead).split(/(<button.*?<\/button>|<b>.*?<\/b>|\s+)/).filter(Boolean)
    if (still || said) lead.innerHTML = parts.join('')
    else for (let i = 0; i < parts.length; i++) { lead.insertAdjacentHTML('beforeend', parts[i]); if (i % 3 === 2) { await wait(24); if (me !== busy) return } }
    for (const b of a.blocks) {
      await wait(120); if (me !== busy) return
      const s = document.createElement('section'); s.className = 'blk k-' + b.kind; s.innerHTML = B[b.kind](b); body.append(s)
    }
    await wait(140); if (me !== busy) return
    body.insertAdjacentHTML('beforeend', `<div class="m-foot">${a.acts.map(k => `<button type="button" class="m-act" data-go="${k}">Mở ${esc(srcName(k))}${I.arrow}</button>`).join('')}
        <span class="m-tools"><button type="button" data-tool="copy" aria-label="Chép câu trả lời">${I.copy}</button><button type="button" data-tool="up" aria-label="Hữu ích" aria-pressed="false">${I.up}</button><button type="button" data-tool="down" aria-label="Chưa đúng" aria-pressed="false">${I.down}</button><button type="button" data-tool="again" data-q="${esc(q)}" aria-label="Trả lời lại">${I.again}</button></span></div>
      ${a.next.length ? `<nav class="m-next" aria-label="Hỏi tiếp">${a.next.filter(x => x !== q).slice(0, 3).map(x => `<button type="button" data-ask="${esc(x)}">${I.arrow}<span>${esc(x)}</span></button>`).join('')}</nav>` : ''}`)
    turn.removeAttribute('aria-busy'); live = false; sync()
  }

  el.addEventListener('submit', e => { e.preventDefault(); const ta = $('#hmQ'), v = ta.value.trim(); if (!v) return halt(); ta.value = ''; ask(v) })
  el.addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return
    if (t.matches('[data-ch-new]')) { busy++; draw(); $('#hmQ').focus(); return }
    if (t.dataset.cite) return t.classList.contains('on') ? shut() : show(t.closest('.m-ai').answer.cites[t.dataset.cite], t)
    if (t.dataset.src) { const a = t.closest('.m-ai').answer, k = Object.keys(a.cites).find(k => a.cites[k].src === t.dataset.src)
      const lk = k && t.closest('.m-ai').querySelector(`.lk[data-cite="${k}"]`)
      return k ? show(a.cites[k], lk ?? t) : openSource({ src: t.dataset.src, rows: [] }) }
    if (t.dataset.go) return openSource({ src: t.dataset.go, rows: [] })
    if (t.matches('[data-sd-x]')) return shut(true)
    if (t.matches('[data-sd-open]')) return openSource(cur)
    if (t.dataset.tool === 'again') { ask(t.dataset.q); return }
    if (t.dataset.tool === 'copy') {
      navigator.clipboard?.writeText(t.closest('.m-ai').querySelector('.m-lead').textContent).catch(() => {})
      const was = t.innerHTML; t.innerHTML = I.check; t.classList.add('on'); setTimeout(() => { t.innerHTML = was; t.classList.remove('on') }, 1200); return
    }
    if (t.dataset.tool) { const on = t.getAttribute('aria-pressed') !== 'true'; t.parentElement.querySelectorAll('[aria-pressed]').forEach(x => x.setAttribute('aria-pressed', String(x === t && on))); return }
    if (t.dataset.pl) {
      const li = t.closest('li'), k = li.querySelector('.k')
      if (t.dataset.pl === 'undo') { li.className = ''; k.innerHTML = '<button type="button" data-pl="do">Làm</button><button type="button" data-pl="skip">Bỏ qua</button>'; k.firstElementChild.focus(); return }
      li.className = t.dataset.pl === 'do' ? 'done' : 'skip'
      k.innerHTML = `<span>${t.dataset.pl === 'do' ? 'Đã làm' : 'Đã bỏ qua'}</span><button type="button" data-pl="undo">Hoàn tác</button>`; k.lastElementChild.focus()
    }
  })
  // The side panel: the records a linked figure was counted from, what was counted, and the way to the full screen.
  let cur = null, from = null
  function show(ct, btn) {
    const s = SOURCES[ct.src], side = $('#chSide'), cols = ct.cols ?? s.cols, total = ct.total ?? ct.rows.length, more = total - ct.rows.length
    el.querySelectorAll('.lk.on,.m-chips .on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-expanded', 'false') })
    if (btn.matches('.lk')) { btn.classList.add('on'); btn.setAttribute('aria-expanded', 'true') }
    btn.closest('.m-ai').querySelector(`.m-chips [data-src="${ct.src}"]`)?.classList.add('on')
    cur = ct; from = btn
    // Each record is two lines, whatever the number of columns: its key and last value, then the columns between.
    const val = (v, k) => k === 'st' && Array.isArray(v) ? (v[0] ? `<span class="st ${v[1]}">${esc(v[0])}</span>` : '') : esc(Array.isArray(v) ? v[0] : v)
    const rec = r => { const last = cols.length - 1, mid = r.slice(1, last).map(v => Array.isArray(v) ? v[0] : v).filter(Boolean)
      return `<li><span class="k">${esc(r[0])}</span><span class="v">${val(r[last], cols[last][1])}</span>${mid.length ? `<span class="d">${esc(mid.join(', '))}</span>` : ''}</li>` }
    side.setAttribute('aria-description', [s.name, filterText(ct)].filter(Boolean).join(', '))
    side.innerHTML = `<header class="sd-h"><h2 id="sdT">${esc(ct.title)}</h2><button type="button" class="sd-x" data-sd-x aria-label="Đóng">${I.x}</button></header>
      <ul class="sd-list" aria-label="${esc(cols.map(c => c[0]).join(', '))}">${ct.rows.map(rec).join('')}</ul>
      <button type="button" class="m-act sd-open" data-sd-open>${more > 0 ? `Xem đủ ${num(total)} ${esc(ct.unit ?? s.unit)}` : `Mở ${esc(s.name)}`}${I.arrow}</button>`
    const was = side.hidden; side.hidden = false; el.classList.add('sided')
    if (was) side.querySelector('.sd-x').focus({ preventScroll: true })
  }
  function shut(back) {
    const side = $('#chSide'); if (!side || side.hidden) return
    side.hidden = true; el.classList.remove('sided')
    el.querySelectorAll('.lk.on,.m-chips .on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-expanded', 'false') })
    if (back) from?.focus({ preventScroll: true }); cur = from = null
  }
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#chSide').hidden) { e.preventDefault(); shut(true) } })
  // A linked figure lights the source it was read from.
  const cite = (e, on) => { const lk = e.target.closest?.('.lk'); if (!lk || lk.classList.contains('on')) return
    const ct = lk.closest('.m-ai').answer.cites[lk.dataset.cite]; lk.closest('.m-ai').querySelector(`.m-chips [data-src="${ct?.src}"]`)?.parentElement.classList.toggle('lit', on) }
  el.addEventListener('pointerover', e => cite(e, true)); el.addEventListener('pointerout', e => cite(e, false))
  el.addEventListener('focusin', e => cite(e, true)); el.addEventListener('focusout', e => cite(e, false))
  // Hover on a line chart: a guide line and the values of that day.
  const hush = f => { f.querySelector('.tip').hidden = true; f.querySelector('.guide').style.opacity = 0 }
  el.addEventListener('pointermove', e => {
    const f = e.target.closest?.('.b-line')
    el.querySelectorAll('.b-line').forEach(x => { if (x !== f) hush(x) })
    if (!f) return
    if (!e.target.matches('.hit')) return hush(f)
    const d = JSON.parse(f.dataset.line), svg = f.querySelector('svg'), r = svg.getBoundingClientRect(), k = r.width / d.W
    const i = Math.max(0, Math.min(d.n - 1, Math.round(((e.clientX - r.left) / k - d.L) / ((d.W - d.L - d.R) / (d.n - 1)))))
    const x = d.L + (d.W - d.L - d.R) * i / (d.n - 1), g = f.querySelector('.guide'), tip = f.querySelector('.tip')
    g.setAttribute('x1', x); g.setAttribute('x2', x); g.style.opacity = 1
    tip.innerHTML = `<b>${d.x[i]}${i >= d.n0 ? ', dự báo' : ''}</b>${d.s.filter(([, v]) => v[i] != null).map(([nm, v]) => `<span><em>${esc(nm)}</em>${num(v[i], d.d, d.u)}</span>`).join('')}`
    tip.hidden = false; tip.style.left = Math.min(x * k + 14, r.width - tip.offsetWidth - 4) + 'px'
  })
  el.addEventListener('pointerleave', () => el.querySelectorAll('.b-line').forEach(hush))

  return { ask, refresh() {}, product() { busy++; draw() }, /** The figure the user left the chat from, to land back on. */ get from() { return from } }
}
