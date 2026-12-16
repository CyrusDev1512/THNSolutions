// Cấu hình kết nối (POST /api/conn, signed-in only): add or remove keys, ad accounts and pages, give them to a person,
// check a source. Writes go to THN's D1 only; Facebook, Google and POS are only read (GET, or Google's read-only search).
// Every reply names things by their invented name (alias), never by the real one, and never carries a key.
import type { Env } from './index'
import { dropCache, keyRows, keysOf, seal, secretNames, tail } from './keys'
import { accessToken, gaRows } from './google'
import { pageKey } from './attrib'
import { newCtx } from './util'
import { aliasOf, keepConfig, orSnap, rowsOf, type Snap } from './snapshot'
import { isD1Limit } from './fail'

const ok = (v: object = {}) => ({ ok: true, ...v })
const no = (err: string) => ({ ok: false, err })
const PLATFORMS = new Set(['facebook', 'google', 'pos', 'webcake', 'ladipage'])
const today = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10)
const vnDate = (iso: string) => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4)

/** One line of live.keys: [team, platform, name, mask, sees, exp, plain]. */
export type KeyLine = [string, string, string, string, number | null, string | null, 0 | 1]

/** Every key the page lists: those of the Worker secrets (less the ones switched off) and those added on the page. */
export async function keyLines(env: Env): Promise<KeyLine[]> {
  const rows = await keyRows(env), byName = new Map(rows.map(r => [`${r.team_id}|${r.platform}|${r.name}`, r]))
  const counts = await orSnap(env, async () => (await env.DB.prepare(`SELECT team_id, 'google' p, COUNT(*) n FROM account WHERE platform = 'google' AND COALESCE(off, 0) = 0 GROUP BY team_id
    UNION ALL SELECT team_id, platform, COUNT(*) FROM page WHERE enabled = 1 GROUP BY team_id, platform`).all<any>()).results, sn => {
    const n = new Map<string, any>(), add = (team_id: string, p: string) => { const k = team_id + '|' + p; n.set(k, { team_id, p, n: (n.get(k)?.n ?? 0) + 1 }) }
    for (const a of rowsOf(sn, 'account')) if (a.platform === 'google' && !Number(a.off)) add(a.team_id, 'google')
    for (const g of rowsOf(sn, 'page')) if (Number(g.enabled) === 1) add(g.team_id, g.platform)
    return [...n.values()]
  })
  const n = new Map(counts.map(r => [`${r.team_id}|${r.p}`, Number(r.n)]))
  const out: KeyLine[] = []
  for (const s of secretNames(env).out) {
    const k = `${s.team_id}|${s.platform}|${s.name}`, r = byName.get(k)
    if (r) continue // switched off, or replaced on the page (Google MCC)
    out.push([s.team_id, s.platform, s.name, s.mask, s.platform === 'pos' ? 1 : s.name === 'MCC' ? n.get(`${s.team_id}|google`) ?? 0 : null, null, s.plain as 0 | 1])
  }
  for (const r of rows) if (!r.off) out.push([r.team_id, r.platform, r.name, r.mask, r.name === 'MCC' ? n.get(`${r.team_id}|google`) ?? 0 : ['webcake', 'ladipage'].includes(r.platform) ? n.get(`${r.team_id}|${r.platform}`) ?? 0 : r.sees, r.exp, r.plain && r.platform === 'google' ? 1 : 0])
  return out
}

async function teamCode(env: Env, team: string) {
  return orSnap(env, () => env.DB.prepare("SELECT t.id, COALESCE(a.code, 'X') code, t.currency FROM team t LEFT JOIN alias a ON a.kind = 'team' AND a.id = t.id WHERE t.id = ?").bind(team).first<{ id: string; code: string; currency: string }>(),
    sn => { const t = rowsOf(sn, 'team').find(r => r.id === team); return t ? { id: t.id, code: aliasOf(sn)('team', t.id)?.code || 'X', currency: t.currency } : null })
}
const graph = (token: string, path: string) => fetch(`https://graph.facebook.com/v26.0/${path}`, { headers: { authorization: `Bearer ${token}` }, redirect: 'manual' }).then(async r => ({ status: r.status, body: await r.json().catch(() => ({})) as any }))

/** Next free number for a name like "Token 3" across the secrets and the page's own keys of one Team and platform. */
async function nextName(env: Env, team: string, platform: string, word: string) {
  const used = [...secretNames(env).out.filter(s => s.team_id === team && s.platform === platform).map(s => s.name), ...(await keyRows(env)).filter(r => r.team_id === team && r.platform === platform).map(r => r.name)]
  let i = 1; while (used.includes(`${word} ${i}`)) i++
  return `${word} ${i}`
}

/** The thing behind a ref the page sends: an account by its id, or a page by its link (page.key, else the link without
 *  https://). Refs from before ids went out real (the invented id or host of the alias table) still work. */
async function refOf(env: Env, team: string, platform: string, ref: string) {
  return orSnap(env, () => refOfD1(env, team, platform, ref), sn => refOfSnap(sn, team, platform, ref))
}
/** refOf on the KV copy (snapshot.ts), the same rules. */
function refOfSnap(sn: Snap, team: string, platform: string, ref: string) {
  const al = rowsOf(sn, 'alias')
  if (platform === 'facebook' || platform === 'google') {
    const r = al.find(a => a.kind === 'account' && a.code === ref)
    const [p, id] = r ? [r.id.slice(0, r.id.indexOf(':')), r.id.slice(r.id.indexOf(':') + 1)] : [platform, ref]
    const a = p === platform ? rowsOf(sn, 'account').find(x => x.platform === platform && String(x.account_id) === id && x.team_id === team) : null
    return a ? { id: String(a.account_id), team_id: a.team_id, person_id: a.person_id } : null
  }
  const r = al.find(a => a.kind === 'page' && a.code === ref)
  const hit = rowsOf(sn, 'page').filter(g => g.team_id === team && g.platform === platform && (g.page_id === (r?.id ?? '') || g.key === ref))
    .sort((x, y) => (Number(y.page_id === (r?.id ?? '')) - Number(x.page_id === (r?.id ?? ''))) || (Number(y.enabled) - Number(x.enabled)))[0]
  return hit ? { id: hit.page_id, team_id: hit.team_id, person_id: hit.person_id, location: 'https://' + hit.key } : null
}
async function refOfD1(env: Env, team: string, platform: string, ref: string) {
  if (platform === 'facebook' || platform === 'google') {
    const r = await env.DB.prepare("SELECT id FROM alias WHERE kind = 'account' AND code = ?").bind(ref).first<{ id: string }>()
    const [p, id] = r ? [r.id.slice(0, r.id.indexOf(':')), r.id.slice(r.id.indexOf(':') + 1)] : [platform, ref]
    return p === platform ? await env.DB.prepare('SELECT account_id id, team_id, person_id FROM account WHERE platform = ? AND account_id = ? AND team_id = ?').bind(platform, id, team).first<{ id: string; team_id: string; person_id: string | null }>() : null
  }
  const r = await env.DB.prepare("SELECT id FROM alias WHERE kind = 'page' AND code = ?").bind(ref).first<{ id: string }>()
  return await env.DB.prepare(`SELECT page_id id, team_id, person_id, location FROM page WHERE team_id = ? AND platform = ? AND (page_id = ? OR key = ?
      OR location IN ('https://' || ?, 'http://' || ?)) ORDER BY page_id = ? DESC, enabled DESC LIMIT 1`)
    .bind(team, platform, r?.id ?? '', ref, ref, ref, r?.id ?? '').first<{ id: string; team_id: string; person_id: string | null; location: string }>()
}

async function personOk(env: Env, team: string, person: unknown) {
  if (person === null || person === undefined || person === '') return null
  const r = await env.DB.prepare('SELECT id FROM person WHERE id = ? AND team_id = ?').bind(String(person), team).first<{ id: string }>()
  if (!r) throw new Error('Nhân sự không thuộc Team này')
  return r.id
}

export async function conn(req: Request, env: Env): Promise<object> {
  if (req.method !== 'POST') return no('Sai cách gọi')
  const b: any = await req.json().catch(() => null)
  if (!b || typeof b.op !== 'string') return no('Thiếu thao tác')
  const team = String(b.team ?? ''), platform = String(b.platform ?? '')
  if (!PLATFORMS.has(platform)) return no('Nền tảng không đúng')
  const t = await teamCode(env, team)
  if (!t) return no('Không có Team này')
  // After an edit the KV copy of the settings is written again, so a day D1 runs out still shows it (snapshot.ts).
  const res = await (async (): Promise<{ ok: boolean }> => {
  const db = env.DB, now = new Date().toISOString()
  try {
    switch (b.op) {
      case 'key.add': {
        const value = String(b.value ?? '').trim()
        if (!value || value.length > 4000) return no('Chưa nhập khóa')
        if (platform === 'google') {
          if (!/^\d{3}-?\d{3}-?\d{4}$/.test(value)) return no('MCC dạng 123-456-7890')
          const mcc = value.replace(/-/g, '').replace(/^(\d{3})(\d{3})(\d{4})$/, '$1-$2-$3')
          await db.prepare('INSERT OR REPLACE INTO conn_key VALUES (?, ?, ?, NULL, ?, ?, NULL, NULL, 0, ?)').bind(team, 'google', 'MCC', mcc, mcc, now).run()
          dropCache()
          const sees = (await db.prepare("SELECT COUNT(*) n FROM account WHERE platform = 'google' AND team_id = ? AND COALESCE(off, 0) = 0").bind(team).first<{ n: number }>())?.n ?? 0
          return ok({ key: [team, 'google', 'MCC', mcc, sees, null, 1] })
        }
        let sees: number | null = null, exp: string | null = null, shops: { id: string; name: string }[] = []
        if (platform === 'facebook') {
          const me = await graph(value, 'me?fields=id')
          if (me.status !== 200) return no('Token không dùng được')
          const acc = await graph(value, 'me/adaccounts?fields=account_id&limit=500')
          const mine = new Set(((await db.prepare("SELECT account_id FROM account WHERE platform = 'facebook' AND team_id = ?").bind(team).all<{ account_id: string }>()).results).map(r => r.account_id.replace(/^act_/, '')))
          sees = (acc.body?.data ?? []).filter((x: any) => mine.has(String(x.account_id))).length
        }
        if (platform === 'pos') {
          const r = await fetch(`https://pos.pages.fm/api/v1/shops?api_key=${encodeURIComponent(value)}`)
          const j: any = await r.json().catch(() => ({}))
          shops = (j.shops ?? j.data ?? []).map((s: any) => ({ id: String(s.id), name: String(s.name ?? '').trim().slice(0, 80) })).filter((s: { id: string }) => s.id)
          if (!r.ok || !shops.length) return no('Khóa POS không dùng được')
          sees = shops.length
          const stmts = shops.flatMap(s => [
            db.prepare('INSERT OR IGNORE INTO pos_shop VALUES (?, ?, ?, ?)').bind(team, s.id, t.currency || 'VND', today()),
            ...(s.name ? [db.prepare("INSERT OR REPLACE INTO state VALUES ('posname:' || ?, ?)").bind(s.id, s.name)] : []),
          ])
          await db.batch(stmts)
        }
        const name = await nextName(env, team, platform, platform === 'facebook' ? 'Token' : platform === 'pos' ? 'Khóa' : 'Khóa API')
        await db.prepare('INSERT INTO conn_key VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)').bind(team, platform, name, await seal(env, value), shops.length ? JSON.stringify(shops) : null, tail(value), sees, exp, now).run()
        dropCache()
        if (platform === 'webcake' || platform === 'ladipage') sees = (await db.prepare('SELECT COUNT(*) n FROM page WHERE team_id = ? AND platform = ? AND enabled = 1').bind(team, platform).first<{ n: number }>())?.n ?? 0
        return ok({ key: [team, platform, name, tail(value), sees, exp, 0] })
      }
      case 'key.del': {
        const name = String(b.name ?? '')
        const mine = await db.prepare('SELECT sealed, plain FROM conn_key WHERE team_id = ? AND platform = ? AND name = ? AND off = 0').bind(team, platform, name).first()
        const secret = secretNames(env).out.some(s => s.team_id === team && s.platform === platform && s.name === name)
        if (!mine && !secret) return no('Không có khóa này')
        // A key of the Worker secrets stays there but is left out from now on; one added on the page is removed.
        await db.prepare(secret ? 'INSERT OR REPLACE INTO conn_key VALUES (?, ?, ?, NULL, NULL, \'\', NULL, NULL, 1, ?)' : 'DELETE FROM conn_key WHERE team_id = ? AND platform = ? AND name = ? AND ? IS NOT NULL')
          .bind(team, platform, name, now).run()
        dropCache()
        return ok()
      }
      case 'item.add': {
        const raw = String(b.ref ?? '').trim(), person = await personOk(env, team, b.person)
        if (platform === 'facebook' || platform === 'google') {
          const id = platform === 'facebook' ? (/^(act_)?\d{6,20}$/.test(raw) ? 'act_' + raw.replace(/^act_/, '') : '') : (/^\d{3}-?\d{3}-?\d{4}$/.test(raw) ? raw.replace(/-/g, '') : '')
          if (!id) return no(platform === 'facebook' ? 'ID dạng act_123…' : 'ID dạng 123-456-7890')
          const had = await db.prepare('SELECT team_id, COALESCE(off, 0) off FROM account WHERE platform = ? AND account_id = ?').bind(platform, id).first<{ team_id: string; off: number }>()
          if (had && !had.off) return no(had.team_id === team ? 'Tài khoản đã có' : 'Tài khoản đang thuộc Team khác')
          await (had ? db.prepare('UPDATE account SET team_id = ?, person_id = ?, off = 0 WHERE platform = ? AND account_id = ?').bind(team, person, platform, id)
            : db.prepare("INSERT INTO account (platform, account_id, team_id, person_id, name, currency, login, off) VALUES (?, ?, ?, ?, '', 'USD', NULL, 0)").bind(platform, id, team, person)).run()
          const a = await db.prepare('SELECT name FROM account WHERE platform = ? AND account_id = ?').bind(platform, id).first<{ name: string }>()
          return ok({ item: { ref: id, name: a?.name || id } })
        }
        if (platform === 'pos') return no('Shop POS thêm bằng khóa')
        const link = /^https?:\/\//i.test(raw) ? raw : 'https://' + raw, key = pageKey(link)
        if (!key || !/^[a-z0-9.-]+\.[a-z]{2,}/.test(key)) return no('Link page không đúng')
        const had = await db.prepare('SELECT page_id, team_id, person_id, enabled FROM page WHERE key = ? AND platform = ?').bind(key, platform).first<{ page_id: string; team_id: string; enabled: number }>()
        if (had?.enabled) return no(had.team_id === team ? 'Page đã có' : 'Page đang thuộc Team khác')
        const id = had?.page_id ?? 'thn-' + crypto.randomUUID()
        await (had ? db.prepare('UPDATE page SET team_id = ?, person_id = ?, enabled = 1 WHERE page_id = ?').bind(team, person, id)
          : db.prepare('INSERT INTO page VALUES (?, ?, ?, ?, ?, ?, 1, NULL, ?)').bind(id, team, person, platform, key.split('/')[0], link, key)).run()
        return ok({ item: { ref: key, name: key.split('/')[0] } })
      }
      case 'item.give':
      case 'item.del': {
        if (platform === 'pos') return no('Shop POS chưa có thao tác này')
        const r = await refOf(env, team, platform, String(b.ref ?? ''))
        if (!r) return no('Không tìm thấy dòng này')
        const acc = platform === 'facebook' || platform === 'google'
        if (b.op === 'item.give') {
          const person = await personOk(env, team, b.person)
          await db.prepare(acc ? 'UPDATE account SET person_id = ? WHERE platform = ? AND account_id = ?' : 'UPDATE page SET person_id = ? WHERE page_id = ? AND platform = ?').bind(person, acc ? platform : r.id, acc ? r.id : platform).run()
        } else {
          await db.prepare(acc ? 'UPDATE account SET off = 1 WHERE platform = ? AND account_id = ?' : 'UPDATE page SET enabled = 0 WHERE platform = ? AND page_id = ?').bind(platform, r.id).run()
        }
        return ok()
      }
      case 'check': return ok(await check(env, team, platform, b.ref ? String(b.ref) : null))
      default: return no('Thao tác không đúng')
    }
  } catch (e) {
    const m = String((e as Error).message)
    if (isD1Limit(e)) return no('Hôm nay máy chủ hết lượt dữ liệu: xem và kiểm tra được, sửa được lại sau 07:00')
    return no(/^[A-ZĐÀ-Ỹ]/.test(m) && !/[{}]/.test(m) && m.length < 80 ? m : 'Chưa làm được, thử lại sau')
  }  })()
  if (res.ok && b.op !== 'check') await keepConfig(env).catch(() => {})
  return res
}

/** Is a source readable now? With a ref: that account or page; without: the Team's keys of that platform. */
async function check(env: Env, team: string, platform: string, ref: string | null): Promise<{ st: 'ok' | 'warn' | 'bad'; note?: string }> {
  const keys = await keysOf(env, true)
  if (platform === 'facebook') {
    const tokens = keys.fb[team] ?? []
    if (!tokens.length) return { st: 'bad', note: 'Chưa có token' }
    if (ref) {
      const r = await refOf(env, team, platform, ref)
      if (!r) return { st: 'bad', note: 'Không tìm thấy' }
      for (const tk of tokens) { const x = await graph(tk, `${r.id}?fields=account_status`); if (x.status === 200) return x.body.account_status === 1 ? { st: 'ok' } : { st: 'warn', note: 'Tài khoản đang tắt' } }
      return { st: 'bad', note: 'Không token nào đọc được' }
    }
    const res = await Promise.all(tokens.map(tk => graph(tk, 'me?fields=id').then(x => x.status === 200)))
    const good = res.filter(Boolean).length
    return good === tokens.length ? { st: 'ok' } : good ? { st: 'warn', note: `${tokens.length - good}/${tokens.length} token lỗi` } : { st: 'bad', note: 'Token lỗi' }
  }
  if (platform === 'google') {
    const cr = keys.google[team]
    if (!cr?.key || !cr.mcc) return { st: 'bad', note: 'Chưa có MCC hoặc khóa' }
    const c = newCtx(env)
    let token: string
    try { token = await accessToken(c, cr.key) } catch { return { st: 'bad', note: 'Khóa Google lỗi' } }
    if (!ref) return { st: 'ok' }
    const r = await refOf(env, team, platform, ref)
    if (!r) return { st: 'bad', note: 'Không tìm thấy' }
    try { await gaRows(c, token, cr.mcc, { account_id: r.id, currency: 'USD' }, today(), today(), cr.developer); return { st: 'ok' } }
    catch (e) { return { st: 'bad', note: /CUSTOMER_NOT_ENABLED/.test(String(e)) ? 'Tài khoản chưa bật' : /403|PERMISSION/.test(String(e)) ? 'MCC không có quyền' : 'Chưa đọc được' } }
  }
  if (platform === 'pos') {
    const list = keys.pos.filter(k => k.team_id === team)
    if (!list.length) return { st: 'bad', note: 'Chưa có khóa' }
    const res = await Promise.all(list.map(k => fetch(`https://pos.pages.fm/api/v1/shops/${k.shop_id}/orders?api_key=${encodeURIComponent(k.api_key)}&page_size=1`).then(r => r.ok)))
    const good = res.filter(Boolean).length
    return good === list.length ? { st: 'ok' } : good ? { st: 'warn', note: `${list.length - good}/${list.length} shop lỗi` } : { st: 'bad', note: 'Khóa POS lỗi' }
  }
  // Webcake / LadiPage: orders reach THN through POS, so a page is fine when it had orders lately.
  if (!ref) {
    const n = await orSnap(env, async () => (await env.DB.prepare('SELECT COUNT(*) n FROM page WHERE team_id = ? AND platform = ? AND enabled = 1').bind(team, platform).first<{ n: number }>())?.n ?? 0,
      sn => rowsOf(sn, 'page').filter(g => g.team_id === team && g.platform === platform && Number(g.enabled) === 1).length)
    return n ? { st: 'ok' } : { st: 'warn', note: 'Chưa có page' }
  }
  const r = await refOf(env, team, platform, ref)
  if (!r) return { st: 'bad', note: 'Không tìm thấy' }
  let last: string | null | undefined
  try { last = (await env.DB.prepare('SELECT MAX(created_at) at FROM pos_order WHERE page_key = (SELECT key FROM page WHERE page_id = ?)').bind(r.id).first<{ at: string | null }>())?.at }
  catch (e) { if (!isD1Limit(e)) throw e; return { st: 'warn', note: 'Có page; đơn cuối xem lại sau 07:00' } }
  if (!last) return { st: 'warn', note: 'Chưa có đơn' }
  const days = (Date.now() - Date.parse(last)) / 864e5
  return days <= 3 ? { st: 'ok' } : { st: 'warn', note: `Đơn cuối ${vnDate(last)}` }
}
