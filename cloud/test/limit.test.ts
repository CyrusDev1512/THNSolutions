// The counters of limit.ts, run on SQLite as D1 runs them.
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { ASK_PER_DAY, ASK_PER_MINUTE, BUMP, countOf, over } from '../src/limit'

test('a counter adds one inside its period and starts again in the next', () => {
  const db = new DatabaseSync(':memory:')
  db.exec('CREATE TABLE state (key TEXT PRIMARY KEY, value TEXT)')
  const bump = (key: string, period: string) => countOf((db.prepare(BUMP).get(key, period) as any).value)
  assert.equal(bump('ask:minute', '2026-12-12T07:10'), 1)
  assert.equal(bump('ask:minute', '2026-12-12T07:10'), 2)
  assert.equal(bump('ask:day', '2026-12-12'), 1)
  assert.equal(bump('ask:minute', '2026-12-12T07:10'), 3)
  assert.equal(bump('ask:minute', '2026-12-12T07:11'), 1)
  for (let i = 0; i < 12; i++) bump('ask:day', '2026-12-12')
  assert.equal(bump('ask:day', '2026-12-12'), 14)
  assert.equal(bump('ask:day', '2026-12-13'), 1)
  assert.equal((db.prepare('SELECT COUNT(*) n FROM state').get() as any).n, 2)
})

test('which limit a question is over', () => {
  assert.equal(over(1, 1), null)
  assert.equal(over(ASK_PER_MINUTE, ASK_PER_DAY), null)
  assert.equal(over(ASK_PER_MINUTE + 1, 5), 'minute')
  assert.equal(over(1, ASK_PER_DAY + 1), 'day')
  assert.equal(countOf(undefined), 0)
})
