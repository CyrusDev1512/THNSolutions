// Keys added on Cấu hình kết nối (token, Google MCC, POS key, Webcake/LadiPage API key) are kept in D1 table conn_key,
// sealed with AES-GCM: the opening key is the Worker secret SEAL_KEY (never in D1, the page or Git), so D1 alone holds
// nothing usable. The crons read the keys of the Worker secrets (FB_TOKENS, GOOGLE_CREDS, POS_KEYS) together with these.
// A key of the secrets is "removed" with a row that only says off = 1; the secret itself stays as it is.
import type { Env } from './index'
import { orSnap, rowsOf } from './snapshot'

export type Creds = Record<string, { mcc: string; key: any; developer?: string }>
export type PosKey = { team_id: string; shop_id: string; api_key: string }
export type Keys = { fb: Record<string, string[]>; google: Creds; pos: PosKey[] }
export type KeyRow = { team_id: string; platform: string; name: string; sealed: string | null; plain: string | null; mask: string; sees: number | null; exp: string | null; off: number }

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)))
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0))
let aes: Promise<CryptoKey> | null = null
const aesOf = (env: Env) => {
  if (!env.SEAL_KEY) throw new Error('Chưa đặt SEAL_KEY')
  return aes ??= crypto.subtle.importKey('raw', unb64(env.SEAL_KEY), 'AES-GCM', false, ['encrypt', 'decrypt'])
}
/** "iv.ciphertext", both base64. */
export async function seal(env: Env, text: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aesOf(env), new TextEncoder().encode(text)))
}
export async function unseal(env: Env, sealed: string) {
  const [iv, data] = sealed.split('.')
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await aesOf(env), unb64(data)))
}
export const tail = (s: string) => s.slice(-4)

/** Names of the keys held in the Worker secrets, in the order the crons use them. */
export function secretNames(env: Env) {
  const fb: Record<string, string[]> = JSON.parse(env.FB_TOKENS || '{}'), g: Creds = JSON.parse(env.GOOGLE_CREDS || '{}'), pos: PosKey[] = JSON.parse(env.POS_KEYS || '[]')
  const out: { team_id: string; platform: string; name: string; mask: string; plain: number; value: string | null }[] = []
  for (const [t, list] of Object.entries(fb)) list.forEach((v, i) => out.push({ team_id: t, platform: 'facebook', name: `Token ${i + 1}`, mask: tail(v), plain: 0, value: v }))
  for (const [t, c] of Object.entries(g)) {
    if (c.mcc) out.push({ team_id: t, platform: 'google', name: 'MCC', mask: String(c.mcc), plain: 1, value: null })
    const k = typeof c.key === 'string' ? g[c.key]?.key : c.key
    if (k) out.push({ team_id: t, platform: 'google', name: 'Khóa 1', mask: tail(String(k.private_key_id ?? '')), plain: 0, value: null })
  }
  const seen = new Map<string, number>()
  for (const p of pos) {
    const n = (seen.get(p.team_id) ?? 0) + 1; seen.set(p.team_id, n)
    out.push({ team_id: p.team_id, platform: 'pos', name: `Khóa ${n}`, mask: tail(p.api_key), plain: 0, value: p.shop_id })
  }
  return { fb, g, pos, out }
}

export async function keyRows(env: Env): Promise<KeyRow[]> {
  return orSnap(env, async () => (await env.DB.prepare('SELECT team_id, platform, name, sealed, plain, mask, sees, exp, off FROM conn_key').all<KeyRow>()).results,
    sn => rowsOf(sn, 'conn_key').map(r => ({ ...r, off: Number(r.off) || 0 })))
}

let cache: { at: number; keys: Keys } | null = null
/** The keys the crons use: the Worker secrets, less those switched off, plus the sealed ones of D1. Kept a minute. */
export async function keysOf(env: Env, fresh = false): Promise<Keys> {
  if (!fresh && cache && Date.now() - cache.at < 60e3) return cache.keys
  const { fb, g, pos } = secretNames(env), rows = await keyRows(env)
  const off = new Set(rows.filter(r => r.off).map(r => `${r.team_id}|${r.platform}|${r.name}`))
  const out: Keys = { fb: {}, google: {}, pos: [] }
  for (const [t, list] of Object.entries(fb)) out.fb[t] = list.filter((_, i) => !off.has(`${t}|facebook|Token ${i + 1}`))
  const anyKey = Object.values(g).find(c => typeof c.key === 'object')?.key
  for (const [t, c] of Object.entries(g)) out.google[t] = { ...c, key: typeof c.key === 'string' ? g[c.key]?.key : c.key }
  const n = new Map<string, number>()
  for (const p of pos) { const k = (n.get(p.team_id) ?? 0) + 1; n.set(p.team_id, k); if (!off.has(`${p.team_id}|pos|Khóa ${k}`)) out.pos.push(p) }
  for (const r of rows) {
    if (r.off) continue
    if (r.platform === 'google' && r.plain) out.google[r.team_id] = { ...(out.google[r.team_id] ?? { key: anyKey }), mcc: r.plain }
    if (!r.sealed) continue
    const v = await unseal(env, r.sealed).catch(() => '')
    if (!v) continue
    if (r.platform === 'facebook') (out.fb[r.team_id] ??= []).push(v)
    if (r.platform === 'pos') for (const s of JSON.parse(r.plain || '[]') as { id: string }[]) out.pos.push({ team_id: r.team_id, shop_id: String(s.id), api_key: v })
  }
  for (const [t, c] of Object.entries(out.google)) if (!c.key) out.google[t] = { ...c, key: anyKey }
  cache = { at: Date.now(), keys: out }
  return out
}
export const dropCache = () => { cache = null }
