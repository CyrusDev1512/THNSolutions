// @ts-nocheck
// Where Báo cáo chi phí, Tổng quan and Copilot read their figures.
// On the Cloudflare demo the Worker answers /api/live with real Teams, people and day totals (VND);
// opened as a plain file (or when the API is down) the invented figures are used, so the page always works.
import { TEAMS as FAKE_TEAMS } from '../demo/org'
import { dayCell as fakeCell, reportPeople as fakePeople, jobTitle as fakeTitle, ACCOUNTS as FAKE_ACCOUNTS } from '../demo/crm-data'

// 16/12/2026: on the Worker, a failed read used to fall back to the invented figures without a word, so by evening (D1
// Free out of its reads for the day) every CRM figure was invented. Now the page says so and covers the figures.
// Gói chuyển máy chủ (cloud/src/handoff.ts, cloud/HANDOFF.md): offered whenever D1 is out of reads.
const HANDOFF = `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
  <a href="/api/handoff" download style="border:1px solid #cbd5e1;border-radius:9px;padding:7px 12px;color:#0f172a;text-decoration:none;font-weight:600;font-size:13px">Tải dữ liệu KV</a>
  <a href="/handoff/thn-worker.zip" download style="border:1px solid #cbd5e1;border-radius:9px;padding:7px 12px;color:#0f172a;text-decoration:none;font-weight:600;font-size:13px">Tải Worker</a>
  <a href="/handoff/HANDOFF.md" target="_blank" rel="noopener" style="border:1px solid #cbd5e1;border-radius:9px;padding:7px 12px;color:#0f172a;text-decoration:none;font-weight:600;font-size:13px">Hướng dẫn chuyển máy chủ</a></div>`
let failed = '', stale = ''
async function load() {
  // A mockup build (VITE_LIVE_MOCK) carries invented live figures in the page, so it opens as a plain file.
  const mock = import.meta.env?.VITE_LIVE_MOCK ? globalThis.__LIVE_MOCK__ : null
  if (mock) { const cells = new Map(); for (const [pid, date, count, value, cost] of mock.days) cells.set(`${pid}/${date}`, { count, value, ad_cost: cost, native_value: value }); return { ...mock, cells } }
  if (location.protocol === 'file:') return null
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000)
    const r = await fetch('/api/live', { signal: ctl.signal, credentials: 'same-origin' }); clearTimeout(t)
    if (r.status === 401) { location.href = '/'; return null } // signed out: back to the sign-in page
    if (!r.ok) { failed = r.status === 503 ? 'limit' : 'down'; return null }
    const j = await r.json()
    if (!j?.teams?.length) { failed = 'down'; return null }
    if (j.stale) stale = j.synced_at || '-'
    const cells = new Map()
    for (const [pid, date, count, value, cost] of j.days) cells.set(`${pid}/${date}`, { count, value, ad_cost: cost, native_value: value })
    return { ...j, cells }
  } catch { failed = 'down'; return null }
}
export const LIVE = await load()
if (failed) noFigures(failed)
else if (stale) staleBar(stale)

/** D1 out of reads: the Worker sent the last figures it kept (KV). Shown, with their time, never as live ones. */
function staleBar(at: string) {
  const t = Date.parse(at), when = isNaN(t) ? '' : new Date(t + 7 * 3600e3).toISOString().replace(/^\d{4}-(\d\d)-(\d\d)T(\d\d:\d\d).*/, '$3 ngày $2/$1')
  const el = document.createElement('div')
  el.id = 'staleLive'
  el.setAttribute('role', 'status')
  el.style.cssText = 'position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:2147483000;max-width:min(640px,92vw);background:#fef3c7;color:#78350f;border:1px solid #fcd34d;border-radius:12px;padding:10px 14px;font:14px/1.45 "Be Vietnam Pro",system-ui,sans-serif;box-shadow:0 10px 30px rgba(15,23,42,.18)'
  el.innerHTML = `<div>Đang xem số liệu lúc <b>${when || 'lần dựng cuối'}</b>. Máy chủ đã dùng hết lượt đọc dữ liệu của hôm nay, số mới có lại lúc 07:00 sáng; chưa sửa được cấu hình.</div>${HANDOFF}`
  const add = () => document.body.appendChild(el)
  document.body ? add() : addEventListener('DOMContentLoaded', add)
}


/** Covers the page: no invented figure may pass for the real ones. */
function noFigures(why: string) {
  const el = document.createElement('div')
  el.id = 'noLive'
  el.setAttribute('role', 'alertdialog')
  el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:rgba(15,23,42,.55);backdrop-filter:blur(8px);font:15px/1.5 "Be Vietnam Pro",system-ui,sans-serif'
  const msg = why === 'limit'
    ? ['Tạm chưa có số liệu thật', 'Máy chủ đã dùng hết lượt đọc dữ liệu miễn phí của hôm nay. Số liệu mở lại lúc 07:00 sáng.']
    : ['Chưa đọc được số liệu thật', 'Máy chủ chưa trả lời. Thử lại sau ít phút.']
  el.innerHTML = `<div style="width:min(420px,90vw);background:#fff;color:#0f172a;border-radius:16px;padding:24px;box-shadow:0 20px 50px rgba(15,23,42,.3)">
    <div style="font-weight:700;font-size:17px;margin-bottom:6px">${msg[0]}</div>
    <div style="color:#475569;margin-bottom:18px">${msg[1]}</div>
    <button type="button" style="border:0;border-radius:10px;padding:10px 16px;background:#1d4ed8;color:#fff;font:inherit;font-weight:600;cursor:pointer">Thử lại</button>${why === 'limit' ? HANDOFF : ''}</div>`
  el.querySelector('button')!.addEventListener('click', () => location.reload())
  const add = () => document.body.appendChild(el)
  document.body ? add() : addEventListener('DOMContentLoaded', add)
}
/** Reads /api/live again and swaps the figures in place (the Worker rebuilds them every 10 minutes). */
export async function refresh() { if (!LIVE) return false; const next = await load(); if (!next) return false; Object.assign(LIVE, next); return true }

export const TEAMS = LIVE ? LIVE.teams : FAKE_TEAMS
export const reportPeople = team => LIVE ? LIVE.people.filter(p => p.team_uuid === team) : fakePeople(team)
export const dayCell = (p, date) => LIVE ? LIVE.cells.get(`${p.uuid}/${date}`) ?? null : fakeCell(p, date)
export const jobTitle = p => LIVE ? (p.title || 'Ads') : fakeTitle(p)
export const ACCOUNTS = LIVE ? LIVE.accounts : FAKE_ACCOUNTS
/** "Cập nhật lúc 14:05" on the live demo; empty on invented data. */
export const SYNCED_AT = LIVE?.synced_at ?? ''
