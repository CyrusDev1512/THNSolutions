// THN demo Worker (Cloudflare, Workers Free plan): serves the page behind an access code, /api/live for
// Báo cáo chi phí + Copilot, and three cron lanes that read Facebook, Google and POS Pancake (read-only) into D1.
import { adsTick, liveJson, posTick, publishTick } from './tick'
import { sleep } from './util'
import { failBody, isD1Limit } from './fail'
import { handoff } from './handoff'
import { keepConfig, keepLive, keptLive } from './snapshot'
import { kiem } from './kiem'
import { ask } from './ask'
import { conn, keyLines } from './conn'
import { orders } from './orders'
import { notifyApi, notifyTick } from './notify'

export interface Env {
  DB: D1Database
  ASSETS: Fetcher
  AI?: Ai                      // Workers AI: THN Copilot (/api/ask)
  // Secrets (wrangler secret put …), never in the page or in Git.
  FB_TOKENS: string            // JSON: { "<team id>": ["token1", "token2", …] }
  GOOGLE_CREDS: string         // JSON: { "<team id>": { mcc, key } }
  POS_KEYS: string             // JSON: [{ team_id, shop_id, api_key }]
  LIVE: KVNamespace            // the last /api/live built (wrangler.toml), served when D1 is out of reads
  SYNC_KEY: string             // header X-Sync-Key for a manual run (/api/sync)
  ACCESS_CODE?: string         // the code people type to open the page (only while LOGIN_USER / LOGIN_PASS are unset)
  LOGIN_USER?: string          // the one shared account: user name …
  LOGIN_PASS?: string          // … and password, both set by the owner with wrangler secret put
  SEAL_KEY?: string            // AES-256 key (base64) sealing the keys added on Cấu hình kết nối (D1 table conn_key)
  POS_PAGE?: string            // orders per POS page (default 50)
  OPEN?: string                // "1" on a developer's machine only: no access code
  D1_LIMIT_TEST?: string       // "1" with OPEN on a developer's machine: D1 refuses every query as when the day's reads are spent
}

const CRON = { pos: '* * * * *', pos2: '0-59 * * * *', pos3: '*/1 * * * *', ads: '*/2 * * * *', publish: '*/10 * * * *' } // the same lines as wrangler.toml
const json = (v: unknown, status = 200) => new Response(typeof v === 'string' ? v : JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })

// One shared account (LOGIN_USER + LOGIN_PASS); until both are set the old access code still opens the page.
// The cookie holds a hash of what was typed, so changing the password signs everyone out.
const hasLogin = (env: Env) => !!(env.LOGIN_USER && env.LOGIN_PASS)
let pass: Promise<string> | null = null
const passOf = (env: Env) => pass ??= crypto.subtle.digest('SHA-256', new TextEncoder().encode(hasLogin(env) ? 'thn-login:' + env.LOGIN_USER + ':' + env.LOGIN_PASS : 'thn-demo:' + env.ACCESS_CODE)).then(b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''))
const same = (a: string, b: string) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0); return d === 0 }
const esc = (v: string) => v.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)
const loginPage = (env: Env, wrong = false, user = '') => new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>THN Solutions</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f6fb;font:15px/1.5 system-ui,sans-serif;color:#0f172a}form{width:min(340px,88vw);background:#fff;border:1px solid #e2e8f0;border-radius:14px;padding:28px}h1{font-size:18px;margin:0 0 4px}p{margin:0 0 18px;color:#64748b}label{display:block;font-size:13px;color:#334155;margin:0 0 4px}input,button{width:100%;box-sizing:border-box;font:inherit;border-radius:9px;padding:11px 12px}input{border:1px solid #cbd5e1;margin-bottom:12px}button{border:0;background:#1d4ed8;color:#fff;font-weight:600;cursor:pointer}.e{color:#b91c1c;margin:-6px 0 12px}</style>
<form method="post" action="/login"><h1>THN Solutions Ecosystem</h1>${hasLogin(env)
    ? `<p>Đăng nhập để mở.</p><label for="u">Tên đăng nhập</label><input id="u" name="username" value="${esc(user)}" autocomplete="username" ${user ? '' : 'autofocus '}required><label for="p">Mật khẩu</label><input id="p" type="password" name="password" autocomplete="current-password" ${user ? 'autofocus ' : ''}required>${wrong ? '<div class="e">Sai tên đăng nhập hoặc mật khẩu.</div>' : ''}<button>Đăng nhập</button>`
    : `<p>Nhập mã truy cập để mở.</p><input type="password" name="code" placeholder="Mã truy cập" autocomplete="current-password" autofocus required>${wrong ? '<div class="e">Mã không đúng.</div>' : ''}<button>Mở</button>`}</form></html>`,
  { status: wrong ? 401 : 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } })

/** Null when the request may pass; otherwise the answer to send. Fails closed when no code is set. */
async function gate(req: Request, env: Env, url: URL): Promise<Response | null> {
  if (env.OPEN === '1') return null
  if (!hasLogin(env) && !env.ACCESS_CODE) return new Response('Chưa đặt tài khoản (LOGIN_USER, LOGIN_PASS).', { status: 503 })
  const want = await passOf(env)
  if (url.pathname === '/login' && req.method === 'POST') {
    const f = await req.formData().catch(() => null), get = (k: string) => String(f?.get(k) ?? '')
    if (hasLogin(env)) {
      // Both compared every time, so a wrong name and a wrong password take as long and read the same.
      const ok = [same(get('username').trim(), env.LOGIN_USER!), same(get('password'), env.LOGIN_PASS!)]
      if (!(ok[0] && ok[1])) { await sleep(1500); return loginPage(env, true, get('username').trim().slice(0, 60)) }
    } else if (!same(get('code'), env.ACCESS_CODE!)) { await sleep(1500); return loginPage(env, true) }
    return new Response(null, { status: 303, headers: { location: '/', 'set-cookie': `thn_demo=${want}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000` } })
  }
  const got = /(?:^|;\s*)thn_demo=([0-9a-f]+)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? ''
  if (same(got, want)) return null
  return url.pathname.startsWith('/api/') ? json({ error: 'unauthorized' }, 401) : loginPage(env)
}

const fail = (e: unknown) => { const [st, body] = failBody(e); console.error(body.error, body.detail); return json(body, st) }
/** For the answers that report { ok: false, err } instead of an HTTP error: the real reason when D1 is out of reads. */
const softErr = (e: unknown, plain: string) => ({ ok: false, err: isD1Limit(e) ? failBody(e)[1].detail : plain })

/** Local test only (wrangler dev --var OPEN:1 --var D1_LIMIT_TEST:1): every D1 query fails the way D1 Free does once the
 *  day's 5 million reads are spent, so each screen's fallback to the KV copy can be tried on any machine. */
function spent(env: Env): Env {
  if (env.D1_LIMIT_TEST !== '1' || env.OPEN !== '1') return env
  const no = async () => { throw new Error("D1_ERROR: Your account has exceeded D1's free tier daily row read limit. [code: 7500]") }
  const stmt: any = { bind: () => stmt, all: no, first: no, run: no, raw: no }
  return { ...env, DB: { prepare: () => stmt, batch: no, exec: no, dump: no } as unknown as D1Database }
}

export default {
  async fetch(req: Request, env: Env) {
    try { return await route(req, spent(env)) } catch (e) { return fail(e) }
  },
  async scheduled(ev: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    env = spent(env)
    const run: Promise<unknown> = ev.cron === CRON.ads ? adsTick(env) : ev.cron === CRON.publish ? publishTick(env).then(async r => Promise.all([keepLive(env, await liveJson(env)), r.old || !(await env.LIVE.get('snap')) ? keepConfig(env) : null])).finally(() => notifyTick(env).catch(() => {})) : posTick(env, ev.cron === CRON.pos2 ? 1 : ev.cron === CRON.pos3 ? 2 : 0)
    // A failed run says why in the Worker's log (wrangler tail), D1 out of reads included.
    ctx.waitUntil(run.catch(e => { const [, b] = failBody(e); console.error('cron', ev.cron, b.error, b.detail) }))
  },
}

async function route(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url)
    // Manual run with its own key: one slice of a lane; ?drain=1 keeps going until the lane is idle (developer's machine).
    if (url.pathname === '/api/sync' && req.method === 'POST') {
      if (!env.SYNC_KEY || !same(req.headers.get('x-sync-key') ?? '', env.SYNC_KEY)) return json({ error: 'forbidden' }, 403)
      const p = url.searchParams, lane = p.get('lane') ?? 'ads', drain = p.get('drain') === '1', out: unknown[] = []
      for (let i = 0; i < (drain ? 5000 : 1); i++) {
        const r: any = lane === 'pos' ? await posTick(env, Number(p.get('i')) || 0, Number(p.get('size')) || undefined)
          : lane === 'publish' ? await publishTick(env, p.get('full') === '1')
          : await adsTick(env, i === 0 && p.get('from') ? { from: p.get('from')!, to: p.get('to') ?? undefined } : undefined)
        if (out.length < 40 || r.idle || r.finished) out.push(r)
        if (r.idle || r.finished || lane === 'publish' || (lane === 'pos' && r.behind < 120)) break
      }
      return json(out)
    }
    // Proof for the demo video (kiem.ps1 on any machine): the script holds no secret and asks for no code. /api/kiem is
    // open but rationed in kiem.ts (one run a minute; each run's steps need the session id its plan handed out).
    if (url.pathname === '/kiem.ps1') {
      const r = await env.ASSETS.fetch(new Request(new URL('/kiem.ps1', url), req))
      return new Response(r.body, { status: r.status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } })
    }
    if (url.pathname === '/api/kiem') {
      return kiem(req, env, url).catch(fail)
    }
    const stop = await gate(req, env, url)
    if (stop) return stop
    if (url.pathname === '/kiem.cmd') {
      // The ĐỐI CHIẾU NGUỒN button on Chi phí: a launcher the browser downloads; opening it runs kiem.ps1 in PowerShell.
      // Works on machines where irm fails: TLS 1.2 turned on first (older .NET offers only 1.0), WebClient instead of irm
      // (no Internet Explorer engine needed), the system proxy, and a plain message plus a paused window on any failure.
      const ps = [
        "[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor 3072",
        "try { $w = New-Object Net.WebClient; $w.Encoding = [Text.Encoding]::UTF8; $w.Headers.Add('User-Agent', 'THN')",
        "$w.Proxy = [Net.WebRequest]::GetSystemWebProxy(); $w.Proxy.Credentials = [Net.CredentialCache]::DefaultCredentials",
        `$s = $w.DownloadString('${url.origin}/kiem.ps1') } catch { Write-Host ('Khong tai duoc kiem.ps1: ' + $_.Exception.Message) -ForegroundColor Red; return }`,
        "if ($s -notmatch '^\\s*# THN') { Write-Host 'Khong tai duoc kiem.ps1: may chu tra ve trang khac (mang, proxy hoac tuong lua chan).' -ForegroundColor Red; return }",
        "try { Invoke-Expression $s } catch { Write-Host ('Loi khi chay: ' + $_.Exception.Message) -ForegroundColor Red }",
      ].join('; ')
      const cmd = ['@echo off', 'title THN kiem', `powershell -NoProfile -NoExit -ExecutionPolicy Bypass -Command "${ps}"`,
        'if errorlevel 9009 (echo Khong tim thay PowerShell tren may nay. & pause)', ''].join('\r\n')
      return new Response(cmd, { headers: { 'content-type': 'application/octet-stream', 'content-disposition': 'attachment; filename="kiem.cmd"', 'cache-control': 'no-store' } })
    }
    if (url.pathname === '/api/live') {
      // Signed in (past the gate): the page may edit Cấu hình kết nối; keys go out as their last 4 characters only.
      // D1 out of its reads for the day (Free plan, resets 07:00 VN): the page says so instead of showing invented figures.
      let live: string
      try { live = await liveJson(env) } catch (e) {
        // D1 out of reads: the last figures kept in KV, marked stale (the page shows their time and blocks edits).
        const kept = isD1Limit(e) ? await keptLive(env) : null
        if (!kept) throw e
        const [, why] = failBody(e), keys = await keyLines(env).catch(() => [])
        return json(kept.slice(0, -1) + ',"edit":false,"keys":' + JSON.stringify(keys) + ',"stale":' + JSON.stringify(why) + '}')
      }
      const keys = await keyLines(env).catch(() => [])
      return json(live.slice(0, -1) + ',"edit":true,"keys":' + JSON.stringify(keys) + '}')
    }
    // Gói chuyển máy chủ (handoff.ts): KV only, so it answers when D1 is out of reads.
    if (url.pathname === '/api/handoff') return handoff(env, url)
    if (url.pathname === '/api/conn') return json(await conn(req, env).catch(e => softErr(e, 'Chưa làm được, thử lại sau')))
    if (url.pathname === '/api/ask') return ask(req, env)
    // Quản lý đơn hàng: one Team's day with the customer, read from POS (orders.ts), behind the gate like the rest.
    if (url.pathname === '/api/orders') return orders(req, env).catch(e => isD1Limit(e) ? fail(e) : json({ error: 'Chưa đọc được POS, thử lại sau' }, 502))
    // Tự động → Telegram (notify.ts): the bot token is sealed in D1 and never sent back to the page.
    if (url.pathname === '/api/notify') {
      const r: any = await notifyApi(req, env).catch(e => softErr(e, 'Chưa làm được, thử lại sau'))
      if (req.method === 'POST' && r?.ok) await keepConfig(env).catch(() => {}) // the KV copy keeps the new rules (snapshot.ts)
      return json(r)
    }
    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404)
    return env.ASSETS.fetch(req)
}
