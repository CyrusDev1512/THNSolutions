// posWalk on a made-up shop (the long run with orders updated again is poswalk-check.ts): every order is read once,
// through quiet hours, a busy hour and a burst of hundreds of orders updated in the same second.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { posWalk, type Win } from '../src/poswalk'

test('every updated order is read, one page a run at most', async () => {
  const T0 = 1_000_000, NOW = T0 + 6 * 3600, SIZE = 50
  const updated: number[] = []
  for (let t = T0 + 40; t < NOW; t += 97) updated.push(t)            // a trickle
  for (let i = 0; i < 400; i++) updated.push(T0 + 7200 + i * 3)      // a busy 20 minutes
  for (let i = 0; i < 230; i++) updated.push(T0 + 12000)             // one second, more than four pages
  const read = async (start: number, end: number, page: number, size: number) => {
    const hit = updated.map((u, id) => ({ id, u })).filter(o => o.u >= start && o.u <= end)
    return { orders: hit.slice((page - 1) * size, page * size), pages: Math.max(1, Math.ceil(hit.length / size)), total: hit.length }
  }
  const seen = new Set<number>()
  let cursor = T0, w: Win = {}, runs = 0
  while (NOW - cursor >= 45 && runs++ < 5000) {
    const r = await posWalk(cursor, w, NOW, SIZE, read)
    assert.equal(r.error, '')
    assert.ok(r.orders.length <= SIZE * 2, 'a run parses about a page')
    for (const o of r.orders) seen.add(o.id)
    cursor = r.cursor; w = r.next
  }
  assert.ok(NOW - cursor < 45, 'the reading reaches now')
  assert.equal(seen.size, updated.length)
})

test('an error keeps the place', async () => {
  const r = await posWalk(1000, { span: 600 }, 5000, 50, async () => { throw new Error('pos 500') })
  assert.deepEqual([r.cursor, r.error, r.orders.length], [1000, 'pos 500', 0])
})
