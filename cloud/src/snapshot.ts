// What the Worker keeps outside D1 (Workers KV, binding LIVE), and the one way every request reads through it
// (16/12/2026, người dùng: hết lượt D1 thì mọi màn, link page thật và Đối chiếu nguồn vẫn chạy bằng dữ liệu cũ nhất).
//   live    the last /api/live built (every publish, 10 minutes)
//   kiem    sales per POS shop and day (every publish): what Đối chiếu nguồn sets against POS
//   config  every setting table and the cron state (the handoff pack); 'snap' the same, slimmed, for the fallbacks (when the old days are rebuilt, every 3 hours, and after an edit on
//           Cấu hình kết nối or Tự động). No secret: keys in conn_key stay sealed with SEAL_KEY (a Worker secret);
//           tokens, POS keys and logins are Worker secrets, never in D1.
// A read goes to D1 first; only when D1 refuses for the day (fail.ts isD1Limit) does it fall back to these copies.
// KV Free: 1,000 writes and 100,000 reads a day; publish writes twice per run (288 a day).
import type { Env } from './index'
import { isD1Limit } from './fail'

export const CONFIG_TABLES = ['team', 'person', 'fx', 'account', 'code_ref', 'code_fix', 'team_rate', 'pos_shop', 'alias', 'page', 'conn_key', 'conn_store'] as const
/** What reading through the copies needs: D1 and, when bound, the KV namespace. */
type Store = { DB: D1Database; LIVE?: KVNamespace }
export type Snap = { v: number; at: string; tables: Record<string, any[]> }

/** Reads the setting tables and the cron state (not the live:* pieces, those are `live`) into KV 'config'. */
export async function keepConfig(env: Env, now = new Date()) {
  const db = env.DB
  const res = await db.batch([...CONFIG_TABLES.map(t => db.prepare(`SELECT * FROM ${t}`)), db.prepare("SELECT key, value FROM state WHERE key NOT LIKE 'live:%'")])
  const tables: Record<string, unknown[]> = {}
  CONFIG_TABLES.forEach((t, i) => { tables[t] = res[i].results })
  tables.state = res[CONFIG_TABLES.length].results
  const at = now.toISOString()
  // 'snap' is what requests read when D1 is out: the same tables without what no fallback needs (a page's full link
  // with its query string, name and last order; settings other than Tự động's), a third of the size to parse.
  const slim = { ...tables,
    page: (tables.page as any[]).map(g => ({ page_id: g.page_id, team_id: g.team_id, person_id: g.person_id, platform: g.platform, enabled: g.enabled,
      key: g.key || String(g.location ?? '').replace(/^https?:\/\//, '') })),
    conn_store: (tables.conn_store as any[]).filter(x => x.kind === 'notify') }
  await Promise.all([env.LIVE.put('config', JSON.stringify({ v: 1, at, tables })), env.LIVE.put('snap', JSON.stringify({ v: 1, at, tables: slim }))])
  memo.delete('snap')
}

/** After a publish: the /api/live text and the sales per shop and day, both just built. */
export async function keepLive(env: Env, live: string) {
  const r = (await env.DB.prepare("SELECT key, value FROM state WHERE key IN ('live:shop_old', 'live:shop_mid', 'live:shop_new', 'live:at')").all<{ key: string; value: string }>()).results
  const m = new Map(r.map(x => [x.key.slice(5), x.value]))
  const shops = ['shop_old', 'shop_mid', 'shop_new'].flatMap(k => JSON.parse(m.get(k) ?? '[]'))
  await Promise.all([env.LIVE.put('live', live), env.LIVE.put('kiem', JSON.stringify({ at: m.get('at') ?? '', shop_days: shops }))])
}

// Each isolate keeps what it read from KV a minute (KV itself may lag up to a minute between places anyway).
const memo = new Map<string, { at: number; v: any }>()
async function kv<T>(env: Store, key: string, parse: (s: string) => T): Promise<T | null> {
  const hit = memo.get(key)
  if (hit && Date.now() - hit.at < 60e3) return hit.v
  const s = env.LIVE ? await env.LIVE.get(key).catch(() => null) : null
  const v = s ? parse(s) : null
  memo.set(key, { at: Date.now(), v })
  return v
}
export const snap = (env: Store) => kv<Snap>(env, 'snap', JSON.parse)
export const keptLive = (env: Env) => kv<string>(env, 'live', s => s)
export const keptKiem = (env: Env) => kv<{ at: string; shop_days: [string, string, number, number, number][] }>(env, 'kiem', JSON.parse)

/** D1 first; when D1 is out of reads for the day, the same answer built from the KV copies. Any other error stays. */
export async function orSnap<T>(env: Store, d1: () => Promise<T>, fromSnap: (s: Snap) => T | Promise<T>): Promise<T> {
  try { return await d1() } catch (e) {
    if (!isD1Limit(e)) throw e
    const s = await snap(env)
    if (!s) throw e
    return fromSnap(s)
  }
}
/** Rows of one table of the copy. */
export const rowsOf = (s: Snap, table: string): any[] => s.tables[table] ?? []
/** One alias of the copy ({ name, code, extra }) by kind and id. */
export function aliasOf(s: Snap) {
  const by = new Map(rowsOf(s, 'alias').map(a => [a.kind + '|' + a.id, a]))
  return (kind: string, id: string) => by.get(kind + '|' + id) as { name: string; code: string; extra: string } | undefined
}
export const stateOf = (s: Snap, key: string): string | undefined => rowsOf(s, 'state').find(r => r.key === key)?.value
