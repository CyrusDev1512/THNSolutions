import assert from 'node:assert/strict'
import { test } from 'node:test'
import { errorKind, nextAlert } from '../src/alert'

const T1 = '2026-12-12T01:00:00.000Z', T2 = '2026-12-12T02:00:00.000Z'

test('half of a platform failing opens an alert; one closed account does not', () => {
  assert.deepEqual(nextAlert(null, 5, 10, 'google 403', T1), { since: T1, failed: 5, of: 10, err: 'google 403' })
  assert.equal(nextAlert(null, 1, 40, 'facebook 400', T1), null)
  assert.equal(nextAlert(null, 0, 0, '', T1), null) // a Team with no accounts
})

test('an open alert keeps the time it started and is saved only when it changed', () => {
  const open = { since: T1, failed: 10, of: 10, err: 'google 403' }
  assert.equal(nextAlert(open, 10, 10, 'google 403', T2), null)
  assert.deepEqual(nextAlert(open, 8, 10, 'google 403', T2), { since: T1, failed: 8, of: 10, err: 'google 403' })
})

test('the first cycle that reads well closes it', () => {
  const open = { since: T1, failed: 10, of: 10, err: 'google 403' }
  assert.equal(nextAlert(open, 0, 10, '', T2), 'clear')
  assert.equal(nextAlert(open, 2, 10, 'google 403', T2), 'clear')
  assert.equal(nextAlert(null, 0, 10, '', T2), null)
})

test('only the kind of an error is kept', () => {
  assert.equal(errorKind('google 403 "CUSTOMER_NOT_ENABLED"'), 'CUSTOMER_NOT_ENABLED')
  assert.equal(errorKind('facebook 400 190 Error validating access token: Session of Some Name has expired'), 'facebook 400')
  assert.equal(errorKind('rate_limit (17)'), 'rate_limit (17)')
})
