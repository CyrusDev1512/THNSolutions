// Gói chuyển máy chủ (16/12/2026, người dùng: khi hết hạn mức thì tải được kho KV + Worker + hướng dẫn để Cline hoặc AI
// khác deploy lên Cloudflare). Everything here lives in KV, so it still answers when D1 is out of reads:
//   live    the last /api/live built (tick.ts publish → index.ts keepLive)
//   config  every setting table of D1 (Teams, people, aliases, accounts, shops, pages, sealed keys, rules) and the
//           cron state, refreshed with the old figures every 3 hours. No secret: keys in conn_key stay sealed with
//           SEAL_KEY (a Worker secret), FB_TOKENS / GOOGLE_CREDS / POS_KEYS / logins are Worker secrets, never in D1.
// Orders and costs are not in it: on a new account the crons read them again from POS, Facebook and Google.
import type { Env } from './index'

export const CONFIG_TABLES = ['team', 'person', 'fx', 'account', 'code_ref', 'code_fix', 'team_rate', 'pos_shop', 'alias', 'page', 'conn_key', 'conn_store'] as const

/** Reads the setting tables and the cron state (not the live:* pieces, those are `live`) into KV 'config'. */
export async function keepConfig(env: Env, now = new Date()) {
  const db = env.DB
  const res = await db.batch([...CONFIG_TABLES.map(t => db.prepare(`SELECT * FROM ${t}`)), db.prepare("SELECT key, value FROM state WHERE key NOT LIKE 'live:%'")])
  const tables: Record<string, unknown[]> = {}
  CONFIG_TABLES.forEach((t, i) => { tables[t] = res[i].results })
  tables.state = res[CONFIG_TABLES.length].results
  await env.LIVE.put('config', JSON.stringify({ v: 1, at: now.toISOString(), tables }))
}

/** GET /api/handoff (behind the sign-in): one JSON file with both KV pieces, as a download. */
export async function handoff(env: Env, url: URL, now = new Date()) {
  const [live, config] = await Promise.all([env.LIVE.get('live'), env.LIVE.get('config')])
  const stamp = new Date(now.getTime() + 7 * 3600e3).toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-')
  const body = `{"kind":"thn-handoff","v":1,"made_at":${JSON.stringify(now.toISOString())},"from":${JSON.stringify(url.origin)},` +
    `"guide":"Doc HANDOFF.md trong thn-worker.zip (${url.origin}/handoff/thn-worker.zip)","live":${live ?? 'null'},"config":${config ?? 'null'}}`
  return new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'content-disposition': `attachment; filename="thn-handoff-${stamp}.json"` } })
}
