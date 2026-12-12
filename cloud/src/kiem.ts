// /api/kiem: proof for a demo video that the numbers are real. The Worker asks Facebook, Google and POS Pancake
// right now (GET only) and returns them next to what D1 holds, per Team, for yesterday and today. Called by
// public/kiem.ps1 on any machine: the keys never leave the Worker, and only alias names go out.
// Small steps keep each request inside the Free plan (≤ ~25 subrequests, a few ms of CPU); D1 reads go by date.
import type { Env } from './index'
import { accessToken } from './google'
import { newCtx, vnd, type Ctx } from './util'

const POS = 'https://pos.pages.fm/api/v1/'
const PAGE = 300
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
const vnDay = (ms = Date.now()) => new Date(ms + 7 * 3600e3).toISOString().slice(0, 10)
const dayStart = (d: string) => Date.parse(d + 'T00:00:00+07:00') / 1000
const utcMs = (s: string) => Date.parse(/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : s + 'Z')
const amount = (o: any) => { for (const k of ['money_to_collect', 'total_price_after_sub_discount', 'cod']) if (typeof o[k] === 'number' && o[k] > 0) return o[k]; return 0 }

type Acc = { platform: string; account_id: string; team_id: string; currency: string; login: string | null; name: string; code: string }
async function rows<T = any>(env: Env, sql: string, ...b: unknown[]) { return (await env.DB.prepare(sql).bind(...b).all<T>()).results }
const accounts = (env: Env) => rows<Acc>(env, `SELECT a.platform, a.account_id, a.team_id, a.currency, a.login, COALESCE(x.name, 'Tài khoản mới') name, COALESCE(x.code, '') code
  FROM account a LEFT JOIN alias x ON x.kind = 'account' AND x.id = a.platform || ':' || a.account_id ORDER BY a.platform, a.account_id`)
const shops = (env: Env) => rows(env, `SELECT s.shop_id, s.team_id, s.currency, COALESCE(x.name, 'Shop') name, (SELECT value FROM state WHERE key = 'pos:' || s.shop_id) read_to
  FROM pos_shop s LEFT JOIN alias x ON x.kind = 'shop' AND x.id = s.shop_id ORDER BY s.shop_id`)
async function rates(c: Ctx) {
  for (const x of await rows(c.env, 'SELECT team_id, month, rate, usd_rate FROM team_rate ORDER BY month')) {
    const l = c.rates.get(x.team_id) ?? []; l.push({ month: x.month, rate: x.rate, usd: x.usd_rate }); c.rates.set(x.team_id, l)
  }
}

/** One GET of a shop's orders created in [start, end) (unix seconds). */
async function posGet(key: string, shop: string, start: number, end: number, page: number, size: number) {
  const q = new URLSearchParams({ api_key: key, page_number: String(page), page_size: String(size), updateStatus: 'inserted_at', startDateTime: String(start), endDateTime: String(end) })
  for (const f of size === 1 ? ['id'] : ['id', 'system_id', 'inserted_at', 'updated_at', 'status', 'money_to_collect', 'total_price_after_sub_discount', 'cod', 'order_currency']) q.append('fields[]', f)
  const r = await fetch(`${POS}shops/${shop}/orders?${q}`)
  const j: any = await r.json().catch(() => ({}))
  if (!r.ok || !Array.isArray(j.data)) throw new Error(`POS ${r.status}`)
  return j
}

export async function kiem(req: Request, env: Env, url: URL): Promise<Response> {
  const p = url.searchParams, step = p.get('step') ?? 'plan', now = Date.now()
  const today = vnDay(now), days = [vnDay(now - 86400e3), today]
  const window = (d: string) => [dayStart(d), Math.min(dayStart(d) + 86400, Math.floor(now / 1000))]
  const teamNames = new Map((await rows(env, "SELECT t.id, COALESCE(a.name, 'Team mới') name FROM team t LEFT JOIN alias a ON a.kind = 'team' AND a.id = t.id")).map(r => [r.id, r.name]))

  if (step === 'plan') {
    const [acc, sh] = await Promise.all([accounts(env), shops(env)])
    const cost = await rows(env, `SELECT platform, account_id, date, SUM(spend) s, SUM(spend_vnd) v, MAX(updated_at) at FROM cost_day WHERE date IN (?1, ?2) GROUP BY 1, 2, 3`, ...days)
    const sales = await rows(env, `SELECT shop_id, date, COUNT(*) n, SUM(counted) k, SUM(CASE WHEN counted = 1 THEN value_vnd ELSE 0 END) v FROM pos_order WHERE date IN (?1, ?2) GROUP BY 1, 2`, ...days)
    const keys: any[] = JSON.parse(env.POS_KEYS || '[]')
    const ck = new Map(cost.map(r => [`${r.platform}:${r.account_id}:${r.date}`, r])), c = newCtx(env)
    await rates(c)
    return json({
      now: new Date(now).toISOString(), days, page: PAGE,
      accounts: acc.map(a => ({ team: teamNames.get(a.team_id) ?? 'Team mới', platform: a.platform, name: a.name, code: a.code, cur: a.currency,
        rate: Object.fromEntries(days.map(d => [d, vnd(c, a.team_id, d, 1, a.currency)])),
        thn: Object.fromEntries(days.map(d => { const r = ck.get(`${a.platform}:${a.account_id}:${d}`); return [d, r ? [r.s, r.v, r.at] : [0, 0, null]] })) })),
      shops: await Promise.all(sh.map(async s => {
        const key = keys.find(k => String(k.shop_id) === String(s.shop_id))?.api_key
        const pages = Object.fromEntries(await Promise.all(days.map(async d => {
          if (!key) return [d, 0]
          try { const [a, b] = window(d); return [d, Math.ceil((await posGet(key, s.shop_id, a, b, 1, 1)).total_entries / PAGE)] } catch { return [d, -1] }
        })))
        return { team: teamNames.get(s.team_id) ?? 'Team mới', name: s.name, read_to: Number(s.read_to) || 0, pages,
          thn: Object.fromEntries(days.map(d => { const r = sales.find(x => x.shop_id === s.shop_id && x.date === d); return [d, r ? [r.n, r.k, r.v] : [0, 0, 0]] })) }
      })),
    })
  }

  if (step === 'ads') {
    // Accounts [i, i + n) of one platform, both days in one call each.
    const platform = p.get('p') === 'google' ? 'google' : 'facebook', i = Number(p.get('i')) || 0, n = Math.min(20, Number(p.get('n')) || 20)
    const list = (await accounts(env)).filter(a => a.platform === platform).slice(i, i + n)
    const out: any[] = []
    if (platform === 'facebook') {
      const tokens: Record<string, string[]> = JSON.parse(env.FB_TOKENS || '{}')
      await Promise.all(list.map(async (a, j) => {
        let err = 'không có token'
        for (const t of tokens[a.team_id] ?? []) {
          const q = new URLSearchParams({ level: 'account', time_increment: '1', time_range: JSON.stringify({ since: days[0], until: days[1] }), fields: 'spend,date_start' })
          const r = await fetch(`https://graph.facebook.com/v26.0/${a.account_id.startsWith('act_') ? a.account_id : 'act_' + a.account_id}/insights?${q}`, { headers: { authorization: `Bearer ${t}` } })
          const b: any = await r.json().catch(() => ({}))
          if (r.ok) { out[j] = { live: Object.fromEntries(days.map(d => [d, Number((b.data ?? []).find((x: any) => x.date_start === d)?.spend ?? 0)])) }; return }
          err = `Facebook ${r.status}${b?.error?.code ? ' mã ' + b.error.code : ''}`
        }
        out[j] = { err }
      }))
    } else {
      const creds: Record<string, { mcc: string; key: any; developer?: string }> = JSON.parse(env.GOOGLE_CREDS || '{}'), c = newCtx(env)
      const tok = new Map<string, Promise<string>>()
      await Promise.all(list.map(async (a, j) => {
        const cr = creds[a.team_id]
        if (!cr) { out[j] = { err: 'chưa cấu hình' }; return }
        try {
          if (!tok.has(a.team_id)) tok.set(a.team_id, accessToken(c, cr.key))
          const h: Record<string, string> = { authorization: `Bearer ${await tok.get(a.team_id)}`, 'login-customer-id': String(a.login || cr.mcc).replace(/-/g, ''), 'content-type': 'application/json' }
          if (cr.developer) h['developer-token'] = cr.developer
          const r = await fetch(`https://googleads.googleapis.com/v26/customers/${a.account_id.replace(/-/g, '')}/googleAds:search`, { method: 'POST', headers: h,
            body: JSON.stringify({ query: `SELECT segments.date, metrics.cost_micros FROM customer WHERE segments.date BETWEEN '${days[0]}' AND '${days[1]}'` }) })
          const b: any = await r.json().catch(() => ({}))
          if (!r.ok) { out[j] = { err: `Google ${r.status}` }; return }
          out[j] = { live: Object.fromEntries(days.map(d => [d, (b.results ?? []).filter((x: any) => x.segments?.date === d).reduce((s: number, x: any) => s + Number(x.metrics?.costMicros ?? 0), 0) / 1e6])) }
        } catch (e) { out[j] = { err: String((e as Error).message).slice(0, 40).replace(/[A-Za-z0-9_-]{24,}/g, '…') } }
      }))
    }
    return json({ platform, i, rows: out })
  }

  if (step === 'pos') {
    // One page of one shop and day; with diff=1 also the orders whose THN copy differs (looked up by id).
    const s = (await shops(env))[Number(p.get('s')) || 0], d = days.includes(p.get('d') ?? '') ? p.get('d')! : today, page = Math.max(1, Number(p.get('page')) || 1)
    const key = (JSON.parse(env.POS_KEYS || '[]') as any[]).find(k => String(k.shop_id) === String(s?.shop_id))?.api_key
    if (!s || !key) return json({ error: 'no shop' }, 404)
    const c = newCtx(env); await rates(c)
    const [a, b] = window(d), j = await posGet(key, s.shop_id, a, b, page, PAGE), readTo = (Number(s.read_to) || 0) * 1000
    const sum = { n: 0, k: 0, v: 0, n_old: 0, k_old: 0, v_old: 0, newer: 0, changed: 0 }
    const live = (j.data as any[]).map(o => {
      const cur = o.order_currency || s.currency, raw = amount(o), native = cur === 'THB' || cur === 'MYR' ? raw / 100 : raw
      const counted = Number(o.status) === 6 || !native ? 0 : 1, v = counted ? vnd(c, s.team_id, d, native, cur) : 0
      const ins = utcMs(String(o.inserted_at)), upd = utcMs(String(o.updated_at ?? o.inserted_at))
      sum.n++; sum.k += counted; sum.v += v
      if (ins > readTo) sum.newer++
      else { sum.n_old++; sum.k_old += counted; sum.v_old += v; if (upd > readTo) sum.changed++ }
      return { id: String(o.system_id ?? o.id), show: String(o.id), status: String(o.status ?? ''), counted, v, ins, upd }
    })
    let diff: any[] | undefined
    if (p.get('diff') === '1' && live.length) {
      const ids = live.map(o => o.id), have = new Map<string, any>()
      for (let x = 0; x < ids.length; x += 90)
        for (const r of await rows(env, `SELECT id, status, counted, value_vnd FROM pos_order WHERE id IN (${ids.slice(x, x + 90).map(() => '?').join(',')})`, ...ids.slice(x, x + 90))) have.set(r.id, r)
      diff = live.flatMap(o => {
        const t = have.get(o.id)
        // Only what changes revenue: an order not counted on either side is no difference, whatever its status.
        const thnV = t?.counted ? t.value_vnd : 0
        const why = Math.abs(thnV - o.v) <= 1 ? '' : o.ins > readTo ? 'mới sau lần đọc' : !t ? 'THN thiếu' : o.upd > readTo ? 'đổi trên POS sau lần đọc' : 'lệch'
        return why ? [{ id: o.show, why, pos: o.counted ? o.v : 0, thn: t?.counted ? t.value_vnd : 0 }] : []
      })
    }
    return json({ ...sum, diff })
  }
  return json({ error: 'step' }, 400)
}
