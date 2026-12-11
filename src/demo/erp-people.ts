// Nhân sự: directory, org chart (teams + leaders), profile, access, audit, personal settings.
import type { AccessAccount, AccountCommandResponse, AuditEvent, Employee, EmployeeHistory, PersonalPreferences, Team, TeamLeader } from '../types'
import { HttpError, del, get, page, patch, post, put, uid } from './server'
import { ME, PEOPLE, TEAMS } from './org'
import { ALL, BACKOFFICE, ERP_TEAMS, employee, hoursAgo, overrides, person, teamName, teamRow } from './erp-base'
import { CAPABILITIES } from './session'

// Employees created during the demo (kept in memory until reload).
const created: Employee[] = []
const teamsExtra: Team[] = []
const leaderLinks = new Map<string, TeamLeader[]>()
for (const t of [...TEAMS]) {
  leaderLinks.set(t.uuid, PEOPLE.filter(p => p.rank === 'leader' && p.team_uuid === t.uuid).map(p => ({
    uuid: uid(), leader: p.uuid, leader_name: p.name, leader_code: p.code, created_at: `${p.joined_on}T09:00:00Z`,
  })))
}
leaderLinks.set(BACKOFFICE.uuid, [])

export const allEmployees = (): Employee[] => [...ALL.map(employee), ...created]
const findEmployee = (uuid: string) => allEmployees().find(e => e.uuid === uuid)
function mutate(uuid: string, change: Partial<Employee>) {
  const createdRow = created.find(e => e.uuid === uuid)
  if (createdRow) { Object.assign(createdRow, change, { version: (createdRow.version ?? 1) + 1 }); return createdRow }
  if (!person(uuid)) throw new HttpError(404, 'Không tìm thấy nhân sự.')
  const current = overrides.get(uuid) ?? {}
  overrides.set(uuid, { ...current, ...change, version: (current.version ?? 1) + 1 })
  return findEmployee(uuid)!
}
const allTeams = (): Team[] => [...ERP_TEAMS.map(t => ({ ...teamRow(t), leader_count: leaderLinks.get(t.uuid)?.length ?? 0 })), ...teamsExtra]

get('/api/v1/people/employees/', ({ query }) => {
  const search = (query.get('search') ?? '').toLocaleLowerCase('vi')
  const team = query.get('team') ?? ''
  const status = query.get('employment_status') ?? ''
  const base = allEmployees().filter(e => (!search || `${e.display_name} ${e.employee_code} ${e.job_title}`.toLocaleLowerCase('vi').includes(search)) && (!team || e.team === team))
  const rows = base.filter(e => !status || e.employment_status === status)
  return { ...page(rows, query, 100), status_counts: { all: base.length, official: base.filter(e => e.employment_status === 'official').length, probation: base.filter(e => e.employment_status === 'probation').length } }
})
get('/api/v1/people/employees/me/', () => employee(ME))
patch('/api/v1/people/employees/me/', ({ body }) => mutate(ME.uuid, { display_name: body.display_name, date_of_birth: body.date_of_birth, address: body.address }))
post('/api/v1/people/employees/me/change-password/', () => undefined)
get('/api/v1/people/employees/export-csv/', () => new Response('﻿Mã,Họ tên,Team,Vị trí\n' + allEmployees().map(e => `${e.employee_code},${e.display_name},${e.team_name ?? ''},${e.job_title}`).join('\n'), { headers: { 'Content-Type': 'text/csv' } }))
post('/api/v1/people/employees/import-csv/', () => ({ created: 0 }))
post('/api/v1/people/employees/archived/', ({ body }) => {
  const row: Employee = { uuid: uid(), employee_code: body.employee_code || 'THN099', display_name: body.display_name || 'Nhân sự cũ', job_title: body.job_title ?? '', team: body.team || null, team_name: teamName(body.team), employment_status: 'terminated', employment_status_label: 'Nghỉ việc', rank: 'staff', version: 1, has_account: false, account_active: false, joined_on: null }
  created.push(row); return row
})
post('/api/v1/people/employees/', ({ body }) => {
  const n = 23 + created.length
  const row: Employee = {
    uuid: uid(), employee_code: body.employee_code || `THN${String(n).padStart(3, '0')}`, display_name: body.display_name || body.employee_code || 'Nhân sự mới', job_title: '', job_title_options: [], team: null, team_name: null,
    employment_status: 'probation', employment_status_label: 'Thử việc', can_promote: true, rank: 'staff', username: body.username || '', version: 1,
    has_account: !!body.create_account, account_active: !!body.create_account, can_edit: true, can_manage_account: true, can_change_employment: true,
    joined_on: new Date().toLocaleDateString('sv-SE'), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  }
  created.push(row); return row
})
get('/api/v1/people/employees/:uuid/', ({ params }) => findEmployee(params.uuid) ?? (() => { throw new HttpError(404, 'Không tìm thấy nhân sự.') })())
patch('/api/v1/people/employees/:uuid/', ({ params, body }) => {
  const { expected_version: _v, ...rest } = body ?? {}
  const change = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined)) as Partial<Employee>
  return mutate(params.uuid, change)
})
post('/api/v1/people/employees/:uuid/promote/', ({ params }) => mutate(params.uuid, { employment_status: 'official', employment_status_label: 'Chính thức', can_promote: false }))
put('/api/v1/people/employees/:uuid/membership/', ({ params, body }) => mutate(params.uuid, { team: body.team_uuid, team_name: teamName(body.team_uuid) }))
post('/api/v1/people/employees/:uuid/employment/', ({ params, body }) => {
  const to = body.command === 'pause' ? 'paused' : body.command === 'terminate' ? 'terminated' : 'official'
  return mutate(params.uuid, { employment_status: to, employment_status_label: { paused: 'Tạm nghỉ', terminated: 'Nghỉ việc', official: 'Chính thức' }[to] })
})
get('/api/v1/people/employees/:uuid/history/', ({ params }): EmployeeHistory => {
  const e = findEmployee(params.uuid)
  if (!e) return { employment: [], membership: [] }
  const joined = e.joined_on ?? '2024-01-01'
  const employment = e.employment_status === 'official' ? [{ uuid: uid(), from_status: 'probation', from_label: 'Thử việc', to_status: 'official', to_label: 'Chính thức', note: 'Hoàn thành thử việc, đánh giá đạt.', actor_name: 'Lê Thu Hà', effective_at: new Date(new Date(joined).getTime() + 60 * 864e5).toISOString() }] : []
  const membership = e.team ? [{ uuid: uid(), from_team: null, from_team_name: null, to_team: e.team, to_team_name: e.team_name, actor_name: 'Lê Thu Hà', effective_at: `${joined}T09:00:00Z` }] : []
  return { employment, membership }
})
const account = (uuid: string, extra: Partial<Employee> = {}): AccountCommandResponse => ({ employee: mutate(uuid, extra) })
post('/api/v1/people/employees/:uuid/account/reset-password/', ({ params }) => ({ ...account(params.uuid), temporary_password: 'Demo@2026' }))
post('/api/v1/people/employees/:uuid/account/lock/', ({ params }) => account(params.uuid, { account_active: false }))
post('/api/v1/people/employees/:uuid/account/unlock/', ({ params }) => account(params.uuid, { account_active: true }))
post('/api/v1/people/employees/:uuid/account/provision/', ({ params, body }) => ({ ...account(params.uuid, { has_account: true, account_active: true, username: body.username }), temporary_password: 'Demo@2026' }))
post('/api/v1/people/employees/:uuid/account/retry/', ({ params }) => account(params.uuid))
post('/api/v1/people/employees/:uuid/account/handover/', ({ params }) => account(params.uuid))

// ---------------------------------------------------------------- teams
get('/api/v1/people/teams/', ({ query }) => page(allTeams(), query))
post('/api/v1/people/teams/', ({ body }) => { const t: Team = { uuid: uid(), code: body.code, name: body.name, is_active: true, leader_count: 0 }; teamsExtra.push(t); leaderLinks.set(t.uuid, []); return t })
patch('/api/v1/people/teams/:uuid/', ({ params, body }) => { const t = allTeams().find(x => x.uuid === params.uuid); if (!t) throw new HttpError(404, 'Không tìm thấy Team.'); const extra = teamsExtra.find(x => x.uuid === params.uuid); if (extra) Object.assign(extra, body); return { ...t, ...body } })
post('/api/v1/people/teams/:uuid/archive/', ({ params }) => { const t = allTeams().find(x => x.uuid === params.uuid)!; return { ...t, is_active: false } })
get('/api/v1/people/teams/:uuid/leaders/', ({ params }) => leaderLinks.get(params.uuid) ?? [])
post('/api/v1/people/teams/:uuid/leaders/', ({ params, body }) => {
  const p = findEmployee(body.employee_uuid)
  if (!p) throw new HttpError(404, 'Không tìm thấy nhân sự.')
  const link: TeamLeader = { uuid: uid(), leader: p.uuid, leader_name: p.display_name, leader_code: p.employee_code, created_at: new Date().toISOString() }
  leaderLinks.set(params.uuid, [...(leaderLinks.get(params.uuid) ?? []), link]); return link
})
del('/api/v1/people/teams/:uuid/leaders/:employee/', ({ params }) => { leaderLinks.set(params.uuid, (leaderLinks.get(params.uuid) ?? []).filter(l => l.leader !== params.employee)) })

// ---------------------------------------------------------------- access + audit (Quản trị)
get('/api/v1/people/access/', (): AccessAccount[] => allEmployees().map(e => ({
  employee_uuid: e.uuid, employee_code: e.employee_code, display_name: e.display_name, team_name: e.team_name, username: e.username ?? null, account_active: true,
  groups: [e.rank === 'ceo' ? 'ceo' : e.rank === 'leader' ? 'leader' : e.rank === 'manager' ? 'hr' : 'staff'],
  capabilities: e.rank === 'ceo' ? CAPABILITIES : ['feed_domain.add_post', 'task_domain.accept_task', 'rewards_domain.view_rewards'],
})))
put('/api/v1/people/access/bundle/', () => undefined)
get('/api/v1/people/access/crm/', () => [])
const AUDIT: [string, string, string, number][] = [
  ['Lê Thu Hà', 'employee.created', 'Hoàng Gia Huy', 15 * 24], ['Lê Thu Hà', 'membership.changed', 'Hoàng Gia Huy', 15 * 24 - 1],
  ['Trần Hoàng Nam', 'team.leader_added', 'Team Malaysia', 40 * 24], ['Lê Thu Hà', 'employee.promoted', 'Tạ Quỳnh Anh', 9 * 24],
  ['Nguyễn Đức Long', 'employee.updated', 'Võ Thị Mai', 3 * 24], ['Lê Thu Hà', 'account.password_reset', 'Đỗ Khánh Vy', 30],
]
get('/api/v1/people/audit/', ({ query }) => page(AUDIT.map(([actor, action, target, h]): AuditEvent => ({ uuid: uid(), actor_name: actor, action, target_type: 'employee', target_uuid: uid(), changes: { target }, correlation_id: null, created_at: hoursAgo(h) })), query))

// ---------------------------------------------------------------- personal settings
let prefs: PersonalPreferences = { social_notifications_enabled: true, mandatory_notifications: ['Duyệt yêu cầu', 'Đơn nghỉ', 'Task được giao', 'Tài khoản'], account_active: true, employment_status: 'official', employment_status_label: 'Chính thức', must_change_password: false, updated_at: hoursAgo(72) }
get('/api/v1/settings/me/', () => prefs)
patch('/api/v1/settings/me/', ({ body }) => { prefs = { ...prefs, ...body, updated_at: new Date().toISOString() }; return prefs })
