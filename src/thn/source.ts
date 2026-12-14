// @ts-nocheck
// Where Báo cáo chi phí, Tổng quan and Copilot read their figures.
// On the Cloudflare demo the Worker answers /api/live with real Teams, people and day totals (VND);
// opened as a plain file (or when the API is down) the invented figures are used, so the page always works.
import { TEAMS as FAKE_TEAMS } from '../demo/org'
import { dayCell as fakeCell, reportPeople as fakePeople, jobTitle as fakeTitle, ACCOUNTS as FAKE_ACCOUNTS } from '../demo/crm-data'

async function load() {
  // A mockup build (VITE_LIVE_MOCK) carries invented live figures in the page, so it opens as a plain file.
  const mock = import.meta.env?.VITE_LIVE_MOCK ? globalThis.__LIVE_MOCK__ : null
  if (mock) { const cells = new Map(); for (const [pid, date, count, value, cost] of mock.days) cells.set(`${pid}/${date}`, { count, value, ad_cost: cost, native_value: value }); return { ...mock, cells } }
  if (location.protocol === 'file:') return null
  try {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000)
    const r = await fetch('/api/live', { signal: ctl.signal, credentials: 'same-origin' }); clearTimeout(t)
    if (!r.ok) return null
    const j = await r.json()
    if (!j?.teams?.length) return null
    const cells = new Map()
    for (const [pid, date, count, value, cost] of j.days) cells.set(`${pid}/${date}`, { count, value, ad_cost: cost, native_value: value })
    return { ...j, cells }
  } catch { return null }
}
export const LIVE = await load()
/** Reads /api/live again and swaps the figures in place (the Worker rebuilds them every 10 minutes). */
export async function refresh() { if (!LIVE) return false; const next = await load(); if (!next) return false; Object.assign(LIVE, next); return true }

export const TEAMS = LIVE ? LIVE.teams : FAKE_TEAMS
export const reportPeople = team => LIVE ? LIVE.people.filter(p => p.team_uuid === team) : fakePeople(team)
export const dayCell = (p, date) => LIVE ? LIVE.cells.get(`${p.uuid}/${date}`) ?? null : fakeCell(p, date)
export const jobTitle = p => LIVE ? (p.title || 'Ads') : fakeTitle(p)
export const ACCOUNTS = LIVE ? LIVE.accounts : FAKE_ACCOUNTS
/** "Cập nhật lúc 14:05" on the live demo; empty on invented data. */
export const SYNCED_AT = LIVE?.synced_at ?? ''
