// @ts-nocheck
// One set of names for the whole THN page. The sample ERP screens were written with invented people (THN004 Nguyễn Đức
// Long, …). On the Worker (LIVE) the CRM shows the invented names the Worker gives the real people, so the ERP must show
// those same names: each sample person stands for the live person at the same place in the same Team (people of a Team
// in a fixed order: Ads code, then name). The sample office staff (no Ads code) keep their names. Off the Worker nothing
// changes.
import { LIVE } from './source'
import { setOutMap } from '../demo/server'

/** The sample roster in its order: [Team, [[name, staff code, Ads code]]] (office staff have no Ads code). */
export const DEMO = [
  ['Việt Nam', [['Nguyễn Đức Long', 'THN004', 'LONG'], ['Võ Thị Mai', 'THN005', 'MAI01'], ['Đặng Quốc Bảo', 'THN006', 'BAO02'], ['Hoàng Gia Huy', 'THN007', 'HUY03'],
    ['Bùi Thanh Tâm', 'THN008', 'TAM'], ['Đỗ Khánh Vy', 'THN010', 'VY05'], ['Tạ Quỳnh Anh', 'THN011', 'ANH06']]],
  ['Thái Lan', [['Lý Bảo Ngọc', 'THN012', 'NGOC'], ['Ngô Phương Linh', 'THN013', 'LINH07'], ['Cao Minh Đức', 'THN014', 'DUC08'], ['Trịnh Hải Nam', 'THN015', 'NAM09'], ['Vũ Thu Hà', 'THN016', 'HA10'],
    ['Trịnh Văn Khoa', '', 'KHOA'], ['Mai Anh Tuấn', '', 'TUAN07']]], // these two only in the ERP app's sample data
  ['Malaysia', [['Phan Hải Yến', 'THN017', 'YEN'], ['Đinh Quang Huy', 'THN018', 'QHUY11'], ['Mai Thanh Tùng', 'THN019', 'TUNG12'], ['Dương Mỹ Linh', 'THN020', 'MLINH13']]],
]

const realP = p => !String(p.uuid).startsWith('unk:') && !/^Chưa/.test(p.name ?? '')
/** The live Teams that have people, each with its people in the fixed order. */
export const LIVE_TEAMS = !LIVE ? [] : LIVE.teams.map(t => ({ ...t, people: LIVE.people.filter(p => p.team_uuid === t.uuid && realP(p))
  .sort((a, b) => String(a.ads_code ?? '~').localeCompare(String(b.ads_code ?? '~')) || a.name.localeCompare(b.name)) })).filter(t => t.people.length)

/** sample name → live person ({ name, ads_code }) */
export const BY_NAME = new Map()
for (const [team, rows] of DEMO) { const t = LIVE_TEAMS.find(x => x.name === team); if (t) rows.forEach(([n], i) => { if (t.people[i]) BY_NAME.set(n, t.people[i]) }) }

const RX = BY_NAME.size ? new RegExp([...BY_NAME.keys()].sort((a, b) => b.length - a.length).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g') : null
/** A string with every sample person's name swapped for the live one. */
export const rn = s => typeof s === 'string' && RX ? s.replace(RX, m => BY_NAME.get(m).name) : s
/** The same, through arrays and plain objects (a copy). */
export const rnDeep = v => !RX ? v : typeof v === 'string' ? rn(v) : Array.isArray(v) ? v.map(rnDeep)
  : v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, rnDeep(x)])) : v

// The ERP app under the THN screens reads the demo API: its answers get the same names.
if (RX) setOutMap(rnDeep)

/** Head counts for the ERP screens: everyone (with the CEO), those with an Ads code, the Teams. Off the Worker: 22, 16, 3. */
const OFFICE = 5
const live = LIVE_TEAMS.length > 0, missing = DEMO.filter(([t]) => !LIVE_TEAMS.some(x => x.name === t))
const adsN = live ? LIVE_TEAMS.reduce((a, t) => a + Math.max(t.people.length, DEMO.find(([x]) => x === t.name)?.[1].length ?? 0), 0) + missing.reduce((a, [, r]) => a + r.length, 0) : 16
export const COUNT = { people: live ? 1 + OFFICE + adsN : 22, ads: adsN, teams: live ? LIVE_TEAMS.length + missing.length : 3 }
