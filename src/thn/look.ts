// Cài đặt → Giao diện of THN (user 16/12/2026): three looks — Basic (the paper + cobalt skin), Cyberpunk (the night-city
// portfolio CyberTHN) and Vũ trụ (the black-hole portfolio SpaceTHN) — with light/dark for Basic, three colours per look,
// a background effect and winter snow. Kept in this browser only. The looks re-point the --t-* tokens (look.css) in both
// shadow roots and the --thn-* tokens of the app screens (theme/thn.css); the effects draw on one canvas behind the page.
import css from './look.css?inline'
import { opened, closed } from './popups'

export const LOOK_CSS = css
type Look = 'basic' | 'cyber' | 'space' | 'station'
type Mode = 'light' | 'dark' | 'system'
type State = { look: Look; mode: Mode; pal: string; fx: boolean; snow: boolean }

const KEY = 'thn:look'
/** The colours each look offers: [key, label, swatch]. The first is the look's own. */
export const PALS: Record<Look, [string, string, string][]> = {
  basic: [['base', 'Màu gốc', '#1F3FD8'], ['green', 'Xanh lá', '#0B8457'], ['violet', 'Tím', '#6D3FD8']],
  cyber: [['base', 'Vàng neon', '#F3E600'], ['red', 'Đỏ neon', '#FF2D3F'], ['cyan', 'Xanh neon', '#2BD9E8']],
  space: [['base', 'Vàng sao', '#E8B37B'], ['ice', 'Xanh băng', '#8FD3F0'], ['nebula', 'Tinh vân', '#B9A0FF']],
  // Trạm đêm keeps the One Signal Rule of its DESIGN.md: orange is the only accent.
  station: [['base', 'Cam tín hiệu', '#FF5A1F']],
}
const FX_NAME: Record<Look, string> = { basic: 'Hiệu ứng nền', cyber: 'Mưa neon', space: 'Bầu trời sao', station: 'Hiệu ứng nền' }
/** Looks with a background effect; Basic has none and Trạm đêm forbids background motion. */
const FX_LOOKS: Look[] = ['cyber', 'space']
/** Looks that offer light and dark (Trạm đêm: night, or the paper surface of its DESIGN.md). */
const MODE_LOOKS: Look[] = ['basic', 'station']
const FONTS: Partial<Record<Look, string>> = {
  cyber: 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@400;500;600;700&family=Saira+Extra+Condensed:wght@700;800&display=swap',
  space: 'https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700;800&display=swap',
  station: 'https://fonts.googleapis.com/css2?family=Saira+Extra+Condensed:wght@600;700&family=JetBrains+Mono:wght@500&display=swap',
}

const read = (): State => {
  const d: State = { look: 'basic', mode: 'light', pal: 'base', fx: true, snow: false }
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && PALS[j.look]) return { ...d, ...j } } catch {}
  return d
}
let st = read()
const hosts = new Set<HTMLElement>([document.documentElement])
const dark = matchMedia('(prefers-color-scheme: dark)')
/** The mode the page shows: the dark looks are always dark; Basic follows the choice (or the system). */
export const shownMode = () => !MODE_LOOKS.includes(st.look) ? 'dark' : st.mode === 'system' ? (dark.matches ? 'dark' : 'light') : st.mode

function apply() {
  const mode = shownMode()
  for (const h of hosts) { h.dataset.look = st.look; h.dataset.mode = mode; h.dataset.pal = st.pal; h.dataset.fx = st.fx && FX_LOOKS.includes(st.look) ? 'on' : 'off' }
  const url = FONTS[st.look]
  if (url && !document.querySelector(`link[data-look-font="${st.look}"]`)) {
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = url; l.dataset.lookFont = st.look; document.head.appendChild(l)
  }
  dispatchEvent(new CustomEvent('thn:look', { detail: { mode } })) // App.tsx moves the app screens to the same light/dark
  sky()
}
dark.addEventListener('change', () => st.mode === 'system' && apply())
const save = (patch: Partial<State>) => { st = { ...st, ...patch }; try { localStorage.setItem(KEY, JSON.stringify(st)) } catch {} ; apply(); paint() }

/* ── Two canvases: the background (neon rain + city floor in Cyberpunk, stars round a black hole in Vũ trụ) behind the
   page, and winter snow above it (pointer-events none, so it never takes a click). Kept light (user 16/12/2026: "web
   đang rất lag"): 1× pixels, still parts drawn once into a picture, batched strokes, a frame cap, and the background
   stops drawing while a solid screen covers it, while the Thêm board is open, or while the tab is hidden. ── */
type Loop = { n: number; [id: string]: number }
const G: Loop = ((globalThis as any).__thnSky ??= { n: 0 })
const rnd = (a: number, b: number) => a + Math.random() * (b - a)
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches
/** The canvas `id` on the page (made once, stacked at `z`), or none when `on` is false. */
function layer(id: string, z: number, on: boolean): HTMLCanvasElement | null {
  const all = [...document.querySelectorAll<HTMLCanvasElement>('#' + id)]
  all.slice(1).forEach(c => c.remove())
  if (!on) { all[0]?.remove(); return null }
  const c = all[0] ?? Object.assign(document.createElement('canvas'), { id })
  c.setAttribute('aria-hidden', 'true')
  c.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:${z}`
  if (!c.isConnected) { const go = () => { if (!c.isConnected) z ? document.body.append(c) : document.body.prepend(c) }; document.body ? go() : addEventListener('DOMContentLoaded', go, { once: true }) }
  c.width = innerWidth; c.height = innerHeight // 1× on purpose: a soft background, a quarter of the pixels on a 2× screen
  return c
}
/** Runs `draw` at most `fps` times a second until the layer is redrawn; `paused` skips frames without stopping. */
function loop(id: string, fps: number, paused: () => boolean, draw: (t: number) => void) {
  const gen = G[id] = (G[id] ?? 0) + 1
  if (still()) return draw(0) // one still frame
  let last = 0, t = 0
  const f = (now: number) => {
    if (G[id] !== gen) return
    requestAnimationFrame(f)
    if (document.hidden || now - last < 1000 / fps - 4 || paused()) return
    last = now; draw(++t)
  }
  requestAnimationFrame(f)
}
/** The page shows its own solid surface over the background: an app screen, or the Thêm board. */
const covered = () => {
  const fr = R?.getElementById('frame')
  return !!fr?.classList.contains('legacy-on') || [...hosts].some(h => h.shadowRoot?.querySelector('.bp.launching'))
}

function sky() { back(); snow() }

/* Vũ trụ: the real black hole of SpaceTHN (WebGL, made by the "AI agent công dụng" session, served from cloud/public/bg/),
   turning and leaning with the pointer, full window behind a still veil. Loaded only when that look is on; the light
   canvas below shows at once and stays when the scene can't load (no WebGL, the page opened as a file). Cyberpunk keeps
   the light canvas: the 3D city was turned down (user 16/12/2026). */
type Scene = { setAccent(hex: string): void; pointer(x: number, y: number): void; pause(): void; resume(): void; destroy(): void; ok?: boolean }
let gl: { look: Look; h: Scene; c: HTMLCanvasElement; v: HTMLElement } | null = null, glWant = 0, glPaused = false
const SCENE: Partial<Record<Look, string>> = { space: '/bg/space.js' }
const accent = () => (PALS[st.look].find(p => p[0] === st.pal) ?? PALS[st.look][0])[2]
function dropScene() { if (!gl) return; try { gl.h.destroy() } catch {} gl.c.remove(); gl.v.remove(); gl = null }
function scene(look: Look) {
  if (gl?.look === look) { gl.h.setAccent(accent()); return true }
  dropScene()
  if (location.protocol === 'file:' || still()) return false
  const want = ++glWant
  import(/* @vite-ignore */ SCENE[look]!).then((m: { mount: (c: HTMLCanvasElement, o: { accent: string }) => Scene }) => {
    if (want !== glWant || st.look !== look || !st.fx) return
    const c = document.createElement('canvas'); c.id = 'thnSky'; c.setAttribute('aria-hidden', 'true')
    c.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:0'
    const h = m.mount(c, { accent: accent() })
    if (h.ok === false) { try { h.destroy() } catch {} return } // no WebGL here: keep the light canvas
    G.thnSky = (G.thnSky ?? 0) + 1 // the light canvas stops
    // a still veil between the scene and the words: the bright disk must not drown the figures
    const v = document.createElement('div'); v.id = 'thnVeil'; v.setAttribute('aria-hidden', 'true')
    v.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:0;background:radial-gradient(ellipse 70% 60% at 45% 42%, rgba(4,6,11,.78), rgba(4,6,11,.5) 65%, rgba(4,6,11,.32))'
    document.querySelectorAll('#thnSky, #thnVeil').forEach(x => x.remove()); document.body.prepend(c); c.after(v)
    gl = { look, h, c, v }; glPaused = false
  }).catch(() => {}) // not served here: the light canvas stays
  return false
}
// The scene sleeps like the light canvas: a solid screen or the Thêm board over it, or the tab hidden.
setInterval(() => { if (!gl) return; const p = document.hidden || covered(); if (p !== glPaused) { glPaused = p; p ? gl.h.pause() : gl.h.resume() } }, 400)
addEventListener('pointermove', e => gl?.h.pointer(e.clientX, e.clientY), { passive: true })

function back() {
  const look = st.look, on = st.fx && FX_LOOKS.includes(look)
  if (!on || !SCENE[look]) { glWant++; dropScene() } else if (scene(look)) return
  const c = layer('thnSky', 0, on); if (!c) { G.thnSky = (G.thnSky ?? 0) + 1; return }
  const x = c.getContext('2d')!, w = c.width, h = c.height
  const acc = getComputedStyle(document.documentElement).getPropertyValue('--thn-cobalt').trim() || '#F3E600'
  const pic = document.createElement('canvas'); pic.width = w; pic.height = h
  const s = pic.getContext('2d')!, n = (w * h) / 10000
  if (look === 'space') {
    const stars = Array.from({ length: Math.round(n * 1.6) }, () => ({ x: rnd(0, w), y: rnd(0, h), r: rnd(.4, 1.3), a: rnd(.2, .8) }))
    s.fillStyle = '#fff'; for (const p of stars) { s.globalAlpha = p.a * .7; s.fillRect(p.x, p.y, p.r, p.r) }
    s.globalAlpha = 1
    // the black hole low on the right: warm halo, thin accretion disk, lensed rim (its glow drawn once, here)
    const cx = w * .82, cy = h * .78, Rr = Math.min(w, h) * .11
    const halo = s.createRadialGradient(cx, cy, Rr * .8, cx, cy, Rr * 4.2)
    halo.addColorStop(0, 'rgba(232,179,123,.22)'); halo.addColorStop(.35, 'rgba(232,140,80,.07)'); halo.addColorStop(1, 'rgba(0,0,0,0)')
    s.fillStyle = halo; s.beginPath(); s.arc(cx, cy, Rr * 4.2, 0, 7); s.fill()
    s.save(); s.translate(cx, cy); s.rotate(-.18); s.scale(1, .22)
    const disk = s.createRadialGradient(0, 0, Rr * 1.05, 0, 0, Rr * 2.9)
    disk.addColorStop(0, 'rgba(255,236,205,.85)'); disk.addColorStop(.25, 'rgba(244,190,130,.45)'); disk.addColorStop(1, 'rgba(232,140,80,0)')
    s.fillStyle = disk; s.beginPath(); s.arc(0, 0, Rr * 2.9, 0, 7); s.fill(); s.restore()
    s.fillStyle = '#000'; s.beginPath(); s.arc(cx, cy, Rr, 0, 7); s.fill()
    s.lineWidth = 2; s.strokeStyle = 'rgba(255,214,170,.75)'; s.shadowColor = 'rgba(244,190,130,.9)'; s.shadowBlur = 18
    s.beginPath(); s.arc(cx, cy, Rr * 1.02, 0, 7); s.stroke(); s.shadowBlur = 0
    // a few stars twinkle on top; the rest stay in the picture
    const tw = stars.slice(0, 50).map(p => ({ ...p, z: rnd(0, 6.3), v: rnd(.5, 1.5) }))
    loop('thnSky', 15, covered, t => {
      x.clearRect(0, 0, w, h); x.drawImage(pic, 0, 0); x.fillStyle = '#fff'
      for (const p of tw) { x.globalAlpha = .45 * (.5 + .5 * Math.sin(p.z + t * .12 * p.v)); x.fillRect(p.x - .3, p.y - .3, p.r + .6, p.r + .6) }
      x.globalAlpha = 1
    })
  } else {
    // the city floor: a perspective grid fading into the dark, drawn once
    s.globalAlpha = .1; s.strokeStyle = acc; s.lineWidth = 1; s.beginPath()
    const hy = h * .62
    for (let i = 0; i < 14; i++) { const y = hy + Math.pow(i / 13, 2) * (h - hy); s.moveTo(0, y); s.lineTo(w, y) }
    for (let i = -16; i <= 16; i++) { s.moveTo(w / 2 + i * 18, hy); s.lineTo(w / 2 + i * w / 9, h) }
    s.stroke(); s.globalAlpha = 1
    // neon rain in three brightness bands: one stroke per band a frame
    const bands = [.1, .2, .34].map(a => ({ a, d: Array.from({ length: Math.round(n * .22) }, () => ({ x: rnd(0, w), y: rnd(-h, h), v: rnd(4, 11), r: rnd(10, 46) })) }))
    loop('thnSky', 30, covered, () => {
      x.clearRect(0, 0, w, h); x.drawImage(pic, 0, 0); x.strokeStyle = acc; x.lineWidth = 1
      for (const b of bands) {
        x.globalAlpha = b.a; x.beginPath()
        for (const d of b.d) { x.moveTo(d.x, d.y); x.lineTo(d.x, d.y + d.r); d.y += d.v; if (d.y > h) { d.y = -d.r; d.x = rnd(0, w) } }
        x.stroke()
      }
      x.globalAlpha = 1
    })
  }
}

function snow() {
  const c = layer('thnSnow', 2147483000, st.snow); if (!c) { G.thnSnow = (G.thnSnow ?? 0) + 1; return }
  const x = c.getContext('2d')!, w = c.width, h = c.height
  // pale paper needs a blue-grey flake to be seen at all; the dark looks take white
  const light = shownMode() === 'light', col = light ? '120,150,195' : '255,255,255'
  const N = Math.min(w > 900 ? 150 : 60, Math.round((w * h) / 9000))
  const bands = [.35, .6, .85].map((a, i) => ({ a: light ? a * .85 : a * .8, f: Array.from({ length: Math.round(N / 3) }, () => ({ x: rnd(0, w), y: rnd(-h, h), v: rnd(.4, 1.1) * (i + 1) * .7, r: rnd(1, 1.9) * (i * .7 + 1), z: rnd(0, 6.3) })) }))
  loop('thnSnow', 30, () => false, t => {
    x.clearRect(0, 0, w, h)
    for (const b of bands) {
      x.fillStyle = `rgba(${col},${b.a})`; x.beginPath()
      for (const f of b.f) { x.moveTo(f.x + f.r, f.y); x.arc(f.x, f.y, f.r, 0, 6.3); f.y += f.v; f.x += Math.sin(f.z + t * .03) * .35; if (f.y > h + 6) { f.y = -6; f.x = rnd(0, w) } }
      x.fill()
    }
  })
}
let resizeT = 0
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { gl ? snow() : sky() }, 200) as unknown as number })

/* ── The panel ── */
let R: ShadowRoot | null = null
function paint() {
  if (!R) return
  const $ = (s: string) => R!.querySelector(s) as HTMLElement
  R.querySelectorAll<HTMLElement>('.lk-look').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.look === st.look)))
  R.querySelectorAll<HTMLButtonElement>('#lkMode button').forEach(b => {
    const can = MODE_LOOKS.includes(st.look)
    b.disabled = !can
    b.setAttribute('aria-pressed', String(can ? b.dataset.mode === st.mode : b.dataset.mode === 'dark'))
  })
  $('#lkPal').innerHTML = PALS[st.look].map(([k, name, sw]) =>
    `<button data-pal="${k}" aria-pressed="${k === st.pal}"><i class="lk-dot" style="background:${sw}"></i>${name}</button>`).join('')
  const fxRow = $('#lkFxRow'), on = FX_LOOKS.includes(st.look)
  fxRow.setAttribute('aria-disabled', String(!on)); ($('#lkFx') as HTMLInputElement).disabled = !on
  ;($('#lkFx') as HTMLInputElement).checked = on && st.fx
  $('#lkFxName').textContent = FX_NAME[st.look]
  $('#lkFxSt').textContent = !on ? 'Có ở Cyberpunk và Vũ trụ' : st.fx ? 'Đang bật' : 'Đang tắt'
  ;($('#lkSnow') as HTMLInputElement).checked = st.snow
  $('#lkSnowSt').textContent = st.snow ? 'Đang bật' : 'Đang tắt'
}

/** Wires the gear of the top bar (shell.html #lk) and paints the looks into every shadow root given. */
export function mountLook(root: ShadowRoot, others: HTMLElement[]) {
  R = root
  for (const h of [root.host as HTMLElement, ...others]) hosts.add(h)
  for (const h of hosts) if (h.shadowRoot && !h.shadowRoot.querySelector('style[data-look]')) {
    const s = document.createElement('style'); s.dataset.look = ''; s.textContent = css; h.shadowRoot.appendChild(s)
  }
  apply()
  // Trạm đêm: the station strip at the foot of Tổng quan (coordinates of the station, the local clock); look.css shows it.
  const home = root.getElementById('v-home')
  if (home && !root.getElementById('stStrip')) {
    home.insertAdjacentHTML('beforeend', '<div class="st-strip" id="stStrip" aria-hidden="true"><span>Trạm THN · 10.7769° N 106.7009° E</span><span>Giờ địa phương <b id="stClock"></b></span></div>')
    const tick = () => { if (st.look === 'station') root.getElementById('stClock')!.textContent = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }) }
    tick(); setInterval(tick, 15000); addEventListener('thn:look', tick)
  }
  const box = root.getElementById('lk')!, btn = root.getElementById('lkBtn')!, menu = root.getElementById('lkMenu')!
  const open = (on: boolean) => { menu.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) { paint(); opened('lk', () => open(false)) } else closed('lk') }
  btn.addEventListener('click', () => open(menu.hidden))
  document.addEventListener('click', e => { if (!e.composedPath().includes(box)) open(false) })
  document.addEventListener('keydown', e => { if (e.key === 'Escape') open(false) })
  menu.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest('button'); if (!b) return
    if (b.dataset.look) save({ look: b.dataset.look as Look, pal: 'base', ...(b.dataset.look === 'station' && st.look !== 'station' ? { mode: 'dark' as Mode } : {}) })
    else if (b.dataset.mode && !b.hasAttribute('disabled')) save({ mode: b.dataset.mode as Mode })
    else if (b.dataset.pal) save({ pal: b.dataset.pal })
  })
  root.getElementById('lkFx')!.addEventListener('change', e => save({ fx: (e.target as HTMLInputElement).checked }))
  root.getElementById('lkSnow')!.addEventListener('change', e => save({ snow: (e.target as HTMLInputElement).checked }))
  paint()
}

apply() // at load, before the app screens mount: they read data-mode from <html>
