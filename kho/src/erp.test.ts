import { expect, it } from 'vitest'
import { Refused, local_people } from './erp.js'

const teams = [{ uuid: 't-vn', name: 'Việt Nam' }, { uuid: 't-th', name: 'Thái Lan' }]
const erp = local_people(teams, [{ name: 'Quản trị', role: 'owner' }, { name: 'Lan', role: 'leader', teams: ['Thái Lan'] }, { name: 'Minh', role: 'staff', teams: ['t-vn'] }])

it('the owner sees and manages every Team', async () => {
  const p = await erp.person(await erp.login('0', ''))
  expect(p.scope).toBeNull(); expect([...p.manages]).toEqual(['t-vn', 't-th']); expect(p.contacts).toBe(true)
})

it('a Leader sees and manages their Teams only; staff only sees', async () => {
  const lan = await erp.person(await erp.login('1', ''))
  expect(lan.teams).toEqual([teams[1]]); expect([...lan.scope!]).toEqual(['t-th']); expect([...lan.manages]).toEqual(['t-th']); expect(lan.contacts).toBe(false)
  const minh = await erp.person(await erp.login('2', ''))
  expect(minh.teams).toEqual([teams[0]]); expect(minh.manages.size).toBe(0)
})

it('nobody else gets in', async () => {
  await expect(erp.login('9', '')).rejects.toBeInstanceOf(Refused)
  await expect(erp.person('sessionid=abc')).rejects.toMatchObject({ status: 401 })
})
