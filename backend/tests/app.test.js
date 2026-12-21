process.env.NODE_ENV = 'test'

import assert from 'node:assert/strict'
import test from 'node:test'
import request from 'supertest'

const { createApp } = await import('../src/app.js')
const app = createApp()

test('GET /health reports the service state', async () => {
  const res = await request(app).get('/health')
  assert.equal(res.status, 200)
  assert.equal(res.body.ok, true)
  assert.equal(res.body.service, 'jkrestaurant-backend')
})

test('protected routes reject requests without a token', async () => {
  for (const path of ['/api/v1/orders', '/api/v1/menu', '/api/v1/tables', '/api/v1/staff', '/api/v1/settings']) {
    const res = await request(app).get(path)
    assert.equal(res.status, 401, `${path} should require auth`)
  }
})

test('login validates the request body', async () => {
  const res = await request(app).post('/api/v1/auth/login').send({ email: 'not-an-email' })
  assert.equal(res.status, 400)
  assert.equal(res.body.message, 'Invalid request')
})

test('customer order placement validates the cart', async () => {
  const res = await request(app).post('/api/v1/customer/orders').send({ qrToken: 'short' })
  assert.equal(res.status, 400)
  assert.equal(res.body.message, 'Invalid request')
})

test('razorpay webhook rejects a missing signature', async () => {
  const res = await request(app).post('/api/v1/webhooks/razorpay').send({ event: 'payment.captured' })
  assert.equal(res.status, 400)
  assert.equal(res.body.message, 'Invalid webhook signature')
})

test('unknown routes return a JSON 404', async () => {
  const res = await request(app).get('/api/v1/does-not-exist')
  assert.equal(res.status, 404)
  assert.equal(res.body.message, 'Route not found')
})
