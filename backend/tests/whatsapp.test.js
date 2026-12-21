import assert from 'node:assert/strict'
import test from 'node:test'
import { buildBillMessage, buildBillTemplateParams } from '../src/lib/whatsapp.js'

const restaurant = { name: 'jkRestaurant' }
const order = {
  orderNumber: 1042,
  tableNumber: 3,
  customerName: 'Priya Verma',
  subtotal: 600,
  tax: 30,
  total: 630,
  paymentMethod: 'cash',
}
const items = [
  { name: 'Butter Chicken', quantity: 1, lineTotal: 380 },
  { name: 'Butter Naan', quantity: 2, lineTotal: 100 },
  { name: 'Masala Chai', quantity: 2, lineTotal: 120 },
]

test('buildBillMessage includes restaurant, invoice, items and total', () => {
  const message = buildBillMessage({ restaurant, order, items, invoiceNumber: 'INV-001042' })
  assert.match(message, /jkRestaurant/)
  assert.match(message, /INV-001042/)
  assert.match(message, /Order #1042 • Table 3/)
  assert.match(message, /Butter Chicken × 1 — ₹380/)
  assert.match(message, /GST: ₹30/)
  assert.match(message, /Total: ₹630/)
  assert.match(message, /PAID/)
})

test('buildBillMessage omits GST when tax is zero', () => {
  const message = buildBillMessage({
    restaurant,
    order: { ...order, tax: 0, total: 600 },
    items,
    invoiceNumber: 'INV-001042',
  })
  assert.doesNotMatch(message, /GST:/)
})

test('buildBillTemplateParams returns the six template variables', () => {
  const params = buildBillTemplateParams({ restaurant, order, invoiceNumber: 'INV-001042' })
  assert.deepEqual(params, ['jkRestaurant', '1042', '3', 'INV-001042', '₹630', 'Cash'])
})
