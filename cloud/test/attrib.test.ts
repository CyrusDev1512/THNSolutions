// Who a campaign or an order belongs to (attrib.ts): the rules shortened from the CRM, pinned here so they do not drift.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { campaignOwner, campaignRef, noteFields, orderOwner, type Refs } from '../src/attrib'

const refs: Refs = { codes: new Map([['AB01', 'p1'], ['AB012', 'p2'], ['CD7', 'p3']]), fixes: new Map([['ABO1', 'AB01']]) }

test('a campaign goes to the person whose code its name starts with', () => {
  assert.equal(campaignOwner('ab01 - serum', refs), 'p1')
  assert.equal(campaignOwner('AB01', refs), 'p1')
  assert.equal(campaignOwner('AB012_video', refs), 'p2') // AB01 is followed by a letter here, not a separator
  assert.equal(campaignOwner('AB01X video', refs), null)
  assert.equal(campaignOwner('serum AB01', refs), null)
})

test('a code written wrong is put right first', () => {
  assert.equal(campaignOwner('ABO1 | test', refs), 'p1')
  assert.deepEqual(orderOwner({ note: 'ads: abo1' }, refs), ['AB01', 'p1'])
})

test('a code two people hold gives the campaign to nobody', () => {
  const two: Refs = { codes: new Map([['AB', 'p1'], ['AB CD', 'p2']]), fixes: new Map() }
  assert.equal(campaignOwner('AB CD - x', two), null)
})

test('an order: the form field first, then the marketer, then the link', () => {
  assert.deepEqual(orderOwner({ note: 'name: x\nAds: cd7,\nlink: https://a.b/?utm_source=AB01', marketer: { name: 'AB012' } }, refs), ['CD7', 'p3'])
  assert.deepEqual(orderOwner({ note: '', marketer: { name: 'Team MKT - AB012' } }, refs), ['AB012', 'p2'])
  assert.deepEqual(orderOwner({ note: '', marketer: { name: 'AB01 CD7' } }, refs), ['', null]) // two codes: not a code
  assert.deepEqual(orderOwner({ link: 'https://a.b/?utm_source=ab01-fb' }, refs), ['AB01', 'p1'])
  assert.deepEqual(orderOwner({ link: 'https://a.b/?utm_campaign=ZZ99' }, refs), ['ZZ99', null]) // a code nobody holds
  assert.deepEqual(orderOwner({ note: 'no fields here' }, refs), ['', null])
})

test('note fields: one a line, a long value may run on', () => {
  assert.deepEqual(noteFields('ads: AB01\r\nlink: https://a.b/?x=1\n&y=2\n\nsize: M,'), { ads: 'AB01', link: 'https://a.b/?x=1&y=2', size: 'M' })
  assert.deepEqual(noteFields(null), {})
})

test('the campaign id an order link names', () => {
  assert.equal(campaignRef({ link: 'https://a.b/?gad_campaignid=23456789012' }), '23456789012')
  assert.equal(campaignRef({ note: 'link: https://a.b/?utm_campaign=120212345678901234' }), '120212345678901234')
  assert.equal(campaignRef({ link: 'https://a.b/?utm_campaign=AB01' }), null)
  assert.equal(campaignRef({ link: 'not a link' }), null)
})
