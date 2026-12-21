import assert from 'node:assert/strict'
import test from 'node:test'
import { computeTotals, isStrongPassword, isValidPhone, normalizePhone, round2 } from '../src/lib/pricing.js'

test('computeTotals adds GST on the subtotal', () => {
  const totals = computeTotals(
    [
      { price: 380, quantity: 1 },
      { price: 50, quantity: 2 },
    ],
    { gstEnabled: true, gstPercent: 5 },
  )
  assert.deepEqual(totals, { subtotal: 480, tax: 24, total: 504 })
})

test('computeTotals skips tax when GST is disabled', () => {
  const totals = computeTotals([{ price: 260, quantity: 2 }], { gstEnabled: false, gstPercent: 5 })
  assert.deepEqual(totals, { subtotal: 520, tax: 0, total: 520 })
})

test('computeTotals rounds to paise', () => {
  const totals = computeTotals([{ price: 99.99, quantity: 3 }], { gstEnabled: true, gstPercent: 5 })
  assert.equal(totals.subtotal, 299.97)
  assert.equal(totals.tax, 15)
  assert.equal(totals.total, 314.97)
})

test('round2 handles floating point noise', () => {
  assert.equal(round2(0.1 + 0.2), 0.3)
})

test('normalizePhone adds the Indian country code to 10 digit numbers', () => {
  assert.equal(normalizePhone('98765 00001'), '+919876500001')
  assert.equal(normalizePhone('+91 98765 00001'), '+919876500001')
  assert.equal(normalizePhone('919876500001'), '+919876500001')
  assert.equal(normalizePhone(''), '')
})

test('isValidPhone accepts E.164 style numbers only', () => {
  assert.equal(isValidPhone('+919876500001'), true)
  assert.equal(isValidPhone('12345'), false)
  assert.equal(isValidPhone('+91-98765-00001'), false)
})

test('isStrongPassword requires length, upper, lower and a digit', () => {
  assert.equal(isStrongPassword('Owner@123'), true)
  assert.equal(isStrongPassword('owner@123'), false)
  assert.equal(isStrongPassword('OWNER@123'), false)
  assert.equal(isStrongPassword('Owner@abc'), false)
  assert.equal(isStrongPassword('Ow1@'), false)
})
