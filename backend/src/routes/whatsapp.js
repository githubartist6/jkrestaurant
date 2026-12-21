import { Router } from 'express'
import { z } from 'zod'
import { config } from '../config.js'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { badRequest } from '../lib/errors.js'
import { mapOrder, mapWhatsAppLog } from '../lib/mappers.js'
import { loadOrder, loadRestaurantContext } from '../lib/orders.js'
import { normalizePhone } from '../lib/pricing.js'
import { getSupabase, rpc, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'
import { buildBillMessage, buildBillTemplateParams, sendWhatsAppMessage } from '../lib/whatsapp.js'

const router = Router()

const sendSchema = z.object({ orderId: z.string().uuid() })

async function deliverBill(supabase, restaurantId, orderId) {
  const orderRow = await loadOrder(restaurantId, orderId)
  if (orderRow.payment_status !== 'paid') {
    throw badRequest('Bill can be sent after payment is confirmed')
  }

  const { restaurant } = await loadRestaurantContext(restaurantId)
  const invoice = await rpc('ensure_invoice', { p_order_id: orderId })
  const order = mapOrder(orderRow)
  const items = (orderRow.order_items ?? []).map((item) => ({
    name: item.name,
    quantity: item.quantity,
    lineTotal: Number(item.line_total),
  }))
  const phone = normalizePhone(order.customerPhone)
  const templateName = config.whatsappBillTemplate || undefined

  const { data: log, error: logError } = await supabase
    .from('whatsapp_logs')
    .insert({
      restaurant_id: restaurantId,
      order_id: orderId,
      phone,
      template: templateName ?? 'bill',
      status: 'queued',
      attempts: 1,
    })
    .select('*')
    .single()
  if (logError) throw logError

  try {
    const result = await sendWhatsAppMessage({
      to: phone,
      body: buildBillMessage({ restaurant, order, items, invoiceNumber: invoice.invoice_number }),
      templateName,
      templateParams: buildBillTemplateParams({ restaurant, order, invoiceNumber: invoice.invoice_number }),
    })
    const { data: updated } = await supabase
      .from('whatsapp_logs')
      .update({ status: 'sent', provider_message_id: result.messageId, error: null })
      .eq('id', log.id)
      .select('*')
      .single()
    return updated ?? { ...log, status: 'sent' }
  } catch (error) {
    await supabase
      .from('whatsapp_logs')
      .update({ status: 'failed', error: String(error?.message ?? error).slice(0, 500) })
      .eq('id', log.id)
    throw error
  }
}

router.use(requireAuth, requireRole('owner'))

router.post('/send-bill', validate(sendSchema), async (req, res) => {
  const supabase = getSupabase()
  const { orderId } = req.valid.body
  const log = await deliverBill(supabase, req.user.restaurantId, orderId)

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'whatsapp.bill_sent',
    entity: 'order',
    entityId: orderId,
    metadata: { phone: log.phone, status: log.status },
    ip: req.ip,
  })

  res.json({
    id: log.id,
    orderId: log.order_id,
    orderNumber: log.orders?.order_number ?? 0,
    phone: log.phone,
    status: log.status,
    createdAt: log.created_at,
  })
})

router.get('/logs', async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('whatsapp_logs')
      .select('*, orders(order_number)')
      .eq('restaurant_id', req.user.restaurantId)
      .order('created_at', { ascending: false })
      .limit(100),
    'Could not load WhatsApp logs',
  )
  res.json(rows.map(mapWhatsAppLog))
})

router.post('/retry-failed', async (req, res) => {
  const supabase = getSupabase()
  const failed = unwrap(
    await supabase
      .from('whatsapp_logs')
      .select('*')
      .eq('restaurant_id', req.user.restaurantId)
      .eq('status', 'failed')
      .order('created_at', { ascending: false })
      .limit(10),
    'Could not load failed messages',
  )

  let sent = 0
  for (const log of failed) {
    try {
      await deliverBill(supabase, req.user.restaurantId, log.order_id)
      sent += 1
    } catch {
      // the new attempt is logged as failed by deliverBill
    }
  }
  res.json({ retried: failed.length, sent })
})

export default router
