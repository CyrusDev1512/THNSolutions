// Read-only calls to Pancake POS (https://pos.pages.fm/api/v1). GET only: this file never writes to POS.
//
// The account key travels as the `api_key` query parameter (POS's documented way), so a URL is never logged.
// Keys live in POS_KEYS_DIR, one private file per connected shop.
import { randomBytes } from 'node:crypto'
import { chmod, mkdir, open, readFile, rename, unlink } from 'node:fs/promises'
import { join } from 'node:path'

export const BASE = 'https://pos.pages.fm/api/v1/'
export const KEY = /^[A-Za-z0-9_\-]{20,200}$/
export const SHOP = /^\d{1,20}$/
export const MINOR_UNITS: Record<string, number> = { THB: 100, MYR: 100 }
const MAX_BYTES = 8_000_000

/** A POS answer that cannot be used; the code is shown, never the URL (it carries the key). */
export class SyncError extends Error {
  constructor(code: string) { super(code); this.name = 'SyncError' }
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export function key_path(id: string): string {
  if (!ID.test(id)) throw new Error('badly formed id')
  return join(process.env.POS_KEYS_DIR ?? 'data/keys', `${id.toLowerCase()}.json`)
}

export async function save_key(id: string, key: string): Promise<void> {
  const path = key_path(id), folder = join(path, '..')
  await mkdir(folder, { recursive: true })
  const temporary = join(folder, '.key-' + randomBytes(6).toString('hex'))
  try {
    const f = await open(temporary, 'wx', 0o600)
    try { await f.writeFile(JSON.stringify({ key }), 'utf8'); await f.sync() } finally { await f.close() }
    await chmod(temporary, 0o600)
    await rename(temporary, path)
  } finally {
    await unlink(temporary).catch(() => {})
  }
}

export async function delete_key(id: string): Promise<void> {
  try { await unlink(key_path(id)) } catch (e: any) { if (e?.code !== 'ENOENT') throw e }
}

export async function read_key(id: string): Promise<string | null> {
  try {
    const key = JSON.parse(await readFile(key_path(id), 'utf8'))?.key
    return typeof key === 'string' && KEY.test(key) ? key : null
  } catch { return null }
}

export async function _get(path: string, key: string, query: Record<string, unknown> | null = null): Promise<Record<string, any>> {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null) q.set(k, String(v))
  q.set('api_key', key)
  let raw: string
  try {
    const r = await fetch(BASE + path + '?' + q, { method: 'GET', headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(45_000) })
    if (r.status >= 400) {
      await r.body?.cancel().catch(() => {})
      throw new SyncError(r.status === 401 || r.status === 403 ? 'auth_required' : r.status === 429 ? 'rate_limited' : 'upstream_unavailable')
    }
    raw = await r.text()
  } catch (e) {
    if (e instanceof SyncError) throw e
    throw new SyncError('upstream_unavailable')
  }
  if (raw.length > MAX_BYTES) throw new SyncError('response_too_large')
  let data: any
  try { data = JSON.parse(raw.replace(/^﻿/, '')) } catch { throw new SyncError('invalid_response') }
  if (!data || typeof data !== 'object' || Array.isArray(data) || data.success === false) throw new SyncError('invalid_response')
  return data
}
