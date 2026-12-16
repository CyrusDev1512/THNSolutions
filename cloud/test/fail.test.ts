import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failBody, isD1Limit, resetAt } from '../src/fail'

test('D1 out of reads answers 503 with the reason and when it opens again', () => {
  const e = new Error("D1_ERROR: Your account has exceeded D1's free tier daily row read limit. [code: 7500]")
  assert.equal(isD1Limit(e), true)
  const [st, b] = failBody(e, Date.parse('2026-12-16T06:57:00Z'))
  assert.equal(st, 503); assert.equal(b.error, 'd1_limit'); assert.equal(b.reset_at, '2026-12-17T00:00:00.000Z')
  assert.match(b.detail, /07:00/)
  assert.equal(resetAt(Date.parse('2026-12-16T23:59:00Z')), '2026-12-17T00:00:00.000Z')
})

test('other errors keep their words, never a key', () => {
  const [st, b] = failBody(new Error('fetch failed token=EAAGabcdefghijklmnopqrstuvwxyz0123456789 act 1234567890123'))
  assert.equal(st, 500); assert.equal(b.error, 'server')
  assert.doesNotMatch(b.detail, /EAAG|1234567890123/)
  assert.equal(isD1Limit(new Error('SQLITE_CONSTRAINT')), false)
})
