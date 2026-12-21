import { Router } from 'express'
import { z } from 'zod'
import { orderLimiter } from '../middleware/rateLimit.js'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { badRequest, notFound } from '../lib/errors.js'
import { mapPayment } from '../lib/mappers.js'
import { fetchRazorpayPayment, verifyPaymentSignature } from '../lib/razorpay.js'
import { getSupabase, rpc, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const verifySchema = z.object({
  razorpay_order_id: z.string().min(4).max(120),
  razorpay_payment_id: z.string().min(4).max(120),
  razorpay_signature: z.string().min(16).max(256),
})

router.get('/', requireAuth, requireRole('owner'), async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('payments')
      .select('*, orders(order_number, table_number)')
      .eq('restaurant_id', req.user.restaurantId)
      .order('created_at', { ascending: false })
      .limit(200),
    'Could not load payments',
  )
  res.json(rows.map(mapPayment))
})

// Called by the customer app after Razorpay checkout. The signature alone is not trusted:
// the payment is re-fetched from Razorpay and its amount/order/status are checked server-side.
router.post('/razorpay/verify', orderLimiter, validate(verifySchema), async (req, res) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.valid.body

  const signatureOk = verifyPaymentSignature({
    orderId: razorpay_order_id,
    paymentId: razorpay_payment_id,
    signature: razorpay_signature,
  })
  if (!signatureOk) throw badRequest('Payment signature verification failed')

  const supabase = getSupabase()
  const { data: payment, error } = await supabase
    .from('payments')
    .select('*')
    .eq('razorpay_order_id', razorpay_order_id)
    .maybeSingle()
  if (error) throw error
  if (!payment) throw notFound('Payment not found')
  if (payment.status === 'paid') return res.json({ ok: true, orderId: payment.order_id, alreadyPaid: true })

  const razorpayPayment = await fetchRazorpayPayment(razorpay_payment_id)
  if (razorpayPayment.order_id !== razorpay_order_id) {
    throw badRequest('Payment does not belong to this order')
  }
  if (Number(razorpayPayment.amount) !== Math.round(Number(payment.amount) * 100)) {
    throw badRequest('Payment amount does not match the order total')
  }
  if (razorpayPayment.status !== 'captured') {
    throw badRequest('Payment is not captured yet')
  }

  const result = await rpc('mark_payment_paid', {
    p_razorpay_order_id: razorpay_order_id,
    p_razorpay_payment_id: razorpay_payment_id,
    p_signature: razorpay_signature,
  })

  await logAudit(supabase, {
    restaurantId: payment.restaurant_id,
    actor: null,
    action: 'payment.online_verified',
    entity: 'payment',
    entityId: payment.id,
    metadata: { orderId: payment.order_id, razorpayPaymentId: razorpay_payment_id },
    ip: req.ip,
  })

  res.json({ ok: true, orderId: result.order_id, alreadyPaid: result.already_paid })
})

export default router
