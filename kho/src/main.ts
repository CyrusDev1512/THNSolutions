// npm start: the tool on this machine (http://127.0.0.1:<port>/). config.json lists the Teams and who may open the
// page; POS keys are typed in on the page and kept in data/keys, one private file per shop.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { type LocalPerson, local_people } from './erp.js'
import { start } from './start.js'
import type { Team } from './tool.js'

const home = resolve(import.meta.dirname, '..')
const c = JSON.parse(readFileSync(process.env.STOCK_TOOL_CONFIG ?? resolve(home, 'config.json'), 'utf8'))
for (const f of ['port', 'every_minutes', 'low_days']) if (!(Number.isFinite(c[f]) && c[f] > 0)) throw new Error('Cấu hình sai: ' + f)
const teams: Team[] = c.teams, people: LocalPerson[] = c.people?.length ? c.people : [{ name: 'Quản trị', role: 'owner' }]
if (!Array.isArray(teams) || !teams.length || !teams.every(t => typeof t?.uuid === 'string' && typeof t?.name === 'string')) throw new Error('Cấu hình sai: teams')
const erp = local_people(teams, people)
start({
  data: resolve(home, 'data'), port: c.port, every_ms: c.every_minutes * 60_000, low_days: c.low_days, erp,
  quick: people.map((p, i) => ({ label: p.name, enter: () => erp.login(String(i), '') })),
})
console.log(`Kho đang chạy: http://127.0.0.1:${c.port}/`)
