/* Nova — THN Copilot as a chibi astronaut. Floats (spring + bob + tilt from speed), looks at the pointer, blinks,
   waves, puffs jet gas when moving fast. Drag to move (keeps momentum, then settles where dropped); click to chat.
   say() shows a speech bubble and can fly to the element it is about. Answers come from page rules, no LLM. */
const Mascot = (() => {
  const W = 112, H = 132
  let o, el, bub, chat, msgs, shadow, x, y, vx = 0, vy = 0, home, target, drag = null, mx = innerWidth / 2, my = innerHeight / 2
  let visitUntil = 0, open = false, bubT = 0, unread = 0, lastPuff = 0, customHome = false, pupils = []
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
  const SVG = `<svg viewBox="0 0 120 140" aria-hidden="true">
  <defs>
    <radialGradient id="mxSuit" cx=".35" cy=".28" r=".95"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".62" stop-color="#ECE9F2"/><stop offset="1" stop-color="#BDB8CC"/></radialGradient>
    <linearGradient id="mxVisor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#34468F"/><stop offset=".55" stop-color="#18204A"/><stop offset="1" stop-color="#0A0F26"/></linearGradient>
    <radialGradient id="mxGlow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="var(--mx-accent)" stop-opacity=".55"/><stop offset="1" stop-color="var(--mx-accent)" stop-opacity="0"/></radialGradient>
  </defs>
  <circle cx="60" cy="4" r="11" fill="url(#mxGlow)" class="mx-ant"/>
  <rect x="31" y="76" width="58" height="42" rx="14" fill="#AFAAC2"/>
  <rect x="35" y="80" width="10" height="26" rx="5" fill="#9893AE"/>
  <g><rect x="44" y="110" width="13" height="18" rx="6" fill="url(#mxSuit)"/><rect x="63" y="110" width="13" height="18" rx="6" fill="url(#mxSuit)"/>
    <rect x="41.5" y="122" width="18" height="11" rx="5.5" fill="var(--mx-accent)"/><rect x="60.5" y="122" width="18" height="11" rx="5.5" fill="var(--mx-accent)"/></g>
  <g class="mx-armL"><rect x="24" y="84" width="14" height="27" rx="7" fill="url(#mxSuit)" transform="rotate(22 31 86)"/><circle cx="23.5" cy="108" r="6.5" fill="var(--mx-accent)"/></g>
  <rect x="35" y="78" width="50" height="42" rx="19" fill="url(#mxSuit)"/>
  <rect x="49" y="92" width="22" height="13" rx="4.5" fill="#262D5C"/>
  <circle cx="55" cy="98.5" r="2.3" fill="var(--mx-accent)" class="mx-led"/><circle cx="62" cy="98.5" r="2.3" fill="#69E2A6"/><rect x="66" y="96.5" width="2.5" height="4" rx="1" fill="#8CA2FF"/>
  <g class="mx-armR"><rect x="82" y="84" width="14" height="27" rx="7" fill="url(#mxSuit)" transform="rotate(-22 89 86)"/><circle cx="96.5" cy="108" r="6.5" fill="var(--mx-accent)"/></g>
  <line x1="60" y1="13" x2="60" y2="5" stroke="#C4BFD3" stroke-width="3" stroke-linecap="round"/>
  <circle cx="60" cy="4" r="4.2" fill="var(--mx-accent)"/>
  <rect x="14.5" y="41" width="9" height="18" rx="4.5" fill="var(--mx-accent)"/><rect x="96.5" y="41" width="9" height="18" rx="4.5" fill="var(--mx-accent)"/>
  <circle cx="60" cy="50" r="40" fill="url(#mxSuit)"/>
  <circle cx="60" cy="50" r="39" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="1.6"/>
  <rect x="26" y="29" width="68" height="47" rx="23.5" fill="url(#mxVisor)"/>
  <g transform="translate(47.5 53)"><g class="mx-blink"><ellipse rx="6.4" ry="8" fill="#fff"/><g class="mx-look"><circle r="4" fill="#0B1030"/><circle cx="1.5" cy="-2.2" r="1.5" fill="#fff"/></g></g></g>
  <g transform="translate(72.5 53)"><g class="mx-blink"><ellipse rx="6.4" ry="8" fill="#fff"/><g class="mx-look"><circle r="4" fill="#0B1030"/><circle cx="1.5" cy="-2.2" r="1.5" fill="#fff"/></g></g></g>
  <ellipse cx="38.5" cy="64.5" rx="5" ry="2.8" fill="#FF8FA6" opacity=".55"/><ellipse cx="81.5" cy="64.5" rx="5" ry="2.8" fill="#FF8FA6" opacity=".55"/>
  <path class="mx-mouth" d="M55.5 64.5 Q60 69 64.5 64.5" stroke="#fff" stroke-width="2.2" fill="none" stroke-linecap="round"/>
  <path d="M34 44 Q37 34 50 32.5" stroke="#fff" stroke-opacity=".5" stroke-width="3.6" fill="none" stroke-linecap="round"/>
  <circle cx="85" cy="38" r="2.4" fill="#fff" opacity=".45"/>
</svg>`

  function init(opts) {
    o = opts
    el = document.createElement('div'); el.className = 'mx'; el.setAttribute('role', 'button'); el.tabIndex = 0; el.setAttribute('aria-label', 'Mở Nova, THN Copilot')
    el.innerHTML = SVG + '<span class="mx-badge" hidden></span>'
    pupils = [...el.querySelectorAll('.mx-look')]
    if (o.shadow) { shadow = document.createElement('div'); shadow.className = 'mx-shadow'; document.body.append(shadow) }
    bub = document.createElement('div'); bub.className = 'mx-bubble'; bub.hidden = true
    chat = document.createElement('div'); chat.className = 'mx-chat'; chat.hidden = true
    chat.innerHTML = `<div class="mx-head"><b>Nova</b><span>THN Copilot</span><button class="mx-x" aria-label="Đóng">×</button></div><div class="mx-msgs"></div><div class="mx-chips">${o.chips.map(c => `<button class="mx-btn" data-act="ask:${c}">${c}</button>`).join('')}</div><form class="mx-form" autocomplete="off"><input placeholder="Hỏi Nova…" aria-label="Hỏi Nova"><button aria-label="Gửi">↑</button></form>`
    msgs = chat.querySelector('.mx-msgs')
    document.body.append(bub, chat, el)
    home = defaultHome(); x = home.x + 40; y = innerHeight + 30; target = { ...home }
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up)
    el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle() } })
    addEventListener('resize', () => { if (!customHome) { home = defaultHome(); if (!open) target = { ...home } } })
    ;[bub, chat].forEach(p => p.addEventListener('click', act))
    chat.querySelector('.mx-x').onclick = () => toggle(false)
    chat.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const i = chat.querySelector('input'); if (i.value.trim()) { ask(i.value.trim()); i.value = '' } })
    requestAnimationFrame(loop); setTimeout(blink, 2200); setInterval(wander, 4800)
  }
  const defaultHome = () => ({ x: innerWidth - W - (o.dock?.right ?? 28), y: innerHeight - H - (o.dock?.bottom ?? 26) })

  function loop(now) {
    const t = now / 1000
    if (!drag) { vx += (target.x - x) * .011; vy += (target.y - y) * .011; vx *= .91; vy *= .91; x += vx; y += vy }
    const bob = Math.sin(t * 1.7) * 7, tilt = clamp(vx * 2.4, -22, 22) + Math.sin(t * .8) * 3.5
    el.style.transform = `translate3d(${x}px,${y + bob}px,0) rotate(${tilt}deg)`
    if (shadow) { const k = 1 + bob / 30; shadow.style.transform = `translate3d(${x + W / 2 - 34}px,${y + H + 16}px,0) scale(${k})`; shadow.style.opacity = String(.55 + bob / 30) }
    const cx = x + W / 2, cy = y + 50, dx = mx - cx, dy = my - cy, d = Math.hypot(dx, dy) || 1, m = Math.min(2.6, d / 50)
    pupils.forEach(p => p.setAttribute('transform', `translate(${(dx / d * m).toFixed(2)} ${(dy / d * m).toFixed(2)})`))
    const sp = Math.hypot(vx, vy)
    if (sp > 2 && now - lastPuff > 45) { lastPuff = now; puff(cx - vx * 7, y + H * .66 - vy * 7) }
    place(bub, true); place(chat, false)
    requestAnimationFrame(loop)
  }
  function place(p, isBubble) {
    if (p.hidden) return
    const w = p.offsetWidth, h = p.offsetHeight
    let left = isBubble ? x - w + 30 : x - w - 10, top = isBubble ? y - h + 34 : y + H - h
    if (left < 12) left = x + W - (isBubble ? 24 : -10)
    p.style.transform = `translate3d(${clamp(left, 12, innerWidth - w - 12)}px,${clamp(top, 12, innerHeight - h - 12)}px,0)`
  }
  function puff(px, py) {
    const s = document.createElement('i'); s.className = 'mx-puff'; s.style.transform = `translate3d(${px}px,${py}px,0)`
    document.body.append(s); setTimeout(() => s.remove(), 700)
  }
  function wander() {
    if (drag || open || performance.now() < visitUntil) return
    target = { x: clamp(home.x + Math.random() * 80 - 66, 8, innerWidth - W - 8), y: clamp(home.y + Math.random() * 90 - 78, 8, innerHeight - H - 8) }
  }
  function blink() { el.classList.add('blink'); setTimeout(() => el.classList.remove('blink'), 130); setTimeout(blink, 2000 + Math.random() * 3600) }
  function wave() { el.classList.remove('wave'); void el.offsetWidth; el.classList.add('wave') }
  function visit(node) {
    if (!node || open) return
    const r = node.getBoundingClientRect()
    let tx = r.right + 10; if (tx + W > innerWidth - 8) tx = r.left - W - 10; if (tx < 8) tx = r.left + r.width / 2 - W / 2
    target = { x: tx, y: clamp(r.top + r.height / 2 - H / 2, 8, innerHeight - H - 8) }
    visitUntil = performance.now() + 9000
    setTimeout(() => { if (performance.now() >= visitUntil - 60 && !open && !drag) target = { ...home } }, 9100)
  }
  function down(e) { drag = { sx: e.clientX, sy: e.clientY, ox: x, oy: y, lx: e.clientX, ly: e.clientY, moved: false }; el.setPointerCapture(e.pointerId); el.classList.add('held') }
  function move(e) {
    mx = e.clientX; my = e.clientY
    if (!drag) return
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 5) drag.moved = true
    vx = e.clientX - drag.lx; vy = e.clientY - drag.ly; drag.lx = e.clientX; drag.ly = e.clientY
    x = drag.ox + e.clientX - drag.sx; y = drag.oy + e.clientY - drag.sy
  }
  function up() {
    if (!drag) return
    const moved = drag.moved; drag = null; el.classList.remove('held')
    if (!moved) return toggle()
    customHome = true; home = { x: clamp(x + vx * 6, 8, innerWidth - W - 8), y: clamp(y + vy * 6, 8, innerHeight - H - 8) }; target = { ...home }
  }
  function badge() { const b = el.querySelector('.mx-badge'); b.hidden = !unread; b.textContent = unread }
  function toggle(force) {
    open = force ?? !open; chat.hidden = !open
    if (open) { hideBubble(); unread = 0; badge(); chat.classList.remove('pop'); void chat.offsetWidth; chat.classList.add('pop'); setTimeout(() => chat.querySelector('input').focus(), 60); msgs.scrollTop = msgs.scrollHeight; wave() }
  }
  function hideBubble() { bub.classList.add('out'); setTimeout(() => { bub.hidden = true; bub.classList.remove('out') }, 220) }
  const TONE = { bad: 'Cảnh báo', warn: 'Cần xem', act: 'Nhắc việc', ok: 'Xong' }
  const card = a => `<div class="mx-card ${a.tone || ''}">${a.tone ? `<em>${TONE[a.tone]}<time>${a.time ?? clock()}</time></em>` : ''}<b>${a.title}</b>${a.body ? `<p>${a.body}</p>` : ''}${a.acts?.length ? `<div class="mx-acts">${a.acts.map(([l, x], i) => `<button class="mx-btn ${i ? '' : 'p'}" data-act="${x}">${l}</button>`).join('')}</div>` : ''}</div>`
  function say(a) {
    msgs.insertAdjacentHTML('beforeend', `<div class="mx-m bot">${card(a)}</div>`); msgs.scrollTop = msgs.scrollHeight
    if (open) return
    bub.innerHTML = card(a) + '<button class="mx-x" data-act="close" aria-label="Đóng">×</button>'; bub.hidden = false; bub.classList.remove('pop'); void bub.offsetWidth; bub.classList.add('pop')
    unread += a.tone ? 1 : 0; badge(); wave(); if (a.target) visit(a.target)
    clearTimeout(bubT); bubT = setTimeout(function hide() { if (bub.matches(':hover')) return (bubT = setTimeout(hide, 1500)); hideBubble() }, a.stay ?? 8500)
  }
  function ask(q) {
    if (!open) toggle(true)
    msgs.insertAdjacentHTML('beforeend', `<div class="mx-m me">${q.replace(/</g, '&lt;')}</div><div class="mx-m bot typing"><span></span><span></span><span></span></div>`)
    msgs.scrollTop = msgs.scrollHeight
    setTimeout(() => { msgs.querySelector('.typing')?.remove(); const a = o.answer(q); msgs.insertAdjacentHTML('beforeend', `<div class="mx-m bot">${card({ title: a.html, acts: a.acts })}</div>`); msgs.scrollTop = msgs.scrollHeight; wave() }, 650)
  }
  function act(e) {
    const b = e.target.closest('[data-act]'); if (!b) return
    const v = b.dataset.act
    if (v === 'close') return hideBubble()
    if (v.startsWith('ask:')) return ask(v.slice(4))
    if (b.closest('.mx-bubble')) hideBubble()
    o.onAct(v, b)
  }
  return { init, say, visit, ask, wave, toggle }
})()
