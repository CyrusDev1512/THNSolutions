// Kiểm nguồn dữ liệu của THN: số THN đang lưu (Cloudflare D1) so với số hỏi thẳng Facebook, Google, POS ngay lúc chạy.
// Chỉ đọc: GET/search ở nguồn, SELECT ở D1. Khóa lấy từ .dev.vars và không bao giờ được in ra.
// Chỉ in tên thay thế (bảng alias), như màn Cấu hình kết nối; không in tên thật, khóa hay thông tin khách.
//   node kiem-nguon.mjs [số tài khoản mỗi nguồn, mặc định 8] [số phút đơn POS, mặc định 30]
import { readFileSync, existsSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createSign } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const TOP = Number(process.argv[2]) || 8, MINUTES = Number(process.argv[3]) || 30
const VARS = Object.fromEntries(readFileSync(join(HERE, '.dev.vars'), 'utf8').split(/\r?\n/).map(l => l.match(/^(\w+)=(.*)$/)).filter(Boolean).map(m => [m[1], m[2].trim().replace(/^'(.*)'$/s, '$1').replace(/^"(.*)"$/s, '$1')]))
const json = (k, d) => { try { return JSON.parse(VARS[k] ?? '') } catch { return d } }
const FB = json('FB_TOKENS', {}), GG = json('GOOGLE_CREDS', {}), POS = json('POS_KEYS', [])
const DEV = existsSync(join(HERE, 'secrets/google.devtoken')) ? readFileSync(join(HERE, 'secrets/google.devtoken'), 'utf8').trim() : ''
const secrets = [...Object.values(FB).flat(), ...POS.map(p => p.api_key), DEV, VARS.SYNC_KEY].filter(s => typeof s === 'string' && s.length > 8)
const safe = s => secrets.reduce((t, k) => t.split(k).join('***'), String(s)) // an error text never carries a key

const VN = t => new Date(t + 7 * 3_600_000).toISOString()
const utc = s => s ? Date.parse(/[zZ]|[+-]\d\d:?\d\d$/.test(String(s).slice(10)) ? s : s + 'Z') : 0 // POS writes UTC without a zone
const day = VN(Date.now() - 86_400_000).slice(0, 10), hm = t => VN(t).slice(11, 16), dm = d => d.slice(8, 10) + '/' + d.slice(5, 7)
const num = (n, d = 2) => Number(n).toLocaleString('vi-VN', { maximumFractionDigits: d })
const pad = (s, n) => { s = String(s); return s.length > n ? s.slice(0, n - 1) + '…' : s.padEnd(n) }
const C = process.stdout.isTTY ? { ok: s => `\x1b[32m${s}\x1b[0m`, bad: s => `\x1b[31m${s}\x1b[0m`, dim: s => `\x1b[90m${s}\x1b[0m`, b: s => `\x1b[1m${s}\x1b[0m` } : { ok: s => s, bad: s => s, dim: s => s, b: s => s }
const tally = { ok: 0, later: 0, off: 0 }
const mark = v => (v === 'KHỚP' || v.startsWith('≈') ? (tally.ok++, C.ok(v)) : v.startsWith('THN chưa') ? (tally.later++, C.dim(v)) : (tally.off++, C.bad(v)))

/** SELECT on the remote D1 through wrangler (read only). */
function d1(sql) {
  const out = execFileSync(process.execPath, [join(HERE, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'thn-demo', '--remote', '--json', '--command', sql], { cwd: HERE, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const res = JSON.parse(out.slice(out.indexOf('[')))
  d1.read = (d1.read ?? 0) + res.reduce((n, r) => n + (r.meta?.rows_read ?? 0), 0) // D1 Free reads are counted per row: keep this small
  return res.map(r => r.results)
}

console.log(`\n${C.b('THN · Kiểm nguồn dữ liệu')}  ${VN(Date.now()).slice(0, 16).replace('T', ' ')}`)
console.log(C.dim('Bên trái: số THN đang lưu trên Cloudflare. Bên phải: số hỏi thẳng nguồn ngay lúc này. Chỉ đọc.\n'))

const [accounts, shops, teams] = d1(`
  SELECT a.platform, a.account_id, a.team_id, a.login, COALESCE(al.name, 'Tài khoản mới') name, COALESCE(al.code, '') code,
    (SELECT SUM(spend) FROM cost_day c WHERE c.platform = a.platform AND c.account_id = a.account_id AND c.date = '${day}') spend,
    (SELECT MAX(currency) FROM cost_day c WHERE c.platform = a.platform AND c.account_id = a.account_id AND c.date = '${day}') cur,
    (SELECT MAX(updated_at) FROM cost_day c WHERE c.platform = a.platform AND c.account_id = a.account_id AND c.date = '${day}') read_at
  FROM account a LEFT JOIN alias al ON al.kind = 'account' AND al.id = a.platform || ':' || a.account_id;
  SELECT s.shop_id, s.team_id, COALESCE(al.name, 'Shop') name, (SELECT value FROM state WHERE key = 'pos:' || s.shop_id) read_to
  FROM pos_shop s LEFT JOIN alias al ON al.kind = 'shop' AND al.id = s.shop_id;
  SELECT id, name FROM alias WHERE kind = 'team'`)
const team = new Map(teams.map(t => [t.id, t.name]))
const busiest = p => accounts.filter(a => a.platform === p && a.spend > 0).sort((a, b) => b.spend - a.spend)
// Equal to the cent is KHỚP. A few cents to 0.1% is ≈ KHỚP: the platform still adds late clicks to a closed day after THN read it.
const verdict = (a, b) => Math.abs(a - b) <= 0.01 ? 'KHỚP' : Math.abs(a - b) <= Math.max(0.02, Math.abs(b) * 0.001) ? `≈ KHỚP (${b > a ? '+' : '−'}${num(Math.abs(b - a))})` : 'LỆCH'
const at = a => a.read_at ? hm(utc(a.read_at)) : '—'

// ---- 1. Facebook Ads
const fb = busiest('facebook')
console.log(`${C.b('1. Facebook Ads')}  ${C.dim('graph.facebook.com · chi phí ngày ' + dm(day) + ` · ${Math.min(TOP, fb.length)}/${accounts.filter(a => a.platform === 'facebook').length} tài khoản có chi phí lớn nhất`)}`)
console.log(C.dim(`   ${pad('Team', 10)}${pad('Tài khoản', 11)}${pad('Mã', 20)}${'THN lưu'.padStart(16)}${'lúc'.padStart(7)}${'Facebook trả'.padStart(16)}`))
for (const a of fb.slice(0, TOP)) {
  let got = null, err = ''
  for (const token of FB[a.team_id] ?? []) {
    const q = new URLSearchParams({ level: 'account', fields: 'spend,account_currency', time_range: JSON.stringify({ since: day, until: day }) })
    const r = await fetch(`https://graph.facebook.com/v26.0/${a.account_id.startsWith('act_') ? a.account_id : 'act_' + a.account_id}/insights?${q}`, { headers: { authorization: `Bearer ${token}` } })
    const j = await r.json().catch(() => ({}))
    if (r.ok) { got = { spend: Number(j.data?.[0]?.spend ?? 0), cur: j.data?.[0]?.account_currency ?? a.cur }; break }
    err = `lỗi ${r.status} ${j?.error?.code ?? ''}`
  }
  const v = got === null ? (err || 'không có token') : verdict(a.spend, got.spend)
  console.log(`   ${pad(team.get(a.team_id) ?? '', 10)}${pad(a.name, 11)}${pad(a.code, 20)}${(num(a.spend) + ' ' + a.cur).padStart(16)}${at(a).padStart(7)}${(got ? num(got.spend) + ' ' + got.cur : '—').padStart(16)}  ${mark(safe(v))}`)
}

// ---- 2. Google Ads
const b64 = s => Buffer.from(s).toString('base64url')
async function googleToken(key) {
  const now = Math.floor(Date.now() / 1000), head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: key.private_key_id }))
  const claim = b64(JSON.stringify({ iss: key.client_email, scope: 'https://www.googleapis.com/auth/adwords', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }))
  const sig = createSign('RSA-SHA256').update(`${head}.${claim}`).sign(key.private_key, 'base64url')
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${head}.${claim}.${sig}` }) })
  const j = await r.json().catch(() => ({}))
  if (!j.access_token) throw new Error(`đăng nhập Google lỗi ${r.status}`)
  return j.access_token
}
const gg = busiest('google'), ggTokens = new Map()
console.log(`\n${C.b('2. Google Ads')}  ${C.dim('googleads.googleapis.com · chi phí ngày ' + dm(day) + ` · ${Math.min(TOP, gg.length)}/${accounts.filter(a => a.platform === 'google').length} tài khoản có chi phí lớn nhất`)}`)
if (gg.length) console.log(C.dim(`   ${pad('Team', 10)}${pad('Tài khoản', 11)}${pad('Mã', 20)}${'THN lưu'.padStart(16)}${'lúc'.padStart(7)}${'Google trả'.padStart(16)}`))
for (const a of gg.slice(0, TOP)) {
  const cr = GG[a.team_id]
  let got = null, v
  try {
    if (!cr) throw new Error('không có khóa Google')
    if (!ggTokens.has(a.team_id)) ggTokens.set(a.team_id, googleToken(cr.key))
    const headers = { authorization: `Bearer ${await ggTokens.get(a.team_id)}`, 'login-customer-id': String(a.login || cr.mcc).replace(/-/g, ''), 'content-type': 'application/json' }
    if (cr.developer || DEV) headers['developer-token'] = cr.developer || DEV
    const r = await fetch(`https://googleads.googleapis.com/v26/customers/${String(a.account_id).replace(/-/g, '')}/googleAds:search`, { method: 'POST', headers, body: JSON.stringify({ query: `SELECT metrics.cost_micros FROM customer WHERE segments.date = '${day}'` }) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(`lỗi ${r.status}`)
    got = (j.results ?? []).reduce((s, x) => s + Number(x.metrics?.costMicros ?? 0) / 1e6, 0)
    v = verdict(a.spend, got)
  } catch (e) { v = e.message }
  console.log(`   ${pad(team.get(a.team_id) ?? '', 10)}${pad(a.name, 11)}${pad(a.code, 20)}${(num(a.spend) + ' ' + a.cur).padStart(16)}${at(a).padStart(7)}${(got === null ? '—' : num(got) + ' ' + a.cur).padStart(16)}  ${mark(safe(v))}`)
}
if (!gg.length) console.log(C.dim('   Không có tài khoản Google nào có chi phí ngày ' + dm(day) + '.'))

// ---- 3. POS Pancake
const STATUS = { 0: 'Mới', 17: 'Chờ xác nhận', 11: 'Chờ hàng', 12: 'Chờ in', 13: 'Đã in', 20: 'Đã mua', 1: 'Đã xác nhận', 8: 'Đang đóng hàng', 9: 'Chờ lấy hàng', 2: 'Đã gửi', 3: 'Đã nhận', 16: 'Đã thu tiền', 4: 'Đang hoàn', 15: 'Hoàn một phần', 5: 'Đã hoàn', 6: 'Đã hủy', 7: 'Đã xóa' }
console.log(`\n${C.b('3. POS Pancake')}  ${C.dim(`pos.pages.fm · đơn cập nhật trong ${MINUTES} phút qua`)}`)
const asked = []
for (const s of shops) {
  const key = POS.find(p => p.shop_id === s.shop_id)?.api_key
  if (!key) { console.log(`   ${team.get(s.team_id) ?? ''} · ${s.name}: không có khóa POS`); continue }
  const end = Math.floor(Date.now() / 1000), q = new URLSearchParams({ api_key: key, page_number: '1', page_size: '50', updateStatus: 'updated_at', startDateTime: String(end - MINUTES * 60), endDateTime: String(end) })
  for (const f of ['id', 'system_id', 'inserted_at', 'updated_at', 'status']) q.append('fields[]', f)
  const r = await fetch(`https://pos.pages.fm/api/v1/shops/${s.shop_id}/orders?${q}`), j = await r.json().catch(() => ({}))
  asked.push({ s, ok: r.ok && j.success !== false, orders: j.data ?? [], total: Number(j.total_entries ?? (j.data ?? []).length), status: r.status })
}
const ids = asked.flatMap(x => x.orders.map(o => `'${String(o.system_id ?? o.id).replace(/'/g, '')}'`))
const kept = new Map(ids.length ? d1(`SELECT id, status FROM pos_order WHERE id IN (${ids.join(',')})`)[0].map(o => [o.id, o.status]) : [])
for (const { s, ok, orders, total, status } of asked) {
  const to = Number(s.read_to) * 1000 || 0
  console.log(`   ${C.b(`${team.get(s.team_id) ?? ''} · ${s.name}`)}  ${C.dim(`THN đã đọc tới ${to ? hm(to) : '—'}`)}`)
  if (!ok) { console.log(`   ${C.bad('POS trả lỗi ' + status)}`); tally.off++; continue }
  if (!orders.length) { console.log(C.dim('   Không có đơn nào cập nhật trong khoảng này.')); continue }
  console.log(C.dim(`   POS trả ${total} đơn${total > orders.length ? `, xem ${orders.length} đơn mới nhất` : ''}. 6 đơn đầu:`))
  console.log(C.dim(`   ${pad('Mã đơn', 10)}${pad('Đặt lúc', 13)}${pad('POS', 15)}${pad('THN', 15)}`))
  orders.forEach((o, n) => {
    const id = String(o.system_id ?? o.id), have = kept.get(id), later = utc(o.updated_at ?? o.inserted_at) > to
    const v = have === undefined ? (later ? 'THN chưa đọc tới' : 'THN THIẾU') : String(have) === String(o.status) ? 'KHỚP' : later ? 'THN chưa đọc bản mới' : 'LỆCH'
    const line = `   ${pad(o.id, 10)}${pad(o.inserted_at ? VN(utc(o.inserted_at)).slice(5, 16).replace('T', ' ').replace(/^(\d\d)-(\d\d)/, '$2/$1') : '', 13)}${pad(STATUS[o.status] ?? o.status, 15)}${pad(have === undefined ? '—' : STATUS[have] ?? have, 15)}${mark(v)}`
    if (n < 6) console.log(line)
  })
}

console.log(`\n${C.b('Tổng')}: ${C.ok(tally.ok + ' khớp')} · ${tally.later} mới hơn lần THN đọc cuối · ${tally.off ? C.bad(tally.off + ' lệch hoặc lỗi') : '0 lệch'}`)
if (process.env.KIEM_DEBUG) console.log(C.dim(`D1: ${d1.read} dòng đọc`))
console.log(C.dim('Tự kiểm bằng mắt: mở trình quản lý quảng cáo hoặc POS, tìm cùng ngày, cùng mã đơn ở trên.\n'))
