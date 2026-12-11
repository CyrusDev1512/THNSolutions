// Facebook Ads, read-only: act_<id>/insights at campaign level, one row per campaign and day (Graph v26.0).
// Same call as the CRM's facebook-reader. Token in the Authorization header; never in the URL.
import type { CostRow } from './cost'
import { get, sleep, type Ctx } from './util'

const VERSION = 'v26.0'
const RATE_CODES = new Set([4, 17, 32, 613, 80004])

async function graph(c: Ctx, token: string, path: string, params: Record<string, string>, attempt = 0): Promise<any> {
  const r = await get(c, `https://graph.facebook.com/${VERSION}/${path}?${new URLSearchParams(params)}`, { headers: { authorization: `Bearer ${token}` }, redirect: 'manual' })
  const body: any = await r.json().catch(() => ({}))
  const usage = Math.max(0, ...[r.headers.get('x-app-usage'), r.headers.get('x-ad-account-usage')].map(h => { try { const u = JSON.parse(h ?? '{}'); return Math.max(u.call_count ?? 0, u.total_cputime ?? 0, u.total_time ?? 0, u.acc_id_util_pct ?? 0) } catch { return 0 } }))
  if (r.ok) { if (usage >= 75) await sleep(usage >= 90 ? 30000 : 10000); return body }
  const code = body?.error?.code
  if (r.status === 429 || RATE_CODES.has(code)) throw new Error(`rate_limit (${code ?? r.status})`)
  if ((r.status >= 500 || body?.error?.is_transient) && attempt < 1) { await sleep(2000); return graph(c, token, path, params, attempt + 1) }
  throw new Error(`facebook ${r.status} ${code ?? ''} ${String(body?.error?.message ?? '').slice(0, 120)}`)
}

/** Spend of one account for [from, to]. Token 1…N: the account counts as long as one token can read it. */
export async function fbRows(c: Ctx, tokens: string[], a: { account_id: string; currency: string }, from: string, to: string): Promise<CostRow[]> {
  let lastErr = 'no token'
  for (const token of tokens) {
    try {
      const out: CostRow[] = []
      let params: Record<string, string> = { level: 'campaign', time_increment: '1', time_range: JSON.stringify({ since: from, until: to }), limit: '500', fields: 'account_id,campaign_id,campaign_name,date_start,spend,account_currency' }
      for (let page = 0; page < 10; page++) {
        const res = await graph(c, token, `${a.account_id.startsWith('act_') ? a.account_id : 'act_' + a.account_id}/insights`, params)
        for (const x of res.data ?? []) out.push({ date: x.date_start, campaign_id: String(x.campaign_id), name: x.campaign_name ?? '', spend: Number(x.spend) || 0, cur: x.account_currency || a.currency || 'USD' })
        const after = res?.paging?.cursors?.after
        if (!res?.paging?.next || !after) break
        params = { ...params, after }
      }
      return out
    } catch (e) { lastErr = String((e as Error).message) }
  }
  throw new Error(lastErr)
}
