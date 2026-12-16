// Tự động → Telegram (asked 15/12/2026: "Cho gửi tin thật qua Telegram").
// The bot token is sealed like the keys of Cấu hình kết nối (seal/unseal, SEAL_KEY) and never leaves the Worker.
// Everything else lives in conn_store kind 'notify': 'tg' (sealed token, bot name), 'chats' (chats the bot is in and
// whom each stands for), 'rules' (the page's rules), 'run' (cursors and what was already said today), 'log'.
// notifyTick runs on the publish cron (every 10 minutes) and sends what the switched-on rules say, in the Team and
// staff names the page shows (alias). Which triggers can run here is the table RUNS: a new trigger is one entry.
import { seal, unseal } from './keys'
import { orSnap, rowsOf } from './snapshot'

type Env = { DB: D1Database; SEAL_KEY?: string; LIVE?: KVNamespace }
export type Cond = [string, string, string]
export type Act = { type: string; ch?: string[]; to?: string[]; msg?: string }
export type Rule = { id: string; p: string; when: string; conds: Cond[]; acts: Act[]; on: boolean; from?: string; to?: string; once?: boolean }
export type Chat = { id: string; title: string; kind: string; role: string; team: string } // role: CEO | Leader | Nhóm Team | ''
type Run = { order_at?: string; said?: Record<string, string>; day?: string }
type LogRow = [string, string, string, string] // at, rule id, ok | bad, short text

const API = 'https://api.telegram.org/bot'
const vnNow = () => new Date(Date.now() + 7 * 3600e3)
const vnDay = (off = 0) => new Date(Date.now() + 7 * 3600e3 - off * 86400e3).toISOString().slice(0, 10)
const hm = () => vnNow().toISOString().slice(11, 16)
const money = (n: number) => Math.round(n).toLocaleString('vi-VN') + 'đ'
const esc = (s: string) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const num = (s: string) => parseFloat(String(s ?? '').replace(/[^\d,.-]/g, '').replace(/\./g, '').replace(',', '.')) || 0

/** Does a value pass one condition of the rule? Numbers compare as numbers ("1.500.000", "30%"). */
export function passes(value: unknown, op: string, want: string) {
  if (op === 'trùng trong 7 ngày') return true
  if (typeof value === 'number') {
    const w = num(want)
    return op === 'lớn hơn' ? value > w : op === 'nhỏ hơn' ? value < w : op === 'từ' ? value >= w : op === 'bằng' ? value === w : op === 'khác' ? value !== w : true
  }
  const v = String(value ?? '').toLowerCase(), w = String(want ?? '').trim().toLowerCase()
  return op === 'bằng' ? v === w : op === 'khác' ? v !== w : op === 'có chứa' ? v.includes(w) : true
}
/** The chats a rule's "to" reaches for a Team (team '' = the whole company). 'Người chạy' goes to the Team's group. */
export function chatsFor(to: string[], team: string, chats: Chat[]) {
  const want = new Set(to.map(t => t === 'Người chạy' || t === 'Sale giữ đơn' ? 'Nhóm Team' : t))
  return chats.filter(c => c.role && want.has(c.role) && (c.role === 'CEO' || !team || !c.team || c.team === team))
}
/** {ma_don} … filled in; unknown names stay as they are. */
export const fill = (msg: string, v: Record<string, string>) => msg.replace(/\{(\w+)\}/g, (m, k) => k in v ? v[k] : m)
const inHours = (r: Rule) => { const t = hm(); return (!r.from || t >= r.from) && (!r.to || t <= r.to) }

async function tg(token: string, method: string, body?: unknown) {
  const r = await fetch(API + token + '/' + method, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined)
  const j = await r.json<any>().catch(() => ({}))
  if (!j.ok) throw new Error(String(j.description ?? r.status).slice(0, 80))
  return j.result
}
// D1 out of reads: the rules and chats from the KV copy (snapshot.ts), so Tự động still shows them.
const store = (env: Env, ids: string[]) => orSnap(env, () => env.DB.prepare(`SELECT id, data FROM conn_store WHERE kind = 'notify' AND id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all<{ id: string; data: string }>().then(r => r.results),
  sn => rowsOf(sn, 'conn_store').filter(x => x.kind === 'notify' && ids.includes(x.id)))
  .then(r => Object.fromEntries(r.map(x => [x.id, JSON.parse(x.data)])))
const put = (env: Env, id: string, data: unknown) => env.DB.prepare("INSERT OR REPLACE INTO conn_store (kind, id, team_id, data) VALUES ('notify', ?, '', ?)").bind(id, JSON.stringify(data))
const tokenOf = async (env: Env, tgRow: any) => tgRow?.sealed ? await unseal(env as any, tgRow.sealed).catch(() => '') : ''

/** Chats the bot has seen (added to a group, or someone wrote to it), merged into what is kept. */
async function findChats(token: string, kept: Chat[]) {
  const ups = await tg(token, 'getUpdates', { allowed_updates: ['message', 'my_chat_member', 'channel_post'] })
  const by = new Map(kept.map(c => [c.id, c]))
  for (const u of ups) {
    const ch = u.message?.chat ?? u.my_chat_member?.chat ?? u.channel_post?.chat; if (!ch) continue
    const left = u.my_chat_member && ['left', 'kicked'].includes(u.my_chat_member.new_chat_member?.status)
    if (left) { by.delete(String(ch.id)); continue }
    const id = String(ch.id), was = by.get(id)
    by.set(id, { id, title: ch.title ?? [ch.first_name, ch.last_name].filter(Boolean).join(' ') ?? id, kind: ch.type, role: was?.role ?? '', team: was?.team ?? '' })
  }
  return [...by.values()]
}

/** GET /api/notify: the bot, its chats and the saved rules. POST: connect, chats, test, rules, off. */
export async function notifyApi(req: Request, env: Env) {
  const S = await store(env, ['tg', 'chats', 'rules', 'log'])
  const view = (s = S) => ({ can: CAN_RUN, tg: s.tg ? { on: true, bot: s.tg.bot } : { on: false }, chats: s.chats ?? [], rules: s.rules ?? null, log: s.log ?? [] })
  if (req.method === 'GET') return view()
  const b = await req.json<any>().catch(() => ({}))
  if (b.op === 'tg_connect') {
    const token = String(b.token ?? '').trim()
    if (!/^\d{5,}:[\w-]{30,}$/.test(token)) return { ok: false, err: 'Token không đúng dạng' }
    const me = await tg(token, 'getMe').catch(() => null); if (!me) return { ok: false, err: 'Telegram không nhận token này' }
    const chats = await findChats(token, S.chats ?? []).catch(() => S.chats ?? [])
    const tgRow = { sealed: await seal(env as any, token), bot: '@' + me.username, at: new Date().toISOString() }
    await env.DB.batch([put(env, 'tg', tgRow), put(env, 'chats', chats)])
    return { ok: true, ...view({ ...S, tg: tgRow, chats }) }
  }
  const token = await tokenOf(env, S.tg)
  if (b.op === 'tg_find') {
    if (!token) return { ok: false, err: 'Chưa nối bot' }
    const chats = await findChats(token, S.chats ?? []); await put(env, 'chats', chats).run()
    return { ok: true, ...view({ ...S, chats }) }
  }
  if (b.op === 'tg_role') {
    const chats = (S.chats ?? []).map((c: Chat) => c.id === String(b.chat) ? { ...c, role: String(b.role ?? ''), team: String(b.team ?? '') } : c)
    await put(env, 'chats', chats).run(); return { ok: true, ...view({ ...S, chats }) }
  }
  if (b.op === 'tg_test') {
    if (!token) return { ok: false, err: 'Chưa nối bot' }
    const ids = b.chat ? [String(b.chat)] : (S.chats ?? []).filter((c: Chat) => c.role).map((c: Chat) => c.id)
    if (!ids.length) return { ok: false, err: 'Chưa có nhóm nhận tin' }
    for (const id of ids) await tg(token, 'sendMessage', { chat_id: id, text: '✅ THN: tin thử lúc ' + hm() })
    return { ok: true, sent: ids.length }
  }
  if (b.op === 'tg_off') { await env.DB.prepare("DELETE FROM conn_store WHERE kind = 'notify' AND id = 'tg'").run(); return { ok: true, ...view({ ...S, tg: null }) } }
  if (b.op === 'rules' && Array.isArray(b.rules)) {
    const rules = (b.rules as Rule[]).slice(0, 60).map(r => ({ id: String(r.id), p: String(r.p), when: String(r.when), conds: (r.conds ?? []).slice(0, 8), acts: (r.acts ?? []).slice(0, 6).map(a => ({ type: a.type, ch: a.ch, to: a.to, msg: String(a.msg ?? '').slice(0, 800) })), on: !!r.on, from: r.from, to: r.to, once: r.once }))
    await put(env, 'rules', rules).run(); return { ok: true }
  }
  return { ok: false, err: 'Không rõ việc cần làm' }
}

/* ── Figures publish keeps in state (tick.ts): cells [person, day, orders, revenue shown (90%), cost] ── */
export type Cell = [string, string, number, number, number]
async function liveCells(env: Env) {
  const r = (await env.DB.prepare("SELECT key, value FROM state WHERE key IN ('live:days_old', 'live:days_mid', 'live:days_new', 'live:people')").all<{ key: string; value: string }>()).results
  const m = new Map(r.map(x => [x.key.slice(5), x.value]))
  const cells: Cell[] = ['days_old', 'days_mid', 'days_new'].flatMap(k => JSON.parse(m.get(k) ?? '[]'))
  const team = new Map<string, string>((JSON.parse(m.get('people') ?? '[]') as any[]).map(p => [p.uuid, p.team_uuid]))
  return { cells, team }
}
const teamOf = (p: string, team: Map<string, string>) => p.startsWith('unk:') ? p.slice(4) : team.get(p) ?? ''
/** Cost and revenue of each person (not the "Chưa nhận diện" lines) from `from` on. */
export function byPerson(cells: Cell[], team: Map<string, string>, from: string) {
  const out = new Map<string, { p: string; t: string; c: number; s: number }>()
  for (const [p, d, , v, c] of cells) {
    if (d < from || p.startsWith('unk:')) continue
    const r = out.get(p) ?? out.set(p, { p, t: teamOf(p, team), c: 0, s: 0 }).get(p)!
    r.c += c; r.s += v
  }
  return [...out.values()]
}
/** Orders, revenue and cost of each Team on one day. */
export function byTeam(cells: Cell[], team: Map<string, string>, day: string) {
  const out = new Map<string, { t: string; n: number; s: number; c: number }>()
  for (const [p, d, n, v, c] of cells) {
    if (d !== day) continue
    const t = teamOf(p, team), r = out.get(t) ?? out.set(t, { t, n: 0, s: 0, c: 0 }).get(t)!
    r.n += n; r.s += v; r.c += c
  }
  return [...out.values()]
}

/* ── What each trigger finds. Each returns messages: [team or '', key (said once per day when set), fields] ── */
type Found = { team: string; key?: string; v: Record<string, string>; values: Record<string, unknown> }
type Ctx = { env: Env; run: Run; names: { team: Map<string, string>; person: Map<string, string> } }
const monthStart = () => vnDay().slice(0, 8) + '01'
const RUNS: Record<string, (c: Ctx) => Promise<Found[]>> = {
  // New orders since the last run, one message per Team (a busy Team gets one line per person, not 40 messages).
  'Đơn mới về': async ({ env, run, names }) => {
    const since = run.order_at
    // Through the date index (VN day of the last order, a day early for the time zone): no index on created_at, and a
    // scan of every order each 10 minutes used up D1's 5 million reads a day (16/12/2026).
    const floor = since ? new Date(Date.parse(since) + 7 * 3600e3 - 86400e3).toISOString().slice(0, 10) : vnDay()
    const rows = (await env.DB.prepare(`SELECT team_id, person_id, value_vnd v, created_at FROM pos_order WHERE date >= ? AND created_at > ? AND status != '6' ORDER BY created_at LIMIT 500`).bind(floor, since ?? '9').all<any>()).results
    const last = rows.at(-1)?.created_at; run.order_at = last ?? since ?? new Date().toISOString().slice(0, 23)
    if (!since) return [] // first run: start from now
    const by = new Map<string, any[]>(); for (const r of rows) (by.get(r.team_id) ?? by.set(r.team_id, []).get(r.team_id)!).push(r)
    return [...by].map(([team, L]) => {
      const per = new Map<string, number>(); for (const r of L) per.set(r.person_id ?? '', (per.get(r.person_id ?? '') ?? 0) + 1)
      const sum = L.reduce((a, r) => a + (r.v ?? 0), 0)
      return { team, values: { 'Tổng tiền': Math.max(...L.map(r => r.v ?? 0)), 'Team': names.team.get(team) ?? '' },
        v: { team: names.team.get(team) ?? '', so_don: String(L.length), tong_tien: money(sum),
          nguoi_chay: [...per].sort((a, b) => b[1] - a[1]).map(([p, n]) => `${names.person.get(p) ?? 'Chưa có người giữ'} ${n}`).join(', ') } }
    })
  },
  // %CPQC of each person this month, after the costs were read; each person once a day.
  // From the figures publish already built (liveCells): a month of orders read every 10 minutes ran D1 out of reads.
  'Sau mỗi lần đọc chi phí': async ({ env, names }) => {
    const L = await liveCells(env)
    return byPerson(L.cells, L.team, monthStart()).filter(r => r.s > 0).map(r => { const pct = r.c / r.s * 100
      return { team: r.t, key: 'cpqc:' + r.p, values: { '%CPQC người chạy': pct, 'Chi phí hôm nay': r.c, 'Team': names.team.get(r.t) ?? '' },
        v: { team: names.team.get(r.t) ?? '', nguoi_chay: names.person.get(r.p) ?? '', cpqc: pct.toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%', chi_phi: money(r.c), doanh_so: money(r.s) } } })
  },
  // Yesterday per Team, once a day from 08:00.
  'Mỗi sáng 08:00': async ({ env, names }) => {
    if (hm() < '08:00') return []
    const d = vnDay(1), L = await liveCells(env)
    return byTeam(L.cells, L.team, d).filter(r => r.n > 0).map(r => ({ team: '', key: 'sum:' + d + ':' + r.t, values: { 'Team': names.team.get(r.t) ?? '' },
      v: { team: names.team.get(r.t) ?? '', ngay: d.slice(8) + '/' + d.slice(5, 7), so_don: String(r.n), doanh_so: money(r.s), chi_phi: money(r.c), cpqc: r.s ? ((r.c / r.s) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—' } }))
  },
  // Keys of Cấu hình kết nối that end within the days the rule says (3 by default); each once a day.
  'Token sắp hết hạn': async ({ env, names }) => {
    const rows = (await env.DB.prepare("SELECT team_id t, platform, name, exp FROM conn_key WHERE exp IS NOT NULL AND exp != '' AND COALESCE(off, 0) = 0").all<any>()).results
    return rows.map(r => { const days = Math.floor((Date.parse(r.exp) - Date.now()) / 86400e3)
      return { team: r.t, key: 'exp:' + r.t + r.platform + r.name, values: { 'Token còn (ngày)': days, 'Team': names.team.get(r.t) ?? '' },
        v: { team: names.team.get(r.t) ?? '', token: `${r.platform} · ${r.name}`, con: String(days) } } }).filter(x => (x.values['Token còn (ngày)'] as number) < 30)
  },
}
RUNS['Đơn mới về từ POS'] = RUNS['Đơn mới về']
export const CAN_RUN = Object.keys(RUNS)
// What a rule sends when its message box is empty.
const DEFAULT: Record<string, string> = {
  'Đơn mới về': '🛒 {team}: {so_don} đơn mới · {tong_tien}\n{nguoi_chay}',
  'Sau mỗi lần đọc chi phí': '⚠️ {team} · {nguoi_chay}: %CPQC {cpqc} (chi phí {chi_phi}, doanh số {doanh_so})',
  'Mỗi sáng 08:00': '☀️ {team} ngày {ngay}: {so_don} đơn · doanh số {doanh_so} · chi phí {chi_phi} · %CPQC {cpqc}',
  'Token sắp hết hạn': '🔑 {team}: {token} còn {con} ngày',
}
DEFAULT['Đơn mới về từ POS'] = DEFAULT['Đơn mới về']

/** On the publish cron: every switched-on rule that sends to Telegram, through the chats it reaches. */
export async function notifyTick(env: Env, send: (token: string, method: string, body?: unknown) => Promise<unknown> = tg) {
  const S = await store(env, ['tg', 'chats', 'rules', 'run', 'log'])
  const rules: Rule[] = (S.rules ?? []).filter((r: Rule) => r.on && r.p === 'crm' && RUNS[r.when] && r.acts.some(a => a.type === 'Gửi thông báo' && a.ch?.includes('tg')))
  const token = await tokenOf(env, S.tg)
  if (!token || !rules.length || !(S.chats ?? []).some((c: Chat) => c.role)) return
  const run: Run = S.run ?? {}; if (run.day !== vnDay()) { run.day = vnDay(); run.said = {} }
  const said = run.said ??= {}
  const nm = await env.DB.batch([env.DB.prepare("SELECT id, name FROM alias WHERE kind = 'team'"), env.DB.prepare("SELECT id, name FROM alias WHERE kind = 'person'")])
  const names = { team: new Map((nm[0].results as any[]).map(r => [r.id, r.name])), person: new Map((nm[1].results as any[]).map(r => [r.id, r.name])) }
  const found = new Map<string, Found[]>()
  for (const w of new Set(rules.map(r => r.when))) found.set(w, await RUNS[w]({ env, run, names }).catch(() => []))
  const out: { chat: string; text: string; rule: string }[] = []
  for (const r of rules) {
    if (!inHours(r)) continue
    for (const f of found.get(r.when) ?? []) {
      if (!r.conds.every(([field, op, want]) => !(field in f.values) || passes(f.values[field], op, want))) continue
      const k = f.key && r.id + ':' + f.key; if (k && said[k]) continue
      for (const a of r.acts) if (a.type === 'Gửi thông báo' && a.ch?.includes('tg'))
        for (const c of chatsFor(a.to ?? [], f.team, S.chats ?? [])) out.push({ chat: c.id, rule: r.id, text: fill(a.msg?.trim() || DEFAULT[r.when] || r.when, f.v) })
      if (k) said[k] = hm()
    }
  }
  // Save where we are first: if D1 cannot be written (daily quota), nothing is sent twice.
  const log: LogRow[] = S.log ?? []
  // One message per chat and rule in a run: ten people over the limit are ten lines, not ten messages.
  const by = new Map<string, { chat: string; rule: string; lines: string[] }>()
  for (const o of out) { const k = o.chat + '|' + o.rule; (by.get(k) ?? by.set(k, { chat: o.chat, rule: o.rule, lines: [] }).get(k)!).lines.push(o.text) }
  const sends = [...by.values()].slice(0, 20).map(g => ({ chat: g.chat, rule: g.rule, text: g.lines.join('\n'), n: g.lines.length }))
  try { await put(env, 'run', run).run() } catch { return }
  for (const s of sends) {
    const ok = await send(token, 'sendMessage', { chat_id: s.chat, text: s.text.slice(0, 3500), disable_web_page_preview: true }).then(() => true, () => false)
    log.unshift([new Date().toISOString(), s.rule, ok ? 'ok' : 'bad', s.text.split('\n')[0].slice(0, 80) + (s.n > 1 ? ` (+${s.n - 1})` : '')])
  }
  if (sends.length) await put(env, 'log', log.slice(0, 60)).run().catch(() => {})
}
