import assert from 'node:assert/strict'
import test from 'node:test'
import { canTransition, isActiveOrderStatus, nextStatus } from '../src/lib/orderFlow.js'

test('nextStatus walks the order flow', () => {
  assert.equal(nextStatus('pending'), 'accepted')
  assert.equal(nextStatus('accepted'), 'preparing')
  assert.equal(nextStatus('preparing'), 'ready')
  assert.equal(nextStatus('ready'), 'served')
  assert.equal(nextStatus('served'), 'completed')
  assert.equal(nextStatus('completed'), null)
  assert.equal(nextStatus('cancelled'), null)
})

test('kitchen can move an order forward one step at a time', () => {
  assert.equal(canTransition('pending', 'accepted', 'kitchen'), true)
  assert.equal(canTransition('accepted', 'preparing', 'kitchen'), true)
  assert.equal(canTransition('preparing', 'ready', 'kitchen'), true)
  assert.equal(canTransition('ready', 'served', 'kitchen'), true)
})

test('skipping steps is rejected', () => {
  assert.equal(canTransition('pending', 'preparing', 'owner'), false)
  assert.equal(canTransition('accepted', 'ready', 'owner'), false)
  assert.equal(canTransition('pending', 'served', 'owner'), false)
})

test('only the owner can complete or cancel an order', () => {
  assert.equal(canTransition('served', 'completed', 'owner'), true)
  assert.equal(canTransition('served', 'completed', 'kitchen'), false)
  assert.equal(canTransition('pending', 'cancelled', 'owner'), true)
  assert.equal(canTransition('preparing', 'cancelled', 'kitchen'), false)
})

test('finished orders cannot change again', () => {
  assert.equal(canTransition('completed', 'cancelled', 'owner'), false)
  assert.equal(canTransition('cancelled', 'accepted', 'owner'), false)
})

test('active statuses keep a table occupied', () => {
  assert.equal(isActiveOrderStatus('pending'), true)
  assert.equal(isActiveOrderStatus('served'), true)
  assert.equal(isActiveOrderStatus('completed'), false)
  assert.equal(isActiveOrderStatus('cancelled'), false)
})
