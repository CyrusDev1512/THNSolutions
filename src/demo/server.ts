// THN Solutions demo: an in-browser fake API. Every /api call is answered here from fake data,
// so the demo runs as static files (no backend, no real data).

export type Ctx = {
  method: string
  path: string
  query: URLSearchParams
  params: Record<string, string>
  body: any
}
type Handler = (ctx: Ctx) => unknown | Promise<unknown>
type Route = { method: string; regex: RegExp; keys: string[]; handler: Handler }

const routes: Route[] = []

/** Register a route. `pattern` like '/api/v1/people/employees/:uuid/'. Trailing slash optional when matching. */
export function route(method: string, pattern: string, handler: Handler) {
  const keys: string[] = []
  const source = pattern.replace(/\/$/, '').replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/:([a-zA-Z_]+)/g, (_m, k) => { keys.push(k); return '([^/]+)' })
  routes.push({ method: method.toUpperCase(), regex: new RegExp(`^${source}/?$`), keys, handler })
}
export const get = (p: string, h: Handler) => route('GET', p, h)
export const post = (p: string, h: Handler) => route('POST', p, h)
export const patch = (p: string, h: Handler) => route('PATCH', p, h)
export const put = (p: string, h: Handler) => route('PUT', p, h)
export const del = (p: string, h: Handler) => route('DELETE', p, h)

/** Error a handler can throw to answer with a status + detail. */
export class HttpError extends Error {
  status: number
  detail: string
  constructor(status: number, detail: string) { super(detail); this.status = status; this.detail = detail }
}

export function page<T>(results: T[], query?: URLSearchParams, size = 50) {
  const p = Math.max(1, Number(query?.get('page') ?? 1) || 1)
  const slice = results.slice((p - 1) * size, p * size)
  return { count: results.length, next: p * size < results.length ? `?page=${p + 1}` : null, previous: p > 1 ? `?page=${p - 1}` : null, results: slice }
}

export const uid = () => crypto.randomUUID()

const json = (status: number, body: unknown) =>
  new Response(status === 204 ? null : JSON.stringify(body ?? {}), { status, headers: { 'Content-Type': 'application/json' } })

/** Lightweight delay so loading states look natural in a video. */
const latency = () => new Promise(r => setTimeout(r, 120 + Math.random() * 180))

let installed = false
/** Applied to every answer before it is sent (the THN page swaps sample names for the live ones, names.ts). */
let outMap = (v: unknown) => v
export function setOutMap(f: (v: unknown) => unknown) { outMap = f }
// Routes the THN Worker answers itself: /api/live (real figures), /api/ask (Copilot on Workers AI), /api/conn (connection
// edits), /api/orders (Quản lý đơn hàng read from POS). A new Worker route is one more name here.
const WORKER_ROUTES = new Set(['/api/live', '/api/ask', '/api/conn', '/api/orders', '/api/notify', '/api/handoff'])

export function install() {
  if (installed) return
  installed = true
  const realFetch = window.fetch.bind(window)
  window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    // file:// pages resolve '/api' to '/C:/api'; read the raw path on a fake origin.
    const url = new URL(raw.replace(/^file:\/\/\/[A-Za-z]:/, ''), 'http://demo.local')
    const path = url.pathname.replace(/^\/[A-Za-z]:/, '')
    // The THN Worker's own routes are never faked (WORKER_ROUTES).
    if (!path.startsWith('/api/') || WORKER_ROUTES.has(path)) return realFetch(input, init)
    const method = (init.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    let body: any = undefined
    if (typeof init.body === 'string') { try { body = JSON.parse(init.body) } catch { body = init.body } }
    else if (init.body instanceof FormData) body = Object.fromEntries(init.body.entries())
    await latency()
    for (const r of routes) {
      if (r.method !== method) continue
      const m = path.match(r.regex)
      if (!m) continue
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
      try {
        const out = await r.handler({ method, path, query: url.searchParams, params, body })
        if (out instanceof Response) return out
        return json(out === undefined ? 204 : method === 'POST' ? 201 : 200, outMap(out))
      } catch (e) {
        if (e instanceof HttpError) return json(e.status, { detail: e.detail })
        console.error('[demo]', method, path, e)
        return json(500, { detail: 'Bản demo gặp lỗi.' })
      }
    }
    if (method === 'GET') {
      console.info('[demo] chưa có dữ liệu:', path)
      return json(200, { count: 0, next: null, previous: null, results: [] })
    }
    if (method === 'DELETE') return json(204, null)
    return json(200, { ...(body && typeof body === 'object' ? body : {}), detail: 'Đã lưu (bản demo).' })
  }
}
