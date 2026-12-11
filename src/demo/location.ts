// Lets the whole app run from a single HTML file opened straight from disk (file://).
// On file:// the real path can't change, so the app's path + query live in the hash (#/crm/reports?x=1).
// vite.config.ts rewrites `location.pathname/search/href` reads in app code to `__thnLoc()`.

const BASE = 'http://demo.local'
const onFile = window.location.protocol === 'file:'

function virtualHref(): string {
  if (!onFile) return window.location.href
  const h = window.location.hash.slice(1)
  return BASE + (h.startsWith('/') ? h : '/')
}

export function thnLoc() {
  if (!onFile) return window.location
  const u = new URL(virtualHref())
  return { pathname: u.pathname, search: u.search, href: u.href, hash: '', origin: BASE } as unknown as Location
}
;(window as any).__thnLoc = thnLoc
/** location.assign(url) for app code: on file:// it loads the page from the hash instead. */
;(window as any).__thnAssign = (url: string) => {
  if (!onFile || !String(url).startsWith('/')) return window.location.assign(url)
  ;(window as any).__thnGo(String(url))
}
const nativeReplace = history.replaceState.bind(history)
/** Opens an app route without reloading: the shell stays, the app re-reads the route. */
;(window as any).__thnGo = (url: string) => {
  nativeReplace(null, '', onFile ? '#' + url : url)
  window.dispatchEvent(new Event('thn:go'))
}

if (onFile) {
  const toHash = (url?: string | URL | null) => {
    if (url == null || url === '') return undefined
    const u = new URL(String(url), virtualHref())
    return `#${u.pathname}${u.search}`
  }
  const push = history.pushState.bind(history)
  const replace = history.replaceState.bind(history)
  history.pushState = (state: unknown, title: string, url?: string | URL | null) => push(state, title, toHash(url))
  history.replaceState = (state: unknown, title: string, url?: string | URL | null) => replace(state, title, toHash(url))
  if (!window.location.hash) replace(null, '', '#/')

  // Plain links (<a href="/crm">) that the app does not handle itself become in-app navigation.
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return
    const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
    const href = a?.getAttribute('href') ?? ''
    if (!a || !href.startsWith('/')) return
    e.preventDefault()
    const crm = (p: string) => /^\/crm(?:\/|$|\?)/.test(p)
    if (crm(href) !== crm(thnLoc().pathname)) {
      // ERP ↔ CRM is a full page switch in the real app too.
      ;(window as any).__thnAssign(href)
      return
    }
    history.pushState(null, '', href)
    window.dispatchEvent(new PopStateEvent('popstate'))
  })
  // A hash typed or set from outside the app (pushState never fires this) loads that page.
  window.addEventListener('hashchange', () => window.location.reload())
}

// Images whose path is built at run time (/gifts/<id>.webp) come from a map the single-file build embeds.
if (onFile) {
  const fix = (img: HTMLImageElement) => {
    const src = img.getAttribute('src') ?? ''
    const map = (window as any).__thnAssets as Record<string, string> | undefined
    if (src.startsWith('/') && map?.[src]) img.setAttribute('src', map[src])
  }
  new MutationObserver(records => {
    for (const r of records) {
      if (r.type === 'attributes' && r.target instanceof HTMLImageElement) fix(r.target)
      r.addedNodes.forEach(n => { if (n instanceof HTMLElement) (n instanceof HTMLImageElement ? [n] : [...n.querySelectorAll('img')]).forEach(fix) })
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['src'] })
}
