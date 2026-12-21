import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import test from 'node:test'
import { verifyPaymentSignature, verifyWebhookSignature } from '../src/lib/razorpay.js'

const SECRET = 'test_secret_key'

function sign(value, secret = SECRET) {
  return crypto.createHmac('sha256', secret).update(value).digest('hex')
}

test('verifyPaymentSignature accepts a valid Razorpay checkout signature', () => {
  const orderId = 'order_ABC123'
  const paymentId = 'pay_XYZ789'
  const signature = sign(`${orderId}|${paymentId}`)
  assert.equal(verifyPaymentSignature({ orderId, paymentId, signature, secret: SECRET }), true)
})

test('verifyPaymentSignature rejects tampered or missing values', () => {
  const orderId = 'order_ABC123'
  const paymentId = 'pay_XYZ789'
  const signature = sign(`${orderId}|${paymentId}`)
  assert.equal(verifyPaymentSignature({ orderId, paymentId: 'pay_OTHER', signature, secret: SECRET }), false)
  assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: 'deadbeef', secret: SECRET }), false)
  assert.equal(verifyPaymentSignature({ orderId, paymentId, signature: '', secret: SECRET }), false)
  assert.equal(verifyPaymentSignature({ orderId, paymentId, signature, secret: '' }), false)
})

test('verifyWebhookSignature verifies the raw body', () => {
  const rawBody = Buffer.from(JSON.stringify({ event: 'payment.captured', id: 'evt_1' }))
  const signature = sign(rawBody)
  assert.equal(verifyWebhookSignature({ rawBody, signature, secret: SECRET }), true)
  assert.equal(verifyWebhookSignature({ rawBody: Buffer.from('{}'), signature, secret: SECRET }), false)
  assert.equal(verifyWebhookSignature({ rawBody, signature: undefined, secret: SECRET }), false)
})
