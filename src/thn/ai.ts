// @ts-nocheck
// THN Copilot on Cloudflare Workers AI (user 12/12/2026). The page sends the question with a compact table of the
// figures it shows (Teams, people, month and day totals, today's state); the Worker asks the model and returns the text.
// The model only reads this table: it computes nothing on its own and changes nothing. On any failure the page keeps
// the rule answers it had before.
import { TEAMS, reportPeople, dayCell, LIVE } from './source'
import { mkLine } from './market'

const vnDate = (d = new Date()) => new Date(d.getTime() + 7 * 3600e3).toISOString().slice(0, 10)
const ymd = d => d.toISOString().slice(0, 10)
const LIMIT = 30
const pc = (c, s) => s ? (c / s * 100).toFixed(1).replace('.', ',') + '%' : '—'

/** Every day from the first of last month to today (VN). */
function days() {
  const t = vnDate(), [y, m] = t.split('-').map(Number), out = []
  for (let d = new Date(Date.UTC(m === 1 ? y - 1 : y, m === 1 ? 11 : m - 2, 1)); ymd(d) <= t; d.setUTCDate(d.getUTCDate() + 1)) out.push(ymd(d))
  return out
}

/** The figures as plain text lines, the only thing the model may answer from. */
export function aiContext({ screen = '', todo = [], product = 'crm', erp = [] } = {}) {
  const D = days(), L = [], month = d => d.slice(0, 7)
  L.push(`Hôm nay: ${vnDate()} (giờ Việt Nam). Sản phẩm đang mở: THN ${product === 'erp' ? 'ERP' : 'CRM'}. Màn đang mở: ${screen || 'Tổng quan'}. Ngưỡng %CPQC: ${LIMIT}%.`)
  L.push('Đơn vị tiền: đồng (VND). Doanh số đã là số hiển thị trên THN. %CPQC = chi phí quảng cáo / doanh số × 100.')
  if (LIVE) L.push(`Số lấy từ hệ thống lúc ${LIVE.synced_at}. Có số từ ${LIVE.days.reduce((a, r) => r[1] < a ? r[1] : a, '9999')} tới nay; trước ngày đó chưa có số.`)
  const months = new Map(), rank = []
  L.push('', '# Nhân sự: Team | tên | theo tháng (doanh số, chi phí QC, đơn, %CPQC) | theo ngày tháng này (ngày:doanh số/chi phí/đơn)')
  for (const t of TEAMS) for (const p of reportPeople(t.uuid)) {
    const by = new Map(), daily = []
    for (const d of D) {
      const c = dayCell(p, d); if (!c || !(c.value || c.ad_cost || c.count)) continue
      const k = month(d), x = by.get(k) ?? [0, 0, 0]; x[0] += c.value || 0; x[1] += c.ad_cost || 0; x[2] += c.count || 0; by.set(k, x)
      const tm = months.get(t.name + '|' + k) ?? [0, 0, 0]; tm[0] += c.value || 0; tm[1] += c.ad_cost || 0; tm[2] += c.count || 0; months.set(t.name + '|' + k, tm)
      if (k === month(vnDate())) daily.push(`${d.slice(8)}:${Math.round(c.value || 0)}/${Math.round(c.ad_cost || 0)}/${c.count || 0}`)
    }
    if (!by.size) continue
    for (const [k, x] of by) rank.push({ k, name: p.name, team: t.name, s: x[0], c: x[1], n: x[2] })
    L.push(`${t.name} | ${p.name} | ${[...by].map(([k, x]) => `${k}: ${Math.round(x[0])}, ${Math.round(x[1])}, ${x[2]}, ${pc(x[1], x[0])}`).join(' ; ')} | ${daily.join(' ')}`)
  }
  for (const m of [...new Set(rank.map(r => r.k))].sort().reverse()) {
    const r = rank.filter(x => x.k === m), top = (f, n = 5) => [...r].sort((a, b) => f(b) - f(a)).slice(0, n).map((x, i) => `${i + 1}. ${x.name} (${x.team})`).join(', ')
    L.push('', `# Xếp hạng ${m} (đã sắp sẵn, dùng đúng thứ tự này)`, `Chi phí QC cao nhất: ${top(x => x.c)}`, `Doanh số cao nhất: ${top(x => x.s)}`, `Đơn nhiều nhất: ${top(x => x.n)}`,
      `%CPQC cao nhất (có doanh số): ${top(x => x.s ? x.c / x.s : -1)}`, `%CPQC thấp nhất (có doanh số): ${top(x => x.s ? -x.c / x.s : -Infinity)}`)
  }
  L.push('', '# Team theo ngày tháng này: Team | ngày:doanh số/chi phí QC/đơn')
  for (const t of TEAMS) {
    const by = new Map()
    for (const p of reportPeople(t.uuid)) for (const d of D) { if (month(d) !== month(vnDate())) continue; const c = dayCell(p, d); if (!c) continue
      const x = by.get(d) ?? [0, 0, 0]; x[0] += c.value || 0; x[1] += c.ad_cost || 0; x[2] += c.count || 0; by.set(d, x) }
    if (by.size) L.push(`${t.name} | ${[...by].map(([d, x]) => `${d.slice(8)}:${Math.round(x[0])}/${Math.round(x[1])}/${x[2]}`).join(' ')}`)
  }
  L.push('', '# Team theo tháng: Team | tháng | doanh số | chi phí QC | đơn | %CPQC')
  for (const [k, x] of months) { const [team, m] = k.split('|'); L.push(`${team} | ${m} | ${Math.round(x[0])} | ${Math.round(x[1])} | ${x[2]} | ${pc(x[1], x[0])}`) }
  if (LIVE) {
    const i = (LIVE.intake ?? []).find(x => x[0] === vnDate())
    if (i) L.push('', `# Đơn POS hôm nay: ${i[1]} đơn về, ${i[2]} chờ, ${i[3]} hủy, ${i[4]} đã tính`)
    const acc = LIVE.accounts ?? []
    L.push('', `# Nguồn: Facebook Ads ${acc.filter(a => a.platform !== 'google').length} tài khoản, Google Ads ${acc.filter(a => a.platform === 'google').length} tài khoản, POS ${(LIVE.sources?.pos ?? []).length} shop. Chỉ đọc.`)
  }
  L.push(`Sàn thương mại điện tử đã nối: ${mkLine()}. Chưa có số của sàn trong bảng này.`)
  if (erp.length) L.push('', '# THN ERP: yêu cầu, lịch, nhân sự, task', ...erp)
  if (todo.length) L.push('', '# Cần xử lý', ...todo.map(x => `- ${x.t}${x.s ? ' · ' + x.s : ''}`))
  L.push('', '# Các màn. THN ERP: Tổng quan, Yêu cầu (duyệt), Tự động (luồng Khi…thì…), Hướng dẫn, Mở rộng (Bảng tin, Nhân sự, Yêu cầu chi tiết, Lịch, Quản lý Task, Ghi chú, Đổi thưởng). THN CRM: Tổng quan, Đơn hàng, Chi phí (Báo cáo chi phí theo người), Tự động, Hướng dẫn, Mở rộng (Báo cáo chi phí, Quảng cáo, Quản lý đơn hàng, Cấu hình kết nối, Đối soát sàn). THN Kho là trang riêng.')
  return L.join('\n').slice(0, 24000)
}

// Local preview only: lets a test read the exact table the model gets.
if (location.hostname === 'localhost') window.__thnAiCtx = aiContext

const history = []
/** The model's answer as plain text, or null when the Worker or the model is not there. */
export async function aiAsk(q, extra) {
  if (location.protocol === 'file:') return null
  try {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000)
    const r = await fetch('/api/ask', { method: 'POST', signal: ctl.signal, credentials: 'same-origin', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ q: String(q).slice(0, 500), ctx: aiContext(extra), history: history.slice(-4) }) })
    clearTimeout(timer)
    if (!r.ok) return null
    const a = (await r.json())?.answer
    if (typeof a !== 'string' || !a.trim()) return null
    history.push({ role: 'user', content: String(q).slice(0, 500) }, { role: 'assistant', content: a.slice(0, 1500) })
    return a.trim()
  } catch { return null }
}

/** The model's short Markdown (bold, lists, line breaks) as safe HTML. */
export function aiHtml(text) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const inline = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  const out = []; let list = []
  const flush = () => { if (list.length) { out.push(`<ul>${list.map(x => `<li>${inline(x)}</li>`).join('')}</ul>`); list = [] } }
  for (const line of text.split('\n')) {
    const m = /^\s*(?:[-*•]|\d+[.)])\s+(.*)$/.exec(line)
    if (m) { list.push(m[1]); continue }
    flush(); if (line.trim()) out.push(`<div>${inline(line.replace(/^#+\s*/, ''))}</div>`)
  }
  flush(); return out.join('')
}
