import crypto from 'node:crypto'
import { config, isRazorpayConfigured } from '../config.js'
import { AppError, serviceUnavailable } from './errors.js'

function safeEqual(a, b) {
  const left = Buffer.from(String(a))
  const right = Buffer.from(String(b))
  return left.length === right.length && crypto.timingSafeEqual(left, right)
}

export function verifyPaymentSignature({ orderId, paymentId, signature, secret = config.razorpayKeySecret }) {
  if (!orderId || !paymentId || !signature || !secret) return false
  const expected = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex')
  return safeEqual(expected, signature)
}

export function verifyWebhookSignature({ rawBody, signature, secret = config.razorpayWebhookSecret }) {
  if (!rawBody || !signature || !secret) return false
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
  return safeEqual(expected, signature)
}

function authHeader() {
  return `Basic ${Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64')}`
}

export async function createRazorpayOrder({ amount, currency = 'INR', receipt, notes }) {
  if (!isRazorpayConfigured()) throw serviceUnavailable('Online payment is not configured on the server')
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: Math.round(Number(amount) * 100),
      currency,
      receipt,
      notes: notes ?? {},
    }),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new AppError(502, body?.error?.description ?? 'Could not start the online payment')
  }
  return body
}

export async function fetchRazorpayPayment(paymentId) {
  if (!isRazorpayConfigured()) throw serviceUnavailable('Online payment is not configured on the server')
  const response = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { Authorization: authHeader() },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    throw new AppError(502, body?.error?.description ?? 'Could not verify the payment with Razorpay')
  }
  return body
}
