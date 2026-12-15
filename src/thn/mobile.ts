// Phone layout (approved mockup output/thn-redesign/thn-dien-thoai.html, 15/12). Everything here only shows under 760px:
// the CSS files hold all their rules inside one media query, and the bottom bar is hidden above it.
// The bar is not a second menu: it is drawn from the top bar's own buttons (.nav) and every tap presses the original,
// so a screen added to the top bar shows up here by itself. ICONS only says which picture a key gets.
import shellCss from './mobile.css?inline'
import moreCss from './mobile-more.css?inline'

export const PHONE = '(max-width: 760px)'

// Key of a top-bar button: its view (data-view), the Mở rộng screen it opens (data-n4) or 'more' for #moreBtn.
const ICONS: Record<string, string> = {
  home: '<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z"/>',
  orders: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  cost: '<path d="M4 19V9M10 19V5M16 19v-7M22 19H2"/>',
  requests: '<path d="M4 13h4.5l1.5 2.5h4l1.5-2.5H20"/><path d="M5.5 5h13L20 13v6H4v-6z"/>',
  auto: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  more: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  dot: '<circle cx="12" cy="12" r="7.5"/>',
}
const SPARK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16v4M17 18h4"/></svg>'
const svg = (k: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] ?? ICONS.dot}</svg>`

// Screens with a list and the record beside it (master–detail). On a phone the record opens over the list from the bottom
// when one is tapped. [name, a record of the list, its panel]. A new screen of this kind only adds a line here.
const SHEETS: [string, string, string][] = [
  // Quản lý đơn hàng draws its own sheet (orders-screen.ts).
]

type Api = { ROOT: ShadowRoot; MORE_ROOT: ShadowRoot; openCopilot: () => void }

export function mountMobile({ ROOT, MORE_ROOT, openCopilot }: Api) {
  const $ = (s: string) => ROOT.querySelector(s) as HTMLElement
  const style = (root: ShadowRoot, text: string) => root.append(Object.assign(document.createElement('style'), { textContent: text }))
  style(ROOT, shellCss); style(MORE_ROOT, moreCss)

  // Copilot moves from the top bar's box to a button beside the avatar; on a phone it opens over the whole screen.
  const cp = Object.assign(document.createElement('button'), { className: 'm-cp', type: 'button', innerHTML: SPARK })
  cp.setAttribute('aria-label', 'Hỏi THN Copilot'); cp.onclick = openCopilot
  $('.av').before(cp)

  const bar = Object.assign(document.createElement('nav'), { className: 'm-bar' })
  bar.setAttribute('aria-label', 'Khu vực'); $('.app').append(bar)
  const key = (b: HTMLElement) => b.id === 'moreBtn' ? 'more' : b.dataset.n4 || b.dataset.view || ''
  const shown = (b: HTMLElement) => getComputedStyle(b).display !== 'none' && key(b) !== 'guide'
  const label = (b: HTMLElement) => b.id === 'moreBtn' ? 'Thêm' : b.textContent!.trim()
  let srcs: HTMLElement[] = []
  function draw() {
    srcs = [...ROOT.querySelectorAll<HTMLElement>('.top .nav button')].filter(shown)
    bar.style.setProperty('--n', String(srcs.length))
    bar.innerHTML = srcs.map((b, i) => `<button type="button" data-i="${i}"${b.getAttribute('aria-current') ? ' aria-current="page"' : ''}>${svg(key(b))}<span>${label(b)}</span></button>`).join('')
  }
  bar.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLElement>('[data-i]'); if (!b) return
    const src = srcs[+b.dataset.i!]
    // "Thêm" always shows the list of screens (on a desktop the same button folds and unfolds it).
    if (src.id === 'moreBtn' && $('#frame').classList.contains('more-on') && (MORE_ROOT.querySelector('.bp') as HTMLElement)?.classList.contains('launching')) return
    src.click()
  })
  // The bar follows the top bar: product switch (.nav buttons shown per product) and the lit button.
  const mo = new MutationObserver(() => requestAnimationFrame(draw))
  mo.observe($('.top .nav'), { attributes: true, subtree: true, childList: true, attributeFilter: ['aria-current', 'data-n4', 'hidden'] })
  mo.observe($('.app'), { attributes: true, attributeFilter: ['class'] })
  draw()

  // Bottom sheets in Mở rộng (SHEETS). The screens redraw their panels, so the marks are put back after every redraw.
  const phone = matchMedia(PHONE), BP = MORE_ROOT.querySelector('.bp') as HTMLElement
  const scrim = Object.assign(document.createElement('div'), { className: 'm-scrim' }); BP.append(scrim)
  const close = () => { delete BP.dataset.mSheet; mark() }
  function mark() {
    for (const [name, , panel] of SHEETS) MORE_ROOT.querySelectorAll<HTMLElement>(panel).forEach(el => {
      el.classList.toggle('m-sheet', phone.matches)
      el.classList.toggle('m-on', phone.matches && BP.dataset.mSheet === name && !el.closest<HTMLElement>('.page')?.hidden)
    })
  }
  scrim.onclick = close
  MORE_ROOT.addEventListener('click', e => {
    if (!phone.matches) return
    const hit = SHEETS.find(([, rec]) => (e.target as Element).closest(rec))
    if (hit) setTimeout(() => { BP.dataset.mSheet = hit[0]; mark() })
  })
  // Leaving the screen (another screen, "Thêm") closes its open panel.
  const shownPanel = (name: string) => SHEETS.some(([n, , p]) => n === name && [...MORE_ROOT.querySelectorAll<HTMLElement>(p)].some(el => !el.closest<HTMLElement>('.page')?.hidden))
  const watch = new MutationObserver(() => BP.dataset.mSheet && (BP.classList.contains('launching') || !shownPanel(BP.dataset.mSheet)) ? close() : mark())
  watch.observe(MORE_ROOT.querySelector('#stage')!, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] })
  watch.observe(BP, { attributes: true, attributeFilter: ['class'] })
  phone.addEventListener('change', close)
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && BP.dataset.mSheet) close() })
}
