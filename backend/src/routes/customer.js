import { Router } from 'express'
import { z } from 'zod'
import { config, isRazorpayConfigured } from '../config.js'
import { orderLimiter } from '../middleware/rateLimit.js'
import { badRequest, forbidden, notFound } from '../lib/errors.js'
import { mapCategory, mapMenuItem, mapOrder } from '../lib/mappers.js'
import { loadOrder } from '../lib/orders.js'
import { isValidPhone, normalizePhone } from '../lib/pricing.js'
import { createRazorpayOrder } from '../lib/razorpay.js'
import { getSupabase, rpc, unwrap } from '../lib/supabase.js'
import { randomToken } from '../lib/tokens.js'
import { validate } from '../lib/validate.js'

const router = Router()

const qrTokenSchema = z.string().trim().min(16).max(128)
const sessionSchema = z.object({ qrToken: qrTokenSchema })
const menuQuery = z.object({ qrToken: qrTokenSchema })
const orderIdParams = z.object({ id: z.string().uuid() })
const orderQuery = z.object({ sessionToken: z.string().trim().min(16).max(128).optional() })

const orderSchema = z.object({
  qrToken: qrTokenSchema,
  sessionToken: z.string().trim().min(16).max(128).optional(),
  customerName: z.string().trim().min(2, 'Customer name is required').max(80),
  customerPhone: z.string().trim().min(10, 'WhatsApp number is required').max(20),
  paymentMethod: z.enum(['cash', 'online']),
  items: z
    .array(
      z.object({
        menuItemId: z.string().uuid(),
        quantity: z.number().int().min(1).max(20),
      }),
    )
    .min(1, 'Cart is empty')
    .max(50),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
})

async function resolveQr(qrToken) {
  const supabase = getSupabase()

  const { data: qr, error: qrError } = await supabase
    .from('qr_codes')
    .select('table_id, active')
    .eq('token', qrToken)
    .eq('active', true)
    .maybeSingle()
  if (qrError) throw qrError
  if (!qr) throw notFound('This QR code is not valid')

  const { data: table, error: tableError } = await supabase
    .from('restaurant_tables')
    .select('*')
    .eq('id', qr.table_id)
    .eq('active', true)
    .maybeSingle()
  if (tableError) throw tableError
  if (!table) throw notFound('This table is not accepting orders right now')

  const { data: restaurant, error: restaurantError } = await supabase
    .from('restaurants')
    .select('id, name, address, phone')
    .eq('id', table.restaurant_id)
    .maybeSingle()
  if (restaurantError) throw restaurantError
  if (!restaurant) throw notFound('Restaurant not found')

  const { data: settings } = await supabase
    .from('restaurant_settings')
    .select('*')
    .eq('restaurant_id', restaurant.id)
    .maybeSingle()

  return { table, restaurant, settings }
}

async function resolveSession(supabase, sessionToken, tableId) {
  if (!sessionToken) return null
  const { data: session, error } = await supabase
    .from('customer_sessions')
    .select('*')
    .eq('session_token', sessionToken)
    .maybeSingle()
  if (error) throw error
  if (!session || session.table_id !== tableId) throw forbidden('This table session is not valid')
  if (new Date(session.expires_at).getTime() < Date.now()) throw forbidden('This table session has expired. Scan the QR code again.')
  return session
}

router.post('/session', orderLimiter, validate(sessionSchema), async (req, res) => {
  const { table, restaurant, settings } = await resolveQr(req.valid.body.qrToken)
  const supabase = getSupabase()
  const sessionToken = randomToken(24)
  const expiresAt = new Date(Date.now() + 4 * 3_600_000).toISOString()

  const { error } = await supabase.from('customer_sessions').insert({
    restaurant_id: restaurant.id,
    table_id: table.id,
    session_token: sessionToken,
    expires_at: expiresAt,
  })
  if (error) throw error

  res.status(201).json({
    sessionToken,
    expiresAt,
    restaurant: { name: restaurant.name, address: restaurant.address, phone: restaurant.phone },
    table: { id: table.id, number: table.number },
    settings: {
      gstEnabled: settings?.gst_enabled ?? true,
      gstPercent: Number(settings?.gst_percent ?? 0),
      whatsappBill: settings?.whatsapp_bill ?? true,
    },
  })
})

router.get('/menu', validate(menuQuery, 'query'), async (req, res) => {
  const { table, restaurant, settings } = await resolveQr(req.valid.query.qrToken)
  const supabase = getSupabase()

  const [categoriesRes, itemsRes] = await Promise.all([
    supabase.from('categories').select('*').eq('restaurant_id', restaurant.id).order('sort_order', { ascending: true }),
    supabase
      .from('menu_items')
      .select('*')
      .eq('restaurant_id', restaurant.id)
      .eq('available', true)
      .order('name'),
  ])
  const categories = unwrap(categoriesRes, 'Could not load the menu')
  const items = unwrap(itemsRes, 'Could not load the menu')

  res.json({
    restaurant: { name: restaurant.name, address: restaurant.address, phone: restaurant.phone },
    table: { id: table.id, number: table.number },
    settings: {
      gstEnabled: settings?.gst_enabled ?? true,
      gstPercent: Number(settings?.gst_percent ?? 0),
      whatsappBill: settings?.whatsapp_bill ?? true,
    },
    categories: categories.map(mapCategory),
    items: items.map(mapMenuItem),
  })
})

router.post('/orders', orderLimiter, validate(orderSchema), async (req, res) => {
  const body = req.valid.body
  const { table, restaurant } = await resolveQr(body.qrToken)
  const supabase = getSupabase()

  const phone = normalizePhone(body.customerPhone)
  if (!isValidPhone(phone)) throw badRequest('Enter a valid WhatsApp number')

  const session = await resolveSession(supabase, body.sessionToken, table.id)

  if (body.paymentMethod === 'online' && !isRazorpayConfigured()) {
    throw badRequest('Online payment is not available right now. Please choose cash.')
  }

  const placed = await rpc('place_order', {
    p_restaurant_id: restaurant.id,
    p_qr_token: body.qrToken,
    p_customer_name: body.customerName,
    p_customer_phone: phone,
    p_payment_method: body.paymentMethod,
    p_items: body.items.map((item) => ({ menu_item_id: item.menuItemId, quantity: item.quantity })),
    p_idempotency_key: body.idempotencyKey ?? null,
    p_session_id: session?.id ?? null,
  })

  const orderRow = await loadOrder(restaurant.id, placed.order_id)
  const order = mapOrder(orderRow)

  if (placed.duplicate || body.paymentMethod === 'cash') {
    return res.status(placed.duplicate ? 200 : 201).json({ order, payment: null, duplicate: Boolean(placed.duplicate) })
  }

  const razorpayOrder = await createRazorpayOrder({
    amount: Number(placed.total),
    receipt: `ord_${placed.order_number}`,
    notes: { order_id: placed.order_id, order_number: String(placed.order_number) },
  })

  const { error: paymentError } = await supabase
    .from('payments')
    .update({ razorpay_order_id: razorpayOrder.id })
    .eq('order_id', placed.order_id)
    .eq('method', 'online')
  if (paymentError) throw paymentError

  res.status(201).json({
    order,
    payment: {
      provider: 'razorpay',
      keyId: config.razorpayKeyId,
      razorpayOrderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
    },
    duplicate: false,
  })
})

router.get('/orders/:id', validate(orderIdParams, 'params'), validate(orderQuery, 'query'), async (req, res) => {
  const supabase = getSupabase()
  const { data: orderRow, error } = await supabase
    .from('orders')
    .select('*, order_items(*), order_status_history(*)')
    .eq('id', req.valid.params.id)
    .maybeSingle()
  if (error) throw error
  if (!orderRow) throw notFound('Order not found')

  const sessionToken = req.valid.query.sessionToken
  if (orderRow.customer_session_id) {
    const { data: session } = await supabase
      .from('customer_sessions')
      .select('id, session_token')
      .eq('id', orderRow.customer_session_id)
      .maybeSingle()
    if (!session || !sessionToken || session.session_token !== sessionToken) {
      throw forbidden('You can only track your own order')
    }
  } else {
    await resolveSession(supabase, sessionToken, orderRow.table_id)
  }

  res.json(mapOrder(orderRow))
})

export default router
