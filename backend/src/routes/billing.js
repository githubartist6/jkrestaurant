import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../lib/auth.js'
import { mapOrder } from '../lib/mappers.js'
import { loadOrder, loadRestaurantContext } from '../lib/orders.js'
import { getSupabase, rpc, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const orderIdParams = z.object({ orderId: z.string().uuid() })

router.use(requireAuth, requireRole('owner'))

router.get('/invoices', async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('invoices')
      .select('*, orders(order_number, table_number, customer_name, payment_method, payment_status, created_at)')
      .eq('restaurant_id', req.user.restaurantId)
      .order('created_at', { ascending: false })
      .limit(100),
    'Could not load invoices',
  )
  res.json(
    rows.map((row) => ({
      id: row.id,
      invoiceNumber: row.invoice_number,
      orderId: row.order_id,
      orderNumber: row.orders?.order_number ?? 0,
      tableNumber: row.orders?.table_number ?? 0,
      customerName: row.orders?.customer_name ?? '',
      subtotal: Number(row.subtotal),
      tax: Number(row.tax),
      total: Number(row.total),
      createdAt: row.created_at,
    })),
  )
})

router.get('/invoices/:orderId', validate(orderIdParams, 'params'), async (req, res) => {
  const { orderId } = req.valid.params
  const orderRow = await loadOrder(req.user.restaurantId, orderId)
  const invoice = await rpc('ensure_invoice', { p_order_id: orderId })
  const { restaurant } = await loadRestaurantContext(req.user.restaurantId)

  res.json({
    invoice: {
      id: invoice.id,
      invoiceNumber: invoice.invoice_number,
      subtotal: Number(invoice.subtotal),
      tax: Number(invoice.tax),
      total: Number(invoice.total),
      createdAt: invoice.created_at,
    },
    restaurant: { name: restaurant.name, address: restaurant.address, phone: restaurant.phone },
    order: mapOrder(orderRow),
  })
})

export default router
