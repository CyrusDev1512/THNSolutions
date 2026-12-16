// Three lanes, one small slice per cron tick, each inside the Workers Free limits (50 subrequests, 10 ms CPU):
//   ads      every 2 minutes  the hour's cycle: Facebook accounts, then Google accounts, a few per tick (about 40 minutes)
//   pos      every minute     one page of the orders one shop updated since it was last read (three crons: two shops at
//                             once, and the shop furthest behind twice)
//   publish  every 10 minutes campaign matching, then /api/live is built inside D1 (no rows pass through the Worker):
//            today on every run, yesterday every hour, older days every 3 hours (D1 Free: 5 million rows read a day)
import { type Alert, errorKind, nextAlert } from './alert'
import { costStmts } from './cost'
import { fbRows } from './facebook'
import { accessToken, credOf, gaRows } from './google'
import { keysOf } from './keys'
import type { Env } from './index'
import { ordersStmt, posPage, posShopName } from './pos'
import { posWalk, type Win } from './poswalk'
import { all, load, logStmt, newCtx, setState, write, ymd } from './util'

// A page of 50 orders costs 5 to 12 ms of CPU on Cloudflare (measured 11/12), so a run reads one page and no more.
const FB_PER_TICK = 6, GG_PER_TICK = 10, POS_PAGE = 50, HELP_AFTER = 180
const LOG_DAYS = 2, POS_LATE = 1800 // sync_log rows kept; seconds a POS shop may be behind before it is an alert

type Cycle = { id: string; step: 'facebook' | 'google' | 'done'; k: number; from: string; to: string; rows: number; failed: number; started: string; err?: string }

/** ads lane. `range` starts a cycle for those days now (backfill); otherwise one cycle an hour for yesterday and today. */
export async function adsTick(env: Env, range?: { from: string; to?: string }) {
  const c = newCtx(env), db = env.DB
  const [kept] = await all(c, [db.prepare("SELECT key, value FROM state WHERE key IN ('ads', 'alert:facebook', 'alert:google')")])
  const S = new Map<string, string>(kept.map(r => [r.key, r.value]))
  let cy: Cycle | null = S.has('ads') ? JSON.parse(S.get('ads')!) : null
  const hour = c.now.slice(0, 13), stale = !!cy && cy.step !== 'done' && Date.parse(c.now) - Date.parse(cy.started) > 3 * 3600e3
  if (range || !cy || stale || (cy.step === 'done' && cy.id !== hour))
    cy = { id: range ? 'manual ' + c.now : hour, step: 'facebook', k: 0, from: range?.from ?? ymd(new Date(Date.now() - 86400e3)), to: range?.to ?? ymd(new Date()), rows: 0, failed: 0, started: c.now }
  else if (cy.step === 'done') return { lane: 'ads', idle: true, used: c.used }

  const platform = cy.step as 'facebook' | 'google'
  const [accounts] = await load(c, [db.prepare('SELECT account_id, team_id, person_id, currency, login FROM account WHERE platform = ? AND COALESCE(off, 0) = 0 ORDER BY account_id').bind(platform)])
  const slice = accounts.slice(cy.k, cy.k + (platform === 'facebook' ? FB_PER_TICK : GG_PER_TICK))
  const stmts: D1PreparedStatement[] = []
  let rows = 0, failed = 0, err = ''
  const read: [any, any[]][] = []
  const each = (fn: (a: any) => Promise<any[]>) => Promise.all(slice.map(async a => {
    try { const data = await fn(a); read.push([a, data]); rows += data.length }
    catch (e) { failed++; err = errorKind(String((e as Error).message)); stmts.push(logStmt(c, platform, a.account_id, 0, false, String((e as Error).message))) }
  }))
  if (platform === 'facebook') {
    const tokens = (await keysOf(env)).fb
    await each(a => fbRows(c, tokens[a.team_id] ?? [], a, cy!.from, cy!.to))
  } else {
    const creds = (await keysOf(env)).google
    const tokens = new Map<string, Promise<string>>() // one sign-in per Team and tick
    await each(a => {
      const cr = credOf(creds, a.team_id)
      if (!cr) throw new Error('no key')
      if (!tokens.has(a.team_id)) tokens.set(a.team_id, accessToken(c, cr.key))
      return tokens.get(a.team_id)!.then(t => gaRows(c, t, String(a.login || cr.mcc), a, cy!.from, cy!.to, cr.developer))
    })
  }
  stmts.push(...costStmts(c, platform, read, cy.from, cy.to))
  const done = { step: platform, from: cy.k, to: cy.k + slice.length, of: accounts.length, rows, failed }
  cy.k += slice.length; cy.rows += rows; cy.failed += failed; if (err) cy.err = err
  if (cy.k >= accounts.length) {
    // The whole platform read once: is it failing (alert.ts)? Saved only when that changed.
    const key = 'alert:' + platform, next = nextAlert(S.has(key) ? JSON.parse(S.get(key)!) as Alert : null, cy.failed, accounts.length, cy.err ?? '', c.now)
    if (next === 'clear') stmts.push(db.prepare('DELETE FROM state WHERE key = ?').bind(key)); else if (next) stmts.push(setState(c, key, JSON.stringify(next)))
    stmts.push(logStmt(c, platform, `${cy.from}..${cy.to}`, cy.rows, cy.failed === 0, `${accounts.length - cy.failed}/${accounts.length} accounts`))
    cy = { ...cy, step: platform === 'facebook' ? 'google' : 'done', k: 0, rows: 0, failed: 0, err: undefined }
  }
  stmts.push(setState(c, 'ads', JSON.stringify(cy)))
  await write(c, stmts)
  return { lane: 'ads', ...done, finished: cy.step === 'done', used: c.used }
}

/** pos lane: one page of orders of one shop a run (how a run moves is in poswalk.ts). Three crons a minute, some
 * seconds apart: `lane` 0 starts from the shop read longest ago, 1 from the next one, and each takes the first shop
 * that has something to read (the run before may just have read the one it would start from); 2 only takes a shop
 * that is minutes behind, so a shop that just updated hundreds of orders is read twice as fast. Two runs that meet on
 * one shop do the same work twice at worst: each saves a place it has itself read up to. */
export async function posTick(env: Env, lane = 0, size = Number(env.POS_PAGE) || POS_PAGE) {
  const c = newCtx(env), db = env.DB
  const [shops, st] = await load(c, [db.prepare('SELECT team_id, shop_id, currency FROM pos_shop ORDER BY shop_id'), db.prepare("SELECT key, value FROM state WHERE key LIKE 'pos%'")])
  const S = new Map<string, string>(st.map(r => [r.key, r.value]))
  const keys = (await keysOf(env)).pos
  const now = Math.floor(Date.now() / 1000) - 30 // orders being written this second are read on the next tick
  const cursorOf = (id: string) => Number(S.get('pos:' + id)) || now - 3600
  const winOf = (id: string): Win => JSON.parse(S.get('posw:' + id) ?? '{}')
  const list = shops.filter(x => keys.some(k => k.shop_id === x.shop_id)).sort((a, b) => cursorOf(a.shop_id) - cursorOf(b.shop_id))
  // Lane 0 takes the shop furthest behind; lane 1 goes round the others, one more each minute, so one shop with a
  // long backlog does not leave the rest unread (it used to take the second furthest behind, always the same one).
  const from = lane === 1 ? 1 + Math.floor(Date.now() / 60000) % Math.max(1, list.length - 1) : 0
  const s = [...list.slice(from), ...list.slice(0, from)].find(x => winOf(x.shop_id).end !== undefined || now - cursorOf(x.shop_id) >= (lane === 2 ? HELP_AFTER : 45))
  if (!s) return { lane: 'pos', idle: true, behind: list.length ? now - cursorOf(list[0].shop_id) : 0, used: c.used }
  const start = cursorOf(s.shop_id), w = winOf(s.shop_id), key = keys.find(k => k.shop_id === s.shop_id)!.api_key
  const r = await posWalk(start, w, now, size, (from, to, page, n) => posPage(c, s.shop_id, key, from, to, page, n))
  const stmts: D1PreparedStatement[] = []
  if (r.orders.length) stmts.push(ordersStmt(c, s, r.orders))
  if (r.error) stmts.push(logStmt(c, 'pos', s.shop_id, 0, false, r.error))
  // The shop's own name for Cấu hình kết nối, asked of POS once (an empty answer is asked again on a later run).
  if (!S.has('posname:' + s.shop_id)) { const n = await posShopName(c, s.shop_id, key); if (n) stmts.push(setState(c, 'posname:' + s.shop_id, n)) }
  // The place and the window are saved together (the window only means something from that place), and only when
  // one of them really moved: every saved row counts against the day's writes.
  const next = r.next
  if (r.cursor !== start || !S.has('pos:' + s.shop_id) || next.end !== w.end || next.page !== w.page || Math.abs((next.span ?? 600) - (w.span ?? 600)) > (w.span ?? 600) * 0.25)
    stmts.push(setState(c, 'pos:' + s.shop_id, String(r.cursor)), setState(c, 'posw:' + s.shop_id, JSON.stringify(next)))
  await write(c, stmts)
  if (!r.orders.length && !r.counts && !r.error && next.end === undefined) return { lane: 'pos', idle: true, behind: now - r.cursor, used: c.used }
  return { lane: 'pos', shop: s.shop_id, got: r.orders.length, pages: r.pages, counts: r.counts, behind: now - r.cursor, used: c.used }
}

const CELLS = `SELECT ?1, json_group_array(json_array(p, d, n, v, c)) FROM (
  SELECT p, d, SUM(n) n, CAST(ROUND(SUM(v)) AS INTEGER) v, CAST(ROUND(SUM(c)) AS INTEGER) c FROM (
    SELECT COALESCE(person_id, 'unk:' || team_id) p, date d, 0 n, 0.0 v, SUM(spend_vnd) c FROM cost_day WHERE date >= ?2 AND date < ?3 GROUP BY 1, 2
    UNION ALL
    SELECT COALESCE(person_id, 'unk:' || team_id), date, COUNT(*), SUM(value_vnd) * 0.9, 0.0 FROM pos_order WHERE date >= ?2 AND date < ?3 AND counted = 1 GROUP BY 1, 2
  ) GROUP BY p, d)` // ADR-0075: every revenue total shows 90% of the stored value
// In /api/live only Teams and people go out under the invented names of the `alias` table (make_alias.py); ad accounts
// (name and id), POS shops (name from POS, kept in state 'posname:<shop>') and Webcake/LadiPage pages (name and link)
// go out as they are.
const SHOP = (x: string) => `COALESCE((SELECT value FROM state WHERE key = 'posname:' || ${x}), 'Shop ' || ${x})`
// [account, day, VND, spend in the account's currency, last read]: the last two only for Đối chiếu nguồn on the KV copy.
const ACC = `SELECT ?1, json_group_array(json_array(platform || ':' || account_id, d, c, s, at)) FROM (
  SELECT platform, account_id, date d, CAST(ROUND(SUM(spend_vnd)) AS INTEGER) c, ROUND(SUM(spend), 2) s, MAX(updated_at) at FROM cost_day WHERE date >= ?2 AND date < ?3 GROUP BY 1, 2, 3)`
// [shop, day, orders, counted, VND counted] per POS shop: kept in KV 'kiem' (snapshot.ts) for Đối chiếu nguồn, not sent to the page.
const SHOP_DAYS = `SELECT ?1, json_group_array(json_array(shop_id, date, n, k, v)) FROM (
  SELECT shop_id, date, COUNT(*) n, SUM(counted) k, CAST(ROUND(SUM(CASE WHEN counted = 1 THEN value_vnd ELSE 0 END)) AS INTEGER) v FROM pos_order WHERE date >= ?2 AND date < ?3 GROUP BY 1, 2)`
// Of what a source answered, only the part that names nothing: "23/26 accounts", the error's kind, or its first two words.
const NOTE = `CASE WHEN note LIKE '%NOT_ENABLED%' THEN 'CUSTOMER_NOT_ENABLED' WHEN note LIKE '%/% accounts' THEN note
  ELSE substr(note, 1, instr(note || ' ', ' ') + instr(substr(note || '  ', instr(note || ' ', ' ') + 1), ' ') - 1) END`
const UNHELD = `SELECT team_id t FROM cost_day WHERE person_id IS NULL AND date >= ?1 AND date < ?2
  UNION SELECT team_id FROM pos_order WHERE person_id IS NULL AND counted = 1 AND date >= ?1 AND date < ?2`
const END = '9999-12-31'

/** publish lane. Days before yesterday are rebuilt at most every 3 hours, yesterday every hour, today on every run.
 * 16/12/2026: yesterday on every run (each piece reading two days of orders, 144 runs a day) and the Telegram rules
 * ran D1 Free out of its 5 million reads a day by evening; the page then showed the invented figures. */
export async function publishTick(env: Env, full = false) {
  const c = newCtx(env), db = env.DB
  const [st] = await all(c, [db.prepare("SELECT key, value FROM state WHERE key IN ('from', 'live:cut', 'live:old_at', 'live:mid', 'live:mid_at')")])
  const S = new Map<string, string>(st.map(r => [r.key, r.value]))
  const month = (() => { const d = new Date(Date.now() + 7 * 3600e3); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - 1); return d.toISOString().slice(0, 8) + '01' })()
  // 'from': the first day the demo holds complete data for (nothing older is shown).
  const from = (S.get('from') ?? '') > month ? S.get('from')! : month
  const cut = [ymd(new Date(Date.now() - 86400e3)), from].sort()[1], today = [ymd(new Date()), from].sort()[1]
  const put = (sql: string, ...b: unknown[]) => db.prepare('INSERT OR REPLACE INTO state ' + sql).bind(...b)
  const old = full || S.get('live:cut') !== cut || Date.parse(c.now) - Date.parse(S.get('live:old_at') ?? '0') > 3 * 3600e3
  const mid = old || S.get('live:mid') !== today || Date.parse(c.now) - Date.parse(S.get('live:mid_at') ?? '0') > 3600e3
  // ADR-0133: orders no person holds whose link names one of the Team's campaigns go to that campaign's owner.
  const stmts = [db.prepare(`UPDATE pos_order SET person_id = (
      SELECT k.person_id FROM cost_day k WHERE k.campaign_id = pos_order.campaign_ref AND k.team_id = pos_order.team_id AND k.person_id IS NOT NULL LIMIT 1)
    WHERE person_id IS NULL AND campaign_ref IS NOT NULL AND date >= ?
      AND EXISTS (SELECT 1 FROM cost_day k WHERE k.campaign_id = pos_order.campaign_ref AND k.team_id = pos_order.team_id AND k.person_id IS NOT NULL)`).bind(old ? from : mid ? cut : today)]
  // What the sources answered is only shown for its last reading: older rows go, or every run would read them all again.
  if (old) stmts.push(db.prepare('DELETE FROM sync_log WHERE at < ?').bind(new Date(Date.now() - LOG_DAYS * 86400e3).toISOString()))
  if (old) stmts.push(put(CELLS, 'live:days_old', from, cut), put(ACC, 'live:acc_old', from, cut), put(SHOP_DAYS, 'live:shop_old', from, cut),
    put(`SELECT 'live:unk_old', json_group_array(t) FROM (${UNHELD})`, from, cut), setState(c, 'live:cut', cut), setState(c, 'live:old_at', c.now))
  // Yesterday (cut .. today): its own pieces, so the run every 10 minutes only reads today.
  if (mid) stmts.push(put(CELLS, 'live:days_mid', cut, today), put(ACC, 'live:acc_mid', cut, today), put(SHOP_DAYS, 'live:shop_mid', cut, today),
    put(`SELECT 'live:unk_mid', json_group_array(t) FROM (${UNHELD})`, cut, today),
    put(`SELECT 'live:intake_mid', json_group_array(json_array(date, n, wait, cancel, ok)) FROM (
      SELECT date, count(*) n, sum(counted = 0 AND status <> '6') wait, sum(status = '6') cancel, sum(counted = 1) ok FROM pos_order WHERE date >= ? AND date < ? GROUP BY date ORDER BY date)`, cut, today),
    setState(c, 'live:mid', today), setState(c, 'live:mid_at', c.now))
  stmts.push(put(CELLS, 'live:days_new', today, END), put(ACC, 'live:acc_new', today, END), put(SHOP_DAYS, 'live:shop_new', today, END),
    put(`SELECT 'live:teams', json_group_array(json_object('uuid', id, 'code', code, 'name', name, 'currency', cur, 'market', code)) FROM (
      SELECT t.id, COALESCE(a.code, 'NEW') code, COALESCE(a.name, 'Team mới') name, COALESCE(a.extra, 'VND') cur FROM team t LEFT JOIN alias a ON a.kind = 'team' AND a.id = t.id ORDER BY 3)`),
    put(`SELECT 'live:accounts', json_group_array(json_object('platform', platform, 'account_id', account_id,
      'name', COALESCE(NULLIF(name, ''), account_id), 'team_uuid', team_id, 'employee_uuid', person_id, 'currency', 'VND')) FROM account WHERE COALESCE(off, 0) = 0`),
    // Cost or orders no person holds go to one "Chưa nhận diện" line per Team, so totals still add up.
    put(`SELECT 'live:people', json_group_array(json(j)) FROM (
      SELECT j FROM (SELECT json_object('uuid', p.id, 'name', COALESCE(a.name, 'Nhân sự mới'), 'team_uuid', p.team_id, 'ads_code', NULLIF(a.code, ''), 'code', NULLIF(a.code, ''), 'title', p.title, 'rank', 'staff') j
        FROM person p LEFT JOIN alias a ON a.kind = 'person' AND a.id = p.id ORDER BY a.name)
      UNION ALL
      SELECT json_object('uuid', 'unk:' || t, 'name', 'Chưa nhận diện', 'team_uuid', t, 'ads_code', '', 'code', '', 'title', 'Chưa có người giữ mã', 'rank', 'staff') FROM (
        ${UNHELD} UNION SELECT value FROM json_each(COALESCE((SELECT value FROM state WHERE key = 'live:unk_old'), '[]'))
        UNION SELECT value FROM json_each(COALESCE((SELECT value FROM state WHERE key = 'live:unk_mid'), '[]'))))`, today, END),
    // Orders POS sent per day since yesterday: all, still waiting for a price, cancelled, counted as revenue.
    put(`SELECT 'live:intake', json_group_array(json_array(date, n, wait, cancel, ok)) FROM (
      SELECT date, count(*) n, sum(counted = 0 AND status <> '6') wait, sum(status = '6') cancel, sum(counted = 1) ok FROM pos_order WHERE date >= ? GROUP BY date ORDER BY date)`, today),
    // Today's orders for Quản lý đơn hàng, one pass over the day: the 30 newest of each kind (counted, waiting for a price or cancelled;
    // held by a person or not). The demo stores no buyer data, so none leaves here. The Ads code on an order goes out as
    // its holder's invented code; a code nobody holds only as "there is one".
    put(`SELECT 'live:orders', json_group_array(json_array(id, team_id, person_id, CASE WHEN COALESCE(ads_code, '') = '' THEN ''
        ELSE COALESCE((SELECT NULLIF(code, '') FROM alias WHERE kind = 'person' AND id = person_id), '•••') END, created_at, status, counted, CAST(ROUND(value_vnd) AS INTEGER), campaign_ref IS NOT NULL)) FROM (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY CASE WHEN status = '6' THEN 2 ELSE counted END, person_id IS NULL ORDER BY created_at DESC) rn FROM pos_order WHERE date >= ?) WHERE rn <= 30`, ymd(new Date())),
    // What each source answered the last time it was read (one line per source and outcome) and how far each POS shop is read,
    // for Cấu hình kết nối.
    put(`SELECT 'live:sources', json_object(
      'log', json((SELECT json_group_array(json_array(source, CASE WHEN target LIKE '20%..%' THEN target WHEN source = 'pos' THEN ${SHOP('target')}
          ELSE target END, at, rows, ok, ${NOTE})) FROM (
        SELECT source, target, MAX(at) at, rows, ok, note FROM sync_log GROUP BY source, ok, CASE WHEN target LIKE '20%..%' THEN '' ELSE target END))),
      'pos', json((SELECT json_group_array(json_array(${SHOP('shop_id')}, team_id, (SELECT value FROM state WHERE key = 'pos:' || shop_id))) FROM pos_shop)))`),
    // Sources somebody must look at: an ad platform failing (alert.ts), a POS shop not read for half an hour.
    put(`SELECT 'live:alerts', json_group_array(json(j)) FROM (
      SELECT json_object('source', substr(key, 7), 'since', json_extract(value, '$.since'), 'failed', json_extract(value, '$.failed'), 'of', json_extract(value, '$.of'), 'err', json_extract(value, '$.err')) j
        FROM state WHERE key IN ('alert:facebook', 'alert:google')
      UNION ALL
      SELECT json_object('source', 'pos', 'name', ${SHOP('s.shop_id')}, 'behind', ?1 - CAST(k.value AS INTEGER))
        FROM pos_shop s JOIN state k ON k.key = 'pos:' || s.shop_id WHERE ?1 - CAST(k.value AS INTEGER) > ${POS_LATE})`, Math.floor(Date.now() / 1000)),
    // Cấu hình kết nối: every enabled Webcake/LadiPage page with its link (page.key, else the link without https://), its
    // name and today's orders, matched by the order's link.
    // Each of today's orders looks its page up through the index on page.key: the page with its exact link, else the one
    // page of its host. Counted once, before the pages (as a join inside the page list it was counted again for every
    // page: 340,000 rows read a run, past the 5 million a day D1 Free allows). Pages are then reached by their key.
    put(`WITH o AS (SELECT team_id t, page_key k, substr(page_key, 1, instr(page_key || '/', '/') - 1) h, counted, value_vnd, created_at FROM pos_order WHERE date >= ?1 AND page_key IS NOT NULL),
        x AS (SELECT o.*, (SELECT MIN(page_id) FROM page WHERE key = o.k AND team_id = o.t) exact FROM o),
        m AS (SELECT COALESCE(exact, (SELECT CASE WHEN COUNT(DISTINCT key) = 1 THEN MIN(page_id) END FROM page
            WHERE team_id = x.t AND (key = x.h OR (key >= x.h || '/' AND key < x.h || '0')))) page_id, counted, value_vnd, created_at FROM x),
        s AS MATERIALIZED (SELECT page_id, sum(counted = 1) n, CAST(ROUND(sum(CASE WHEN counted = 1 THEN value_vnd ELSE 0 END) * 0.9) AS INTEGER) v, max(created_at) last FROM m WHERE page_id IS NOT NULL GROUP BY page_id)
      SELECT 'live:pages', json_group_array(json_array(p.platform, COALESCE(NULLIF(p.key, ''), replace(replace(p.location, 'https://', ''), 'http://', '')), p.team_id, p.person_id,
        n, v, COALESCE(last, p.last_received_at), COALESCE(NULLIF(p.name, ''), p.key, 'Page'))) FROM (
          SELECT s.page_id id, s.n, s.v, s.last FROM s UNION ALL SELECT page_id, 0, 0, NULL FROM page WHERE enabled AND page_id NOT IN (SELECT page_id FROM s)) z
        JOIN page p ON p.page_id = z.id WHERE p.enabled`, ymd(new Date())), // ADR-0075: revenue shows 90%
    setState(c, 'live:at', c.now))
  const res = await db.batch(stmts); c.used++
  return { lane: 'publish', old, mid, matched: res[0].meta.changes, used: c.used }
}

const join2 = (a = '[]', b = '[]') => a.length <= 2 ? b : b.length <= 2 ? a : a.slice(0, -1) + ',' + b.slice(1)
const join = (...parts: (string | undefined)[]) => parts.reduce<string>((a, b) => join2(a, b), '[]')
/** /api/live: the pieces publish stored, put together as text (nothing is parsed here). */
export async function liveJson(env: Env): Promise<string> {
  const read = async () => new Map<string, string>((await env.DB.prepare("SELECT key, value FROM state WHERE key LIKE 'live:%'").all<{ key: string; value: string }>()).results.map(r => [r.key.slice(5), r.value]))
  let m = await read()
  if (!m.has('at') || !m.has('mid') || !m.has('shop_old')) { await publishTick(env, true); m = await read() }
  return `{"teams":${m.get('teams') ?? '[]'},"people":${m.get('people') ?? '[]'},"accounts":${m.get('accounts') ?? '[]'},"days":${join(m.get('days_old'), m.get('days_mid'), m.get('days_new'))},"acc_days":${join(m.get('acc_old'), m.get('acc_mid'), m.get('acc_new'))},"intake":${join(m.get('intake_mid'), m.get('intake'))},"orders":${m.get('orders') ?? '[]'},"sources":${m.get('sources') ?? 'null'},"alerts":${m.get('alerts') ?? '[]'},"pages":${m.get('pages') ?? '[]'},"synced_at":${JSON.stringify(m.get('at') ?? '')}}`
}
