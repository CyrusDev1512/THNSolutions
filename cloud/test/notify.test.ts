import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chatsFor, fill, passes, type Chat } from '../src/notify'

test('conditions compare numbers as numbers and text as text', () => {
  assert.equal(passes(31.2, 'từ', '30%'), true)
  assert.equal(passes(29.9, 'từ', '30%'), false)
  assert.equal(passes(2_000_000, 'lớn hơn', '1.500.000'), true)
  assert.equal(passes('Việt Nam', 'bằng', 'việt nam'), true)
  assert.equal(passes('Thái Lan', 'có chứa', 'nam'), false)
})

const chats: Chat[] = [
  { id: '1', title: 'Ban giám đốc', kind: 'group', role: 'CEO', team: '' },
  { id: '2', title: 'Leader VN', kind: 'group', role: 'Leader', team: 'vn' },
  { id: '3', title: 'Leader TH', kind: 'group', role: 'Leader', team: 'th' },
  { id: '4', title: 'Nhóm VN', kind: 'group', role: 'Nhóm Team', team: 'vn' },
  { id: '5', title: 'Chưa gán', kind: 'group', role: '', team: '' },
]

test('a rule reaches the chats of its roles, only in the Team the message is about', () => {
  assert.deepEqual(chatsFor(['Leader', 'CEO'], 'vn', chats).map(c => c.id), ['1', '2'])
  assert.deepEqual(chatsFor(['Người chạy'], 'vn', chats).map(c => c.id), ['4'])
  assert.deepEqual(chatsFor(['Leader'], '', chats).map(c => c.id), ['2', '3'])
  assert.deepEqual(chatsFor(['Kế toán'], 'vn', chats), [])
})

test('the message is filled in; unknown names stay', () => {
  assert.equal(fill('{team}: {so_don} đơn {la}', { team: 'Việt Nam', so_don: '3' }), 'Việt Nam: 3 đơn {la}')
})
