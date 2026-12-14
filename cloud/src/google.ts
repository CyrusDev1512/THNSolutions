// Google Ads, read-only: service-account JWT -> access token, then googleAds:search (v26) per account, cost per
// campaign and day. login-customer-id is the account's own MCC. Same calls as the CRM's google-ads-reader.
import type { CostRow } from './cost'
import { get, sleep, type Ctx } from './util'

const API = 'https://googleads.googleapis.com/v26'
const b64url = (b: ArrayBuffer | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

/** One Team's Google settings from GOOGLE_CREDS. `key` may name another Team (its id) instead of repeating that Team's
 * key, so Teams sharing a service account stay under the 5 KB a Worker secret may hold. */
export function credOf(creds: Record<string, { mcc: string; key: any; developer?: string }>, team: string) {
  const cr = creds[team]
  return cr && typeof cr.key === 'string' && creds[cr.key] ? { ...cr, key: creds[cr.key].key } : cr
}

export async function accessToken(c: Ctx, key: any): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: key.private_key_id }))
  const claim = b64url(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/adwords', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }))
  const pem = String(key.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')
  const der = Uint8Array.from(atob(pem), ch => ch.charCodeAt(0))
  const k = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', k, new TextEncoder().encode(`${head}.${claim}`))
  const r = await get(c, 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${b64url(sig)}` }) })
  const j: any = await r.json()
  if (!j.access_token) throw new Error(`google token ${r.status} ${String(j.error ?? '').slice(0, 80)}`)
  return j.access_token
}

/** Spend of one account for [from, to]; days with no spend are left out. */
export async function gaRows(c: Ctx, token: string, login: string, a: { account_id: string; currency: string }, from: string, to: string, developer?: string): Promise<CostRow[]> {
  const query = `SELECT campaign.id, campaign.name, segments.date, metrics.cost_micros FROM campaign WHERE segments.date BETWEEN '${from}' AND '${to}'`
  const out: CostRow[] = []; let pageToken: string | undefined
  for (let page = 0; page < 10; page++) {
    let r: Response | null = null
    for (let attempt = 0; attempt < 2; attempt++) {
      const headers: Record<string, string> = { authorization: `Bearer ${token}`, 'login-customer-id': login.replace(/-/g, ''), 'content-type': 'application/json' }
      if (developer) headers['developer-token'] = developer
      r = await get(c, `${API}/customers/${a.account_id.replace(/-/g, '')}/googleAds:search`, { method: 'POST', headers, body: JSON.stringify(pageToken ? { query, pageToken } : { query }) })
      if (r.status !== 429 && r.status < 500) break
      await sleep(Math.min(20, Number(r.headers.get('retry-after')) || 2) * 1000)
    }
    const j: any = await r!.json().catch(() => ({}))
    if (!r!.ok) throw new Error(`google ${r!.status} ${JSON.stringify(j?.error?.details?.[0]?.errors?.[0]?.errorCode ?? j?.error?.status ?? '').slice(0, 120)}`)
    for (const x of j.results ?? []) {
      const spend = Number(x.metrics?.costMicros ?? 0) / 1e6
      if (spend) out.push({ date: x.segments?.date, campaign_id: String(x.campaign?.id ?? ''), name: x.campaign?.name ?? '', spend, cur: a.currency })
    }
    if (!j.nextPageToken) break
    pageToken = j.nextPageToken
  }
  return out
}
