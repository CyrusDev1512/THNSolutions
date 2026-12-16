// Gói chuyển máy chủ → SQL cho D1 của tài khoản Cloudflare mới (xem HANDOFF.md). Không cần thư viện.
//   node restore_handoff.mjs thn-handoff-YYYYMMDD-HHMM.json
// Ghi ra: restore.sql (bảng cấu hình + trạng thái cron) và live.json (số liệu cuối, để nạp vào KV LIVE).
// Đơn POS và chi phí không có trong gói: con trỏ POS được đặt về đầu tháng để cron đọc lại từ POS.
import fs from 'node:fs'

const file = process.argv[2]
if (!file) { console.error('Cách dùng: node restore_handoff.mjs <tệp thn-handoff-*.json>'); process.exit(1) }
let pack
try { pack = JSON.parse(fs.readFileSync(file, 'utf8')) } catch (e) { console.error('Không đọc được tệp gói: ' + e.message); process.exit(1) }
if (pack.kind !== 'thn-handoff' || !pack.config?.tables) { console.error('Tệp này không phải gói THN hoặc chưa có phần config.'); process.exit(1) }

const lit = v => v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`
const out = ['-- THN restore from ' + pack.made_at + ' (config at ' + pack.config.at + ')']
let rows = 0
for (const [table, list] of Object.entries(pack.config.tables)) {
  if (table === 'state') continue
  for (const r of list) {
    const cols = Object.keys(r)
    out.push(`INSERT OR REPLACE INTO ${table} (${cols.map(c => `"${c}"`).join(', ')}) VALUES (${cols.map(c => lit(r[c])).join(', ')});`)
    rows++
  }
}
// Cron state: shop names and the first day shown stay; POS read positions go back to the 1st of this month (Vietnam
// time) so the month's orders are read again from POS; the ads cycle starts over.
const vn = new Date(Date.now() + 7 * 3600e3), monthStart = Math.floor((Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), 1) - 7 * 3600e3) / 1000)
for (const { key, value } of pack.config.tables.state ?? []) {
  if (key.startsWith('posw:') || key === 'ads' || key.startsWith('alert:')) continue
  const v = key.startsWith('pos:') ? String(monthStart) : value
  out.push(`INSERT OR REPLACE INTO state (key, value) VALUES (${lit(key)}, ${lit(v)});`); rows++
}
fs.writeFileSync('restore.sql', out.join('\n') + '\n')
if (pack.live) fs.writeFileSync('live.json', JSON.stringify(pack.live))
console.log(`restore.sql: ${rows} dòng (giới hạn ghi D1 Free 100.000 dòng/ngày)` + (pack.live ? '\nlive.json: số liệu cuối lúc ' + pack.live.synced_at : '\nGói không có số liệu cuối (live).'))
