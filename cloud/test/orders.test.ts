import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shape } from '../src/orders'

// A made-up POS order (no real customer): the fields Quản lý đơn hàng reads.
const ORDER = {
  id: 1201, system_id: 99001201, inserted_at: '2026-12-15T07:28:00', status: 1, status_name: 'Đã xác nhận',
  total_price: 129000000, total_price_after_sub_discount: 129000000, cod: 129000000, shipping_fee: 3000000, order_currency: 'THB',
  bill_full_name: 'Khách Thử', bill_phone_number: '0900000001',
  shipping_address: { full_address: 'Số 1 Đường Thử, Quận Thử' },
  note: 'Gói: Combo 3 hộp\nlink: https://serum-a1.ladi.me/combo-3?utm_campaign=FB_SERUM_A1&utm_source=MAI01\nads: MAI01',
  items: [{ quantity: 3, variation_info: { name: 'Serum A1', retail_price: 43000000 } }],
}

test('an order shows customer, package, items, money in its currency and the page it came from', () => {
  const o = shape(ORDER, 'THB')
  assert.equal(o.id, '99001201'); assert.equal(o.show, '1201')
  assert.equal(o.name, 'Khách Thử'); assert.equal(o.phone, '0900000001'); assert.equal(o.address, 'Số 1 Đường Thử, Quận Thử')
  assert.equal(o.package, 'Combo 3 hộp')
  assert.deepEqual(o.items, [['Serum A1', 3, 430000]])
  assert.equal(o.goods, 1290000); assert.equal(o.ship, 30000); assert.equal(o.cod, 1290000)
  assert.equal(o.page_key, 'serum-a1.ladi.me/combo-3'); assert.equal(o.campaign, 'FB_SERUM_A1')
})

test('the shipping address stands in for missing bill fields; VND stays whole', () => {
  const o = shape({ id: 7, shipping_address: { full_name: 'Người Nhận', phone_number: '0900000002', address: 'Ấp Thử' }, money_to_collect: 450000, note: '' }, 'VND')
  assert.equal(o.name, 'Người Nhận'); assert.equal(o.phone, '0900000002'); assert.equal(o.address, 'Ấp Thử')
  assert.equal(o.goods, 450000); assert.equal(o.package, ''); assert.deepEqual(o.items, []); assert.equal(o.page_key, null)
})
