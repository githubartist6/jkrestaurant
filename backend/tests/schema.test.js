import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test, { after, before } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PGlite } from '@electric-sql/pglite'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sqlFile = (name) => fs.readFileSync(path.join(root, 'database', name), 'utf8')

const RESTAURANT = '11111111-1111-4111-8111-111111111111'
const OWNER = 'aaaaaaaa-0000-4000-8000-000000000001'
const KITCHEN = 'aaaaaaaa-0000-4000-8000-000000000002'
const BUTTER_CHICKEN = '44444444-4444-4444-8444-000000000004'
const BUTTER_NAAN = '44444444-4444-4444-8444-000000000009'
const PANEER_TIKKA = '44444444-4444-4444-8444-000000000001'

let db
let qrToken

async function placeOrder({ token = qrToken, method = 'cash', items, key = null, name = 'Priya Verma', phone = '+919876500001' } = {}) {
  const result = await db.query(
    `select public.place_order($1::uuid, $2::text, $3::text, $4::text, $5::public.payment_method, $6::jsonb, $7::text, null) as r`,
    [RESTAURANT, token, name, phone, method, JSON.stringify(items), key],
  )
  return result.rows[0].r
}

before(async () => {
  db = new PGlite()
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create table auth.users (
      id uuid primary key default gen_random_uuid(),
      email text,
      raw_user_meta_data jsonb not null default '{}'::jsonb
    );
    create or replace function auth.uid() returns uuid language sql stable as $$
      select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid
    $$;
  `)

  await db.exec(sqlFile('001_schema.sql').replace('create extension if not exists "pgcrypto";', ''))
  await db.exec(sqlFile('002_functions.sql'))
  await db.exec(sqlFile('003_rls.sql'))
  // Supabase grants table privileges to anon/authenticated by default; RLS decides row access.
  await db.exec(`
    grant usage on schema public to anon, authenticated, service_role;
    grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
    grant usage, select on all sequences in schema public to anon, authenticated, service_role;
  `)
  await db.exec(sqlFile('seed.sql'))

  await db.exec(`
    insert into auth.users (id, email, raw_user_meta_data) values
      ('${OWNER}', 'owner@jkrestaurant.app', '{"name":"Rahul Sharma","role":"owner","restaurant_id":"${RESTAURANT}"}'),
      ('${KITCHEN}', 'kitchen@jkrestaurant.app', '{"name":"Amit Kumar","role":"kitchen","restaurant_id":"${RESTAURANT}"}');
  `)

  const qr = await db.query(
    `select q.token from public.qr_codes q join public.restaurant_tables t on t.id = q.table_id where t.number = 3 and q.active`,
  )
  qrToken = qr.rows[0].token
})

after(async () => {
  await db?.close()
})

test('seed creates the restaurant, 5 tables, 5 categories, 16 items and 5 QR codes', async () => {
  const counts = await db.query(`
    select
      (select count(*)::int from public.restaurants) as restaurants,
      (select count(*)::int from public.restaurant_tables) as tables,
      (select count(*)::int from public.qr_codes where active) as qr_codes,
      (select count(*)::int from public.categories) as categories,
      (select count(*)::int from public.menu_items) as items,
      (select count(*)::int from public.profiles) as profiles
  `)
  assert.deepEqual(counts.rows[0], {
    restaurants: 1,
    tables: 5,
    qr_codes: 5,
    categories: 5,
    items: 16,
    profiles: 2,
  })
})

test('place_order prices every line from the menu and adds GST', async () => {
  const placed = await placeOrder({
    items: [
      { menu_item_id: BUTTER_CHICKEN, quantity: 1 },
      { menu_item_id: BUTTER_NAAN, quantity: 2 },
    ],
    key: 'idem-1',
  })
  assert.equal(placed.duplicate, false)
  assert.equal(placed.subtotal, 480)
  assert.equal(placed.tax, 24)
  assert.equal(placed.total, 504)
  assert.equal(placed.order_number, 1042)

  const order = await db.query(`select * from public.orders where id = $1`, [placed.order_id])
  assert.equal(order.rows[0].status, 'pending')
  assert.equal(order.rows[0].payment_status, 'pending')
  assert.equal(order.rows[0].table_number, 3)

  const items = await db.query(`select name, price, quantity, line_total from public.order_items where order_id = $1 order by name`, [placed.order_id])
  assert.equal(items.rows.length, 2)
  assert.equal(items.rows[0].name, 'Butter Chicken')
  assert.equal(Number(items.rows[0].price), 380)
  assert.equal(Number(items.rows[1].line_total), 100)

  const payment = await db.query(`select method, status, amount from public.payments where order_id = $1`, [placed.order_id])
  assert.equal(payment.rows[0].method, 'cash')
  assert.equal(payment.rows[0].status, 'pending')
  assert.equal(Number(payment.rows[0].amount), 504)

  const history = await db.query(`select status from public.order_status_history where order_id = $1`, [placed.order_id])
  assert.deepEqual(history.rows.map((r) => r.status), ['pending'])
})

test('client supplied prices are ignored', async () => {
  const placed = await placeOrder({
    items: [{ menu_item_id: BUTTER_CHICKEN, quantity: 1, price: 1, line_total: 1 }],
    key: 'idem-price',
  })
  assert.equal(placed.subtotal, 380)
  assert.equal(placed.total, 399)
})

test('the same idempotency key returns the original order', async () => {
  const before = await db.query(`select count(*)::int as c from public.orders`)
  const again = await placeOrder({
    items: [{ menu_item_id: BUTTER_CHICKEN, quantity: 1 }],
    key: 'idem-1',
  })
  const afterCount = await db.query(`select count(*)::int as c from public.orders`)
  assert.equal(again.duplicate, true)
  assert.equal(again.order_number, 1042)
  assert.equal(afterCount.rows[0].c, before.rows[0].c)
})

test('an invalid QR token is rejected', async () => {
  await assert.rejects(
    () => placeOrder({ token: 'f'.repeat(32), items: [{ menu_item_id: BUTTER_CHICKEN, quantity: 1 }] }),
    /QR code is not valid/,
  )
})

test('an unavailable item is rejected', async () => {
  await db.query(`update public.menu_items set available = false where id = $1`, [PANEER_TIKKA])
  await assert.rejects(
    () => placeOrder({ items: [{ menu_item_id: PANEER_TIKKA, quantity: 1 }] }),
    /no longer available/,
  )
  await db.query(`update public.menu_items set available = true where id = $1`, [PANEER_TIKKA])
})

test('cash order flow: owner confirms cash, kitchen moves it, only owner completes', async () => {
  const placed = await placeOrder({
    items: [{ menu_item_id: BUTTER_CHICKEN, quantity: 1 }],
    key: 'idem-flow',
  })
  const orderId = placed.order_id

  await assert.rejects(
    () => db.query(`select public.update_order_status($1, 'accepted', $2)`, [orderId, KITCHEN]),
    /Payment is not confirmed yet/,
  )
  await assert.rejects(
    () => db.query(`select public.confirm_cash_payment($1, $2)`, [orderId, KITCHEN]),
    /Only the owner can confirm cash payments/,
  )

  const confirmed = await db.query(`select public.confirm_cash_payment($1, $2) as r`, [orderId, OWNER])
  assert.equal(confirmed.rows[0].r.payment_status, 'paid')

  for (const status of ['accepted', 'preparing', 'ready', 'served']) {
    const res = await db.query(`select public.update_order_status($1, $2, $3) as r`, [orderId, status, KITCHEN])
    assert.equal(res.rows[0].r.status, status)
  }

  await assert.rejects(
    () => db.query(`select public.update_order_status($1, 'completed', $2)`, [orderId, KITCHEN]),
    /Only the owner can complete an order/,
  )
  const completed = await db.query(`select public.update_order_status($1, 'completed', $2) as r`, [orderId, OWNER])
  assert.equal(completed.rows[0].r.status, 'completed')

  await assert.rejects(
    () => db.query(`select public.update_order_status($1, 'cancelled', $2)`, [orderId, OWNER]),
    /already completed/,
  )
})

test('skipping a step is rejected by the database', async () => {
  const placed = await placeOrder({ items: [{ menu_item_id: BUTTER_NAAN, quantity: 1 }], key: 'idem-skip' })
  await db.query(`select public.confirm_cash_payment($1, $2)`, [placed.order_id, OWNER])
  await assert.rejects(
    () => db.query(`select public.update_order_status($1, 'ready', $2)`, [placed.order_id, OWNER]),
    /Invalid status change/,
  )
})

test('cancelling a paid order marks the payment for refund', async () => {
  const placed = await placeOrder({ items: [{ menu_item_id: BUTTER_NAAN, quantity: 2 }], key: 'idem-cancel' })
  await db.query(`select public.confirm_cash_payment($1, $2)`, [placed.order_id, OWNER])
  const cancelled = await db.query(`select public.cancel_order($1, $2) as r`, [placed.order_id, OWNER])
  assert.equal(cancelled.rows[0].r.status, 'cancelled')
  assert.equal(cancelled.rows[0].r.payment_status, 'refunded')

  const payment = await db.query(`select status from public.payments where order_id = $1`, [placed.order_id])
  assert.equal(payment.rows[0].status, 'refunded')
})

test('online payment settlement is idempotent', async () => {
  const placed = await placeOrder({
    method: 'online',
    items: [{ menu_item_id: BUTTER_CHICKEN, quantity: 1 }],
    key: 'idem-online',
  })
  await db.query(`update public.payments set razorpay_order_id = 'order_test1' where order_id = $1`, [placed.order_id])

  const first = await db.query(`select public.mark_payment_paid('order_test1', 'pay_test1', 'sig') as r`)
  assert.equal(first.rows[0].r.already_paid, false)
  const second = await db.query(`select public.mark_payment_paid('order_test1', 'pay_test1', 'sig') as r`)
  assert.equal(second.rows[0].r.already_paid, true)

  const order = await db.query(`select payment_status from public.orders where id = $1`, [placed.order_id])
  assert.equal(order.rows[0].payment_status, 'paid')
})

test('ensure_invoice creates one invoice per order', async () => {
  const order = await db.query(`select id, order_number from public.orders where order_number = 1042`)
  const first = await db.query(`select public.ensure_invoice($1) as r`, [order.rows[0].id])
  const second = await db.query(`select public.ensure_invoice($1) as r`, [order.rows[0].id])
  assert.equal(first.rows[0].r.invoice_number, 'INV-001042')
  assert.equal(second.rows[0].r.id, first.rows[0].r.id)
})

test('RLS: anon cannot read orders, menu or QR codes', async () => {
  await db.transaction(async (tx) => {
    await tx.exec(`set local role anon`)
    const orders = await tx.query(`select count(*)::int as c from public.orders`)
    const menu = await tx.query(`select count(*)::int as c from public.menu_items`)
    const qr = await tx.query(`select count(*)::int as c from public.qr_codes`)
    assert.equal(orders.rows[0].c, 0)
    assert.equal(menu.rows[0].c, 0)
    assert.equal(qr.rows[0].c, 0)
  })
})

test('RLS: kitchen reads orders but not audit logs, QR codes or other profiles', async () => {
  await db.transaction(async (tx) => {
    await tx.exec(`set local role authenticated`)
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: KITCHEN })])
    const orders = await tx.query(`select count(*)::int as c from public.orders`)
    const audit = await tx.query(`select count(*)::int as c from public.audit_logs`)
    const qr = await tx.query(`select count(*)::int as c from public.qr_codes`)
    const profiles = await tx.query(`select count(*)::int as c from public.profiles`)
    assert.ok(orders.rows[0].c > 0)
    assert.equal(audit.rows[0].c, 0)
    assert.equal(qr.rows[0].c, 0)
    assert.equal(profiles.rows[0].c, 1)
  })
})

test('RLS: owner reads the team and QR codes but cannot write orders directly', async () => {
  await db.transaction(async (tx) => {
    await tx.exec(`set local role authenticated`)
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: OWNER })])
    const profiles = await tx.query(`select count(*)::int as c from public.profiles`)
    const qr = await tx.query(`select count(*)::int as c from public.qr_codes`)
    assert.equal(profiles.rows[0].c, 2)
    assert.equal(qr.rows[0].c, 5)

    const updated = await tx.query(`update public.orders set status = 'completed' returning id`)
    assert.equal(updated.rows.length, 0)
  })
})

test('RLS: authenticated users cannot call the order RPCs directly', async () => {
  await assert.rejects(
    () =>
      db.transaction(async (tx) => {
        await tx.exec(`set local role authenticated`)
        await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: OWNER })])
        await tx.query(
          `select public.place_order($1::uuid, $2::text, 'Test', '+919876500001', 'cash', $3::jsonb, null, null)`,
          [RESTAURANT, qrToken, JSON.stringify([{ menu_item_id: BUTTER_NAAN, quantity: 1 }])],
        )
      }),
    /permission denied/,
  )
})
