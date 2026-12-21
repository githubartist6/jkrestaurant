import crypto from 'node:crypto'
import { Router } from 'express'
import { badRequest } from '../lib/errors.js'
import { verifyWebhookSignature } from '../lib/razorpay.js'
import { getSupabase, rpc } from '../lib/supabase.js'

const router = Router()

// Razorpay webhook: signature is verified against the raw body, then the event is
// recorded in webhook_events (unique provider + event_id) so retries are processed once.
router.post('/razorpay', async (req, res) => {
  const signature = req.headers['x-razorpay-signature']
  const rawBody = req.rawBody
  if (!rawBody || !verifyWebhookSignature({ rawBody, signature })) {
    throw badRequest('Invalid webhook signature')
  }

  let payload
  try {
    payload = JSON.parse(rawBody.toString('utf8'))
  } catch {
    throw badRequest('Invalid webhook payload')
  }

  const eventType = payload?.event ?? 'unknown'
  const eventId = String(
    req.headers['x-razorpay-event-id'] ?? payload?.id ?? crypto.createHash('sha256').update(rawBody).digest('hex'),
  )

  const supabase = getSupabase()
  const { data: inserted, error: insertError } = await supabase
    .from('webhook_events')
    .insert({ provider: 'razorpay', event_id: eventId, event_type: eventType, payload })
    .select('id')
    .single()

  if (insertError?.code === '23505') {
    return res.json({ received: true, duplicate: true })
  }
  if (insertError) throw insertError

  try {
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const entity = payload?.payload?.payment?.entity
      if (entity?.order_id && entity?.id) {
        const { data: payment } = await supabase
          .from('payments')
          .select('id, amount, status')
          .eq('razorpay_order_id', entity.order_id)
          .maybeSingle()

        if (payment && Number(entity.amount) === Math.round(Number(payment.amount) * 100)) {
          await rpc('mark_payment_paid', {
            p_razorpay_order_id: entity.order_id,
            p_razorpay_payment_id: entity.id,
            p_signature: null,
          })
        } else if (payment) {
          console.error('[webhook] amount mismatch for', entity.order_id, entity.amount, payment.amount)
        }
      }
    } else if (eventType === 'payment.failed') {
      const entity = payload?.payload?.payment?.entity
      if (entity?.order_id) {
        const { data: payment } = await supabase
          .from('payments')
          .select('id')
          .eq('razorpay_order_id', entity.order_id)
          .maybeSingle()
        if (payment) await rpc('mark_payment_failed', { p_razorpay_order_id: entity.order_id })
      }
    }

    await supabase
      .from('webhook_events')
      .update({ processed_at: new Date().toISOString() })
      .eq('id', inserted.id)

    res.json({ received: true })
  } catch (error) {
    // release the event id so Razorpay's retry can process it again
    await supabase.from('webhook_events').delete().eq('id', inserted.id)
    throw error
  }
})

export default router
