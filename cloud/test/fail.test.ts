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

test('the handoff pack holds every setting table and no live:* piece', async () => {
  const { CONFIG_TABLES, keepConfig } = await import('../src/handoff')
  const asked: string[] = []; let saved = ''
  const db = { prepare: (q: string) => { asked.push(q); return q }, batch: async (qs: string[]) => qs.map(q => ({ results: q.includes('state') ? [{ key: 'pos:1', value: '9' }] : [{ id: 'x' }] })) }
  await keepConfig({ DB: db, LIVE: { put: async (_k: string, v: string) => { saved = v } } } as any, new Date('2026-12-16T00:00:00Z'))
  const pack = JSON.parse(saved)
  assert.deepEqual(Object.keys(pack.tables), [...CONFIG_TABLES, 'state'])
  assert.ok(asked.at(-1)!.includes("NOT LIKE 'live:%'"))
  assert.ok(!CONFIG_TABLES.includes('pos_order' as any) && !CONFIG_TABLES.includes('cost_day' as any))
})
