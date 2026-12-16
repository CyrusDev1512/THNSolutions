// /api/kiem: proof that the numbers on the cost report are real. The Worker asks Facebook, Google and POS Pancake
// right now (GET only, Google's search is a read) and returns each answer next to what D1 holds, per Team and day.
// Called by public/kiem.ps1 on any machine: the keys never leave the Worker, ids go out masked, names as aliases.
//
// Every call to a source comes back with a trace (host, masked path, HTTP status, ms, bytes, sha256 of the body as
// received) and, where it decides a verdict, the source's own record for that day, so the script can print the
// source's words next to THN's. Small steps keep each request inside the Free plan; D1 reads go by date.
import type { Env } from './index'
import { accessToken, credOf } from './google'
import { keysOf } from './keys'
import { newCtx, vnd, type Ctx } from './util'
import { aliasOf, keptKiem, keptLive, orSnap, rowsOf, snap, stateOf } from './snapshot'
import { isD1Limit } from './fail'

const POS = 'https://pos.pages.fm/api/v1/'
const PAGE = 300
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const vnDay = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const dayStart = (d: string) => Date.parse(d + 'T00:00:00+07:00') / 1000
const utcMs = (s: string) => Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : s + 'Z')
const amount = (o: any) => { for (const k of ['money_to_collect', 'total_price_after_sub_discount', 'cod']) if (typeof o[k] === 'number' && o[k] > 0) return o[k]; return 0 }
const tail = (s: string, n: number) => String(s).replace(/\D/g, '').slice(-n)
const maskFb = (id: string) => 'act_••••' + tail(id, 4)
const maskGg = (id: string) => '•••-•••-' + tail(id, 4)
const maskShop = (id: string) => '••••' + tail(id, 2)
const clip = (s: string, n = 220) => s.length > n ? s.slice(0, n - 1) + '…' : s
// Error bodies go out as the source wrote them, minus anything that looks like a key or a full id.
const noKeys = (s: string) => s.replace(/[A-Za-z0-9_\-]{28,}/g, '…').replace(/\d{8,}/g, m => '••••' + m.slice(-4))

/** Days of the check: 'month' = the 1st of this month (VN time) to today; anything else = yesterday and today. */
function daysOf(range: string, now: number) {
  const today = vnDay(now)
  if (range !== 'month') return [vnDay(now - 86400e3), today]
  const out: string[] = []
  for (let d = today.slice(0, 8) + '01'; d <= today; d = vnDay(Date.parse(d + 'T12:00:00+07:00') + 86400e3)) out.push(d)
  return out
}

type Trace = { host: string; path: string; st: number; ms: number; kb: number; sha: string; at: string }
async function sha256(b: ArrayBuffer) { return [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('') }
/** fetch + the trace of that call. The path shown is given by the caller, masked; a query string never appears. */
async function traced(url: string, init: RequestInit, host: string, path: string): Promise<{ t: Trace; text: string; status: number }> {
  const at = new Date().toISOString(), t0 = Date.now()
  const r = await fetch(url, init)
  const buf = await r.arrayBuffer()
  return { status: r.status, text: new TextDecoder().decode(buf), t: { host, path, st: r.status, ms: Date.now() - t0, kb: Math.round(buf.byteLength / 102.4) / 10, sha: await sha256(buf), at } }
}
const parse = (s: string): any => { try { return JSON.parse(s) } catch { return {} } }

type Acc = { platform: string; account_id: string; team_id: string; currency: string; login: string | null; name: string; code: string }
/** Rows D1 read for this call; `kept` is the time of the KV copy used when D1 was out of reads (snapshot.ts). */
type Read = { n: number; kept?: string }
async function rows<T = any>(env: Env, read: Read, sql: string, ...b: unknown[]) {
  const r = await env.DB.prepare(sql).bind(...b).all<T>(); read.n += Number(r.meta?.rows_read ?? 0); return r.results
}
// Each read below goes to D1, or to the KV copy when D1 is out of reads for the day (the same rows, same order).
const kept = <T>(env: Env, read: Read, d1: () => Promise<T>, fromSnap: Parameters<typeof orSnap<T>>[2]) =>
  orSnap(env, d1, async sn => { read.kept ||= sn.at; return fromSnap(sn) })
const byText = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0
const accounts = (env: Env, read: Read) => kept(env, read, () => rows<Acc>(env, read, `SELECT a.platform, a.account_id, a.team_id, a.currency, a.login, COALESCE(x.name, 'Tài khoản mới') name, COALESCE(x.code, '') code
  FROM account a LEFT JOIN alias x ON x.kind = 'account' AND x.id = a.platform || ':' || a.account_id WHERE COALESCE(a.off, 0) = 0 ORDER BY a.platform, a.account_id`), sn => {
  const al = aliasOf(sn)
  return rowsOf(sn, 'account').filter(a => !Number(a.off)).sort((a, b) => byText(a.platform, b.platform) || byText(String(a.account_id), String(b.account_id)))
    .map(a => { const x = al('account', a.platform + ':' + a.account_id); return { platform: a.platform, account_id: String(a.account_id), team_id: a.team_id, currency: a.currency, login: a.login, name: x?.name ?? 'Tài khoản mới', code: x?.code ?? '' } })
})
const shops = (env: Env, read: Read) => kept(env, read, () => rows(env, read, `SELECT s.shop_id, s.team_id, s.currency, COALESCE(x.name, 'Shop') name, (SELECT value FROM state WHERE key = 'pos:' || s.shop_id) read_to
  FROM pos_shop s LEFT JOIN alias x ON x.kind = 'shop' AND x.id = s.shop_id ORDER BY s.shop_id`), sn => {
  const al = aliasOf(sn)
  return [...rowsOf(sn, 'pos_shop')].sort((a, b) => byText(String(a.shop_id), String(b.shop_id)))
    .map(x => ({ shop_id: String(x.shop_id), team_id: x.team_id, currency: x.currency, name: al('shop', String(x.shop_id))?.name ?? 'Shop', read_to: stateOf(sn, 'pos:' + x.shop_id) ?? null }))
})
async function rates(c: Ctx, read: Read) {
  const list = await kept(c.env, read, () => rows(c.env, read, 'SELECT team_id, month, rate, usd_rate FROM team_rate ORDER BY month'), sn => [...rowsOf(sn, 'team_rate')].sort((a, b) => byText(a.month, b.month)))
  for (const x of list) {
    const l = c.rates.get(x.team_id) ?? []; l.push({ month: x.month, rate: x.rate, usd: x.usd_rate }); c.rates.set(x.team_id, l)
  }
}

/** One GET of a shop's orders created in [start, end) (unix seconds), only the fields the check needs. */
async function posGet(key: string, shop: string, start: number, end: number, page: number) {
  const q = new URLSearchParams({ api_key: key, page_number: String(page), page_size: String(PAGE), updateStatus: 'inserted_at', startDateTime: String(start), endDateTime: String(end) })
  for (const f of ['id', 'system_id', 'inserted_at', 'updated_at', 'status', 'money_to_collect', 'total_price_after_sub_discount', 'cod', 'order_currency']) q.append('fields[]', f)
  const x = await traced(`${POS}shops/${shop}/orders?${q}`, {}, 'pos.pages.fm', `/api/v1/shops/${maskShop(shop)}/orders?page_number=${page}`)
  const j = parse(x.text)
  if (x.status !== 200 || !Array.isArray(j.data)) throw Object.assign(new Error(`POS ${x.status}`), { t: x.t })
  return { j, t: x.t }
}

/** Time of the last plan seen by this isolate: the rate limit when D1 takes no more writes today. */
let lastPlan = 0

/** The session id of a ten-minute window, as XXXX-XXXX: HMAC-SHA256 of the window with SYNC_KEY, so no state is kept. */
async function sidOf(env: Env, slot: number): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode('kiem:' + (env.SYNC_KEY || 'thn')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const h = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(String(slot))))].slice(0, 4)
    .map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase()
  return h.slice(0, 4) + '-' + h.slice(4)
}

export async function kiem(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.searchParams, step = p.get('step') ?? 'plan', now = Date.now(), read: Read = { n: 0 }
  const days = daysOf(p.get('range') ?? 'today', now), first = days[0], last = days[days.length - 1]
  const window = (d: string) => [dayStart(d), Math.min(dayStart(d) + 86400, Math.floor(now / 1000))]
  // Open to anyone, so rationed: a plan at most once a minute, and the other steps only with the id of a plan made in
  // the last ten minutes. The check needs no D1 write (D1 Free stops writes for the day once the cron lanes spend them):
  // the session id is signed with SYNC_KEY over its ten-minute window, and the last plan time is kept in D1 when a write
  // still goes through, else in this isolate.
  const st = async (k: string) => (await env.DB.prepare('SELECT value FROM state WHERE key = ?1').bind(k).first<{ value: string }>())?.value ?? ''
  const put = (k: string, v: string) => env.DB.prepare('INSERT INTO state (key, value) VALUES (?1, ?2) ON CONFLICT (key) DO UPDATE SET value = ?2').bind(k, v).run()
  const slot = Math.floor(now / 600e3)
  let sid = ''
  if (step === 'plan') {
    const last = Math.max(lastPlan, Number(await st('kiem:last').catch(() => '')) || 0)
    const wait = 60 - Math.floor((now - last) / 1000)
    if (wait > 0) return json({ error: 'busy', wait }, 429)
    lastPlan = now
    await put('kiem:last', String(now)).catch(() => null)
    sid = await sidOf(env, slot)
  } else {
    const s = p.get('sid') ?? ''
    if (!s || (s !== await sidOf(env, slot) && s !== await sidOf(env, slot - 1))) return json({ error: 'session' }, 403)
  }
  const teamNames = new Map((await kept(env, read, () => rows(env, read, "SELECT t.id, COALESCE(a.name, 'Team mới') name FROM team t LEFT JOIN alias a ON a.kind = 'team' AND a.id = t.id"),
    sn => { const al = aliasOf(sn); return rowsOf(sn, 'team').map(t => ({ id: t.id, name: al('team', t.id)?.name ?? 'Team mới' })) })).map(r => [r.id, r.name]))

  if (step === 'plan') {
    const [accs, sh] = await Promise.all([accounts(env, read), shops(env, read)]), acc = accs
    const c = newCtx(env)
    await rates(c, read)
    let cost: any[], sales: any[]
    try {
      cost = await rows(env, read, `SELECT platform, account_id, date, SUM(spend) s, SUM(spend_vnd) v, MAX(updated_at) at FROM cost_day WHERE date BETWEEN ?1 AND ?2 GROUP BY 1, 2, 3`, first, last)
      sales = await rows(env, read, `SELECT shop_id, date, COUNT(*) n, SUM(counted) k, SUM(CASE WHEN counted = 1 THEN value_vnd ELSE 0 END) v FROM pos_order WHERE date BETWEEN ?1 AND ?2 GROUP BY 1, 2`, first, last)
    } catch (e) {
      // D1 out of reads: cost per account and day from the last /api/live kept in KV, sales per shop and day from KV 'kiem'.
      const [lv, kk] = isD1Limit(e) ? await Promise.all([keptLive(env), keptKiem(env)]) : [null, null]
      if (!lv) throw e
      const L = JSON.parse(lv), team = new Map<string, string>((L.accounts ?? []).map((a: any) => [a.platform + ':' + a.account_id, a.team_uuid]))
      read.kept = L.synced_at || read.kept
      cost = (L.acc_days ?? []).filter((r: any[]) => r[1] >= first && r[1] <= last).map(([k, d, v, sp, at]: any[]) => {
        const i = k.indexOf(':'), acc = k.slice(i + 1), a = accs.find(x => x.platform === k.slice(0, i) && x.account_id === acc)
        return { platform: k.slice(0, i), account_id: acc, date: d, v, at: at ?? null, s: sp ?? (a ? v / vnd(c, team.get(k) ?? a.team_id, d, 1, a.currency) : v) }
      })
      sales = (kk?.shop_days ?? []).filter(r => r[1] >= first && r[1] <= last).map(([shop_id, date, n, k, v]) => ({ shop_id, date, n, k, v }))
    }
    const ck = new Map(cost.map(r => [`${r.platform}:${r.account_id}:${r.date}`, r]))
    return json({
      v: 2, sid, now: new Date(now).toISOString(), days, range: p.get('range') ?? 'today',
      accounts: acc.map(a => ({ team: teamNames.get(a.team_id) ?? 'Team mới', platform: a.platform, name: a.name, code: a.code, cur: a.currency,
        ref: a.platform === 'facebook' ? maskFb(a.account_id) : maskGg(a.account_id),
        rate: Object.fromEntries(days.map(d => [d, vnd(c, a.team_id, d, 1, a.currency)])),
        thn: Object.fromEntries(days.map(d => { const r = ck.get(`${a.platform}:${a.account_id}:${d}`); return [d, r ? [r.s, r.v, r.at] : [0, 0, null]] })) })),
      shops: sh.map(s => ({ team: teamNames.get(s.team_id) ?? 'Team mới', name: s.name, ref: maskShop(s.shop_id), read_to: Number(s.read_to) || 0,
        thn: Object.fromEntries(days.map(d => { const r = sales.find(x => x.shop_id === s.shop_id && x.date === d); return [d, r ? [r.n, r.k, r.v] : [0, 0, 0]] })) })),
      d1: read.n, ...(read.kept ? { kept: read.kept } : {}),
    })
  }

  if (step === 'ads') {
    // Accounts [i, i + n) of one platform, every day of the check in one call each.
    const platform = p.get('p') === 'google' ? 'google' : 'facebook', i = Number(p.get('i')) || 0, n = Math.min(20, Number(p.get('n')) || 20)
    const list = (await accounts(env, read)).filter(a => a.platform === platform).slice(i, i + n)
    const out: any[] = []
    if (platform === 'facebook') {
      const tokens = (await keysOf(env)).fb
      await Promise.all(list.map(async (a, j) => {
        const id = a.account_id.startsWith('act_') ? a.account_id : 'act_' + a.account_id
        let fail: any = { err: 'không có token', code: 'no_token' }
        for (const tk of tokens[a.team_id] ?? []) {
          const q = new URLSearchParams({ level: 'account', time_increment: '1', limit: '100', time_range: JSON.stringify({ since: first, until: last }), fields: 'spend,date_start,account_currency' })
          const x = await traced(`https://graph.facebook.com/v26.0/${id}/insights?${q}`, { headers: { authorization: `Bearer ${tk}` } }, 'graph.facebook.com', `/v26.0/${maskFb(a.account_id)}/insights`)
          const b = parse(x.text), data: any[] = Array.isArray(b.data) ? b.data : []
          if (x.status === 200) {
            out[j] = { t: x.t, live: Object.fromEntries(days.map(d => [d, Number(data.find(r => r.date_start === d)?.spend ?? 0)])),
              raw: Object.fromEntries(days.map(d => { const r = data.find(r2 => r2.date_start === d); return [d, r ? clip(JSON.stringify(r)) : '{"data":[]}'] })) }
            return
          }
          fail = { t: x.t, err: `Facebook ${x.status}${b?.error?.code ? ' mã ' + b.error.code : ''}`, code: 'http_' + x.status, raw: clip(noKeys(JSON.stringify(b?.error ? { error: { code: b.error.code, type: b.error.type, message: b.error.message } } : b))) }
        }
        out[j] = fail
      }))
    } else {
      const creds = (await keysOf(env)).google, c = newCtx(env)
      const tok = new Map<string, Promise<string>>()
      await Promise.all(list.map(async (a, j) => {
        const cr = credOf(creds, a.team_id)
        if (!cr) { out[j] = { err: 'chưa cấu hình', code: 'no_creds' }; return }
        try {
          if (!tok.has(a.team_id)) tok.set(a.team_id, accessToken(c, cr.key))
          const h: Record<string, string> = { authorization: `Bearer ${await tok.get(a.team_id)}`, 'login-customer-id': String(a.login || cr.mcc).replace(/-/g, ''), 'content-type': 'application/json' }
          if (cr.developer) h['developer-token'] = cr.developer
          const x = await traced(`https://googleads.googleapis.com/v26/customers/${a.account_id.replace(/-/g, '')}/googleAds:search`, { method: 'POST', headers: h,
            body: JSON.stringify({ query: `SELECT segments.date, metrics.cost_micros FROM customer WHERE segments.date BETWEEN '${first}' AND '${last}'` }) },
            'googleads.googleapis.com', `/v26/customers/${maskGg(a.account_id)}/googleAds:search`)
          const b = parse(x.text)
          if (x.status !== 200) { out[j] = { t: x.t, err: `Google ${x.status}`, code: 'http_' + x.status, raw: clip(noKeys(JSON.stringify(b?.error ? { error: { code: b.error.code, status: b.error.status, message: b.error.message } } : b))) }; return }
          const res: any[] = b.results ?? []
          out[j] = { t: x.t, live: Object.fromEntries(days.map(d => [d, res.filter(r => r.segments?.date === d).reduce((s, r) => s + Number(r.metrics?.costMicros ?? 0), 0) / 1e6])),
            raw: Object.fromEntries(days.map(d => { const r = res.find(r2 => r2.segments?.date === d); return [d, r ? clip(JSON.stringify({ segments: r.segments, metrics: r.metrics })) : '{"results":[]}'] })) }
        } catch (e) { out[j] = { err: noKeys(String((e as Error).message)).slice(0, 60), code: 'error' } }
      }))
    }
    return json({ platform, i, rows: out })
  }

  if (step === 'pos') {
    // One shop and one day, every page (page 1 says how many, the rest go side by side). tk / tv are THN's count
    // and value for that day, from the plan: when they differ from POS, the orders behind the gap are named too.
    const s = (await shops(env, read))[Number(p.get('s')) || 0], d = days.includes(p.get('d') ?? '') ? p.get('d')! : last
    const key = (await keysOf(env)).pos.find(k => String(k.shop_id) === String(s?.shop_id))?.api_key
    if (!s || !key) return json({ error: 'no shop' }, 404)
    const c = newCtx(env); await rates(c, read)
    const [a, b] = window(d), readTo = (Number(s.read_to) || 0) * 1000, trace: Trace[] = []
    let orders: any[] = []
    try {
      const one = await posGet(key, s.shop_id, a, b, 1); trace.push(one.t); orders = one.j.data
      const pages = Math.min(40, Number(one.j.total_pages) || 1)
      const rest = await Promise.all(Array.from({ length: pages - 1 }, (_, k) => posGet(key, s.shop_id, a, b, k + 2)))
      for (const r of rest) { trace.push(r.t); orders = orders.concat(r.j.data) }
    } catch (e: any) { return json({ err: String(e.message).slice(0, 40), code: 'pos_error', trace: e.t ? [...trace, e.t] : trace }) }
    const sum = { n: 0, k: 0, v: 0, n_old: 0, k_old: 0, v_old: 0, newer: 0, changed: 0 }
    const live = orders.map(o => {
      const cur = o.order_currency || s.currency, raw = amount(o), native = cur === 'THB' || cur === 'MYR' ? raw / 100 : raw
      const counted = Number(o.status) === 6 || !native ? 0 : 1, v = counted ? vnd(c, s.team_id, d, native, cur) : 0
      const ins = utcMs(String(o.inserted_at)), upd = utcMs(String(o.updated_at ?? o.inserted_at))
      sum.n++; sum.k += counted; sum.v += v
      if (ins > readTo) sum.newer++
      else { sum.n_old++; sum.k_old += counted; sum.v_old += v; if (upd > readTo) sum.changed++ }
      return { o, id: String(o.system_id ?? o.id), show: String(o.id), counted, v, ins, upd }
    })
    let diff: any[] = []
    const tk = Number(p.get('tk')), tv = Number(p.get('tv'))
    if (p.has('tk') && (Math.abs(sum.v_old - tv) >= 1000 || sum.k_old !== tk) && live.length) {
      const ids = live.map(o => o.id), have = new Map<string, any>()
      try {
        for (let x = 0; x < ids.length; x += 90)
          for (const r of await rows(env, read, `SELECT id, status, counted, value_vnd FROM pos_order WHERE id IN (${ids.slice(x, x + 90).map(() => '?').join(',')})`, ...ids.slice(x, x + 90))) have.set(r.id, r)
      } catch (e) {
        // D1 out of reads: which orders make the gap cannot be named until it opens again; the totals still compare.
        if (!isD1Limit(e)) throw e
        return json({ ...sum, pages: trace.length, trace, diff: [], no_diff: 'D1 hết lượt đọc hôm nay: chưa chỉ ra được từng đơn lệch', d1: read.n, kept: read.kept ?? (await snap(env))?.at })
      }
      diff = live.flatMap(o => {
        const t = have.get(o.id), thnV = t?.counted ? t.value_vnd : 0
        // Only what changes revenue: an order not counted on either side is no difference, whatever its status.
        if (Math.abs(thnV - o.v) <= 1) return []
        const code = o.ins > readTo ? 'newer' : !t ? 'missing' : o.upd > readTo ? 'changed' : 'drift'
        const why = { newer: 'mới sau lần đọc', missing: 'THN thiếu', changed: 'đổi trên POS sau lần đọc', drift: 'lệch' }[code]
        const src = { id: o.o.id, status: o.o.status, inserted_at: o.o.inserted_at, updated_at: o.o.updated_at, money_to_collect: o.o.money_to_collect, order_currency: o.o.order_currency }
        return [{ id: o.show, code, why, pos: o.counted ? o.v : 0, thn: thnV, raw: clip(JSON.stringify(src)),
          thn_row: t ? `pos_order{id=${o.show}} status=${t.status} counted=${t.counted} value_vnd=${Math.round(t.value_vnd)}` : `pos_order{id=${o.show}} -> không có dòng nào` }]
      }).slice(0, 20)
    }
    return json({ ...sum, pages: trace.length, trace, diff, d1: read.n, ...(read.kept ? { kept: read.kept } : {}) })
  }
  return json({ error: 'step' }, 400)
}
