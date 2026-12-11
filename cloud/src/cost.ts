// Spend rows of the ad accounts one tick read, written by two statements whatever the number of rows: the rows travel
// as one JSON text and D1 unpacks them (binding each row costs Worker CPU; Workers Free allows 10 ms a run).
// A row that did not change costs no write (100,000 rows written a day).
import { campaignOwner } from './attrib'
import { refsOf, vnd, type Ctx } from './util'

export type CostRow = { date: string; campaign_id: string; name: string; spend: number; cur: string }
type Account = { account_id: string; team_id: string; person_id: string | null }

const F = (i: number) => `json_extract(value, '$[${i}]')`
const UPSERT = `INSERT INTO cost_day SELECT ?1, ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(F).join(', ')}, ?2 FROM json_each(?3) WHERE true
  ON CONFLICT (platform, account_id, date, campaign_id) DO UPDATE SET campaign_name = excluded.campaign_name, spend = excluded.spend,
    currency = excluded.currency, spend_vnd = excluded.spend_vnd, team_id = excluded.team_id, person_id = excluded.person_id, updated_at = excluded.updated_at
  WHERE cost_day.spend IS NOT excluded.spend OR cost_day.spend_vnd IS NOT excluded.spend_vnd
     OR cost_day.campaign_name IS NOT excluded.campaign_name OR cost_day.person_id IS NOT excluded.person_id`
// Rows the platform no longer returns for an account that was read go away.
const PRUNE = `DELETE FROM cost_day WHERE platform = ?1 AND date BETWEEN ?2 AND ?3 AND account_id IN (SELECT value FROM json_each(?4))
  AND account_id || '/' || date || '/' || campaign_id NOT IN (SELECT ${F(0)} || '/' || ${F(1)} || '/' || ${F(2)} FROM json_each(?5))`

/** `read`: the accounts that answered, each with its rows for [from, to]. */
export function costStmts(c: Ctx, platform: string, read: [Account, CostRow[]][], from: string, to: string) {
  if (!read.length) return []
  const rows: unknown[][] = []
  for (const [a, list] of read) {
    const refs = refsOf(c, a.team_id)
    for (const r of list) rows.push([a.account_id, r.date, r.campaign_id, r.name, r.spend, r.cur, vnd(c, a.team_id, r.date, r.spend, r.cur), a.team_id, a.person_id ?? campaignOwner(r.name, refs)])
  }
  const db = c.env.DB, text = JSON.stringify(rows)
  return [db.prepare(PRUNE).bind(platform, from, to, JSON.stringify(read.map(x => x[0].account_id)), text), db.prepare(UPSERT).bind(platform, c.now, text)]
}
