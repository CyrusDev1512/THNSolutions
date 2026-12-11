// Shared ERP fixtures: the people of the demo company as ERP sees them (Employee shape), plus a few
// back-office people the approval flows need. Everything here is invented.
import type { Employee, Team } from '../types'
import { ME, PEOPLE, TEAMS, TODAY, iso, type DemoPerson } from './org'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** ERP-only Back Office team (CRM never sees it; it has no Ads market). */
export const BACKOFFICE = { uuid: id(190), code: 'BACKOFFICE', name: 'Back Office', market: '', currency: 'VND' }

/** Back-office people the request flows need (Kế toán, Thủ quỹ, Trợ lý, Mua hàng). ERP-only. */
export const EXTRA: DemoPerson[] = [
  ['Vũ Thị Lan', 'Kế toán thanh toán', '2023-04-03', '1995-03-12'],
  ['Hồ Minh Quân', 'Kế toán tổng hợp', '2022-11-14', '1991-07-07'],
  ['Lâm Ngọc Trâm', 'Thủ quỹ', '2023-08-21', '1996-12-23'],
  ['Kiều Anh Thư', 'Trợ lý CEO', '2024-03-11', '1998-05-16'],
  ['Dương Văn Hùng', 'Trưởng bộ phận mua hàng', '2022-09-05', '1989-10-02'],
  ['Châu Gia Bảo', 'Nhân viên mua hàng', '2025-08-18', '2000-01-27'],
].map(([name, title, joined, birthday], i) => {
  const n = 301 + i
  const username = name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().split(' ').slice(-1)[0] + n
  return { uuid: id(n), code: `THN${String(n - 284).padStart(3, '0')}`, name, username, email: `${username}@thn-demo.vn`, rank: 'staff' as const, title, team_uuid: BACKOFFICE.uuid, ads_code: null, joined_on: joined, birthday }
})

export const ALL: DemoPerson[] = [...PEOPLE, ...EXTRA]
export const byName = (name: string) => ALL.find(p => p.name === name)!
export const person = (uuid: string) => ALL.find(p => p.uuid === uuid) ?? null

// Who holds which seat (used by Yêu cầu, Đổi thưởng, ...).
export const CEO = ME
export const HR = byName('Lê Thu Hà')
export const CHIEF_ACC = byName('Phạm Minh Châu')
export const PAY_ACC = byName('Vũ Thị Lan')
export const GENERAL_ACC = byName('Hồ Minh Quân')
export const TREASURER = byName('Lâm Ngọc Trâm')
export const ASSISTANT = byName('Kiều Anh Thư')
export const PURCHASE_HEAD = byName('Dương Văn Hùng')
export const BUYER = byName('Châu Gia Bảo')

/** Team of a person in ERP: HR/accountants sit in Back Office. */
export const teamUuidOf = (p: DemoPerson) => p.team_uuid ?? (p.rank === 'ceo' ? null : BACKOFFICE.uuid)
export const ERP_TEAMS = [...TEAMS.map(t => ({ ...t, name: t.name.replace(/^Team /, '') })), BACKOFFICE]
export const teamName = (uuid: string | null) => ERP_TEAMS.find(t => t.uuid === uuid)?.name ?? null
export const teamOfPerson = (p: DemoPerson) => teamName(teamUuidOf(p))
export const leaderOfPerson = (p: DemoPerson) => PEOPLE.find(x => x.rank === 'leader' && x.team_uuid === p.team_uuid && x.uuid !== p.uuid) ?? null

// Org-chart details ERP keeps per person (job title drives the Bộ phận grouping of Sơ đồ tổ chức).
const JOB: Record<string, string> = {
  'Võ Thị Mai': 'Ads Facebook', 'Đặng Quốc Bảo': 'Ads Google', 'Hoàng Gia Huy': 'Test',
  'Ngô Phương Linh': 'Ads Facebook', 'Đỗ Khánh Vy': 'Ads TikTok',
  'Lý Bảo Ngọc': 'Ads Facebook', 'Mai Anh Tuấn': 'Ads Google',
  'Cao Minh Đức': 'Ads Facebook', 'Tạ Quỳnh Anh': 'Ads Shopee',
  'Lê Thu Hà': 'HCNS', 'Phạm Minh Châu': 'Kế toán', 'Vũ Thị Lan': 'Kế toán', 'Hồ Minh Quân': 'Kế toán',
  'Lâm Ngọc Trâm': 'Kế toán', 'Kiều Anh Thư': 'HCNS', 'Dương Văn Hùng': 'Mua hàng', 'Châu Gia Bảo': 'Mua hàng',
}
const RANK: Record<string, string> = { ceo: 'ceo', leader: 'leader', hr: 'manager', accountant: 'manager', staff: 'staff' }
const MARKET: Record<string, string> = { VN1: 'VN', VN2: 'VN', TH: 'TH', MY: 'MY' }
export const JOB_TITLES = ['Ads Facebook', 'Ads Google', 'Ads TikTok', 'Ads Shopee', 'Test', 'Sale', 'Vận hành', 'Kế toán', 'HCNS', 'Mua hàng']
const daysSince = (date: string) => Math.round((TODAY.getTime() - new Date(date).getTime()) / 864e5)

/** Mutable per-person ERP state (edits in the demo land here). */
type Extra = Partial<Employee>
export const overrides = new Map<string, Extra>()

export function employee(p: DemoPerson): Employee {
  const team = teamUuidOf(p)
  const t = TEAMS.find(x => x.uuid === team)
  const probation = daysSince(p.joined_on) < 60
  const o = overrides.get(p.uuid) ?? {}
  const status = o.employment_status ?? (probation ? 'probation' : 'official')
  const statusLabel = { probation: 'Thử việc', official: 'Chính thức', paused: 'Tạm nghỉ', terminated: 'Nghỉ việc' }[status]
  return {
    uuid: p.uuid, employee_code: p.code, display_name: p.name,
    job_title: JOB[p.name] ?? p.title, job_title_options: JOB_TITLES,
    market: t ? MARKET[t.code] : '', market_options: ['VN', 'TH', 'MY'],
    ads_code: p.ads_code ?? '', can_edit: true,
    team, team_name: teamName(team),
    employment_status: status, employment_status_label: statusLabel, can_promote: status === 'probation',
    rank: p.name === 'Võ Thị Mai' ? 'captain' : RANK[p.rank] ?? 'staff',
    username: p.username, national_id: '0010' + p.code.replace(/\D/g, '').padStart(8, '7'), date_of_birth: p.birthday,
    address: ['Cầu Giấy, Hà Nội', 'Thanh Xuân, Hà Nội', 'Đống Đa, Hà Nội', 'Hà Đông, Hà Nội', 'Long Biên, Hà Nội'][p.code.charCodeAt(5) % 5],
    version: 1, has_account: true, account_active: true, can_reset_password: true, can_manage_account: true,
    can_change_employment: p.uuid !== ME.uuid, can_provision_account: false, must_change_password: false,
    joined_on: p.joined_on, attendance_code: String(Number(p.code.replace(/\D/g, ''))).padStart(5, '0'),
    can_handover_account: false, account_handovers: [], identity_sync_state: null,
    created_at: `${p.joined_on}T08:30:00Z`, updated_at: `${iso(TODAY)}T02:00:00Z`,
    ...o,
  }
}

export function teamRow(t: { uuid: string; code: string; name: string }): Team {
  const leaders = PEOPLE.filter(x => x.rank === 'leader' && x.team_uuid === t.uuid).length
  return { uuid: t.uuid, code: t.code, name: t.name, is_active: true, leader_count: leaders }
}

// ---------------------------------------------------------------- time helpers
/** ISO timestamp `minutes` before now. */
export const minsAgo = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()
export const hoursAgo = (hours: number) => minsAgo(hours * 60)
/** Local date string (YYYY-MM-DD) `k` days from today (negative = past). */
export const dayFromToday = (k: number) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString('sv-SE') }
export const thisMonth = () => new Date().toLocaleDateString('sv-SE').slice(0, 7)

export const ref = (p: DemoPerson) => ({ uuid: p.uuid, code: p.code, name: p.name })
