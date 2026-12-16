// Shared by the three lanes. Everything here is sized for the Workers Free plan: one invocation gets 50 subrequests
// (fetch and D1 calls together) and 10 ms of CPU, so each lane does one small slice per cron tick.
import type { Env } from './index'
import type { Refs } from './attrib'
import { orSnap, rowsOf } from './snapshot'

export const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
/** Date in Asia/Ho_Chi_Minh. */
export const ymd = (d: Date) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10)

/** One invocation: counts its subrequests and holds what every slice needs (codes and rates), loaded in one D1 call. */
export type Ctx = { env: Env; used: number; now: string; refs: Map<string, Refs>; rates: Map<string, { month: string; rate: number; usd: number }[]> }
export const newCtx = (env: Env): Ctx => ({ env, used: 0, now: new Date().toISOString(), refs: new Map(), rates: new Map() })

export function get(c: Ctx, url: string, init?: RequestInit) { c.used++; return fetch(url, init) }
/** Several selects in one D1 call. */
export async function all(c: Ctx, stmts: D1PreparedStatement[]): Promise<any[][]> { c.used++; return (await c.env.DB.batch(stmts)).map(r => r.results as any[]) }
/** Writes in chunks of 80 statements (one D1 call each). */
export async function write(c: Ctx, stmts: D1PreparedStatement[]) {
  for (let i = 0; i < stmts.length; i += 80) { c.used++; await c.env.DB.batch(stmts.slice(i, i + 80)) }
}
export const setState = (c: Ctx, key: string, value: string) => c.env.DB.prepare('INSERT OR REPLACE INTO state VALUES (?, ?)').bind(key, value)
export const logStmt = (c: Ctx, source: string, target: string, rows: number, ok: boolean, note = '') =>
  c.env.DB.prepare('INSERT INTO sync_log VALUES (?, ?, ?, ?, ?, ?)').bind(c.now, source, target, rows, ok ? 1 : 0, note.slice(0, 300))

/** Codes and rates of every Team, plus the lane's own selects, in one D1 call. Returns the results of `extra`. */
export async function load(c: Ctx, extra: D1PreparedStatement[]): Promise<any[][]> {
  const db = c.env.DB
  // D1 out of reads: codes and rates from the KV copy (snapshot.ts); a lane's own selects can only come from D1.
  const [codes, fixes, rs, ...rest] = await orSnap(c.env, () => all(c, [
    db.prepare('SELECT team_id, code, person_id FROM code_ref'),
    db.prepare('SELECT team_id, wrong, "right" r FROM code_fix'),
    db.prepare('SELECT team_id, month, rate, usd_rate FROM team_rate ORDER BY month'),
    ...extra,
  ]), sn => { if (extra.length) throw new Error('D1 limit: exceeded'); return [rowsOf(sn, 'code_ref'), rowsOf(sn, 'code_fix').map(x => ({ ...x, r: x.right })), [...rowsOf(sn, 'team_rate')].sort((a, b) => a.month < b.month ? -1 : 1)] })
  const ref = (t: string) => { let r = c.refs.get(t); if (!r) c.refs.set(t, r = { codes: new Map(), fixes: new Map() }); return r }
  for (const x of codes) ref(x.team_id).codes.set(String(x.code).toUpperCase(), x.person_id)
  for (const x of fixes) ref(x.team_id).fixes.set(String(x.wrong).toUpperCase(), String(x.r).toUpperCase())
  for (const x of rs) { const l = c.rates.get(x.team_id) ?? []; l.push({ month: x.month, rate: x.rate, usd: x.usd_rate }); c.rates.set(x.team_id, l) }
  return rest
}
export const refsOf = (c: Ctx, team: string): Refs => c.refs.get(team) ?? { codes: new Map(), fixes: new Map() }

/** VND value of an amount for a Team and day: the Team's rate of the latest month at or before it (else its earliest). */
export function vnd(c: Ctx, team: string, date: string, amount: number, currency: string) {
  if (currency === 'VND') return amount
  const list = c.rates.get(team) ?? [], month = date.slice(0, 7)
  let r = list[0]
  for (const x of list) if (x.month <= month) r = x
  return currency === 'USD' ? amount * (r?.usd || 26000) : amount * (r?.rate || 1)
}
