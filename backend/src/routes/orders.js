import { Router } from 'express'
import { z } from 'zod'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { mapOrder } from '../lib/mappers.js'
import { ORDER_STATUSES } from '../lib/orderFlow.js'
import { loadOrder, ORDER_SELECT } from '../lib/orders.js'
import { getSupabase, rpc, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const idParams = z.object({ id: z.string().uuid() })
const listQuery = z.object({ status: z.enum(ORDER_STATUSES).optional() })
const statusBody = z.object({ status: z.enum(ORDER_STATUSES) })

router.use(requireAuth)

router.get('/', validate(listQuery, 'query'), async (req, res) => {
  const supabase = getSupabase()
  let query = supabase
    .from('orders')
    .select(ORDER_SELECT)
    .eq('restaurant_id', req.user.restaurantId)
    .order('created_at', { ascending: false })
    .limit(200)
  if (req.valid.query.status) query = query.eq('status', req.valid.query.status)
  const rows = unwrap(await query, 'Could not load orders')
  res.json(rows.map(mapOrder))
})

router.get('/:id', validate(idParams, 'params'), async (req, res) => {
  const row = await loadOrder(req.user.restaurantId, req.valid.params.id)
  res.json(mapOrder(row))
})

router.patch('/:id/status', validate(idParams, 'params'), validate(statusBody), async (req, res) => {
  const { id } = req.valid.params
  const { status } = req.valid.body
  await rpc('update_order_status', { p_order_id: id, p_status: status, p_actor: req.user.id })
  await logAudit(getSupabase(), {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'order.status',
    entity: 'order',
    entityId: id,
    metadata: { status },
    ip: req.ip,
  })
  const row = await loadOrder(req.user.restaurantId, id)
  res.json(mapOrder(row))
})

router.post('/:id/confirm-cash', requireRole('owner'), validate(idParams, 'params'), async (req, res) => {
  const { id } = req.valid.params
  await rpc('confirm_cash_payment', { p_order_id: id, p_actor: req.user.id })
  await logAudit(getSupabase(), {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'payment.cash_confirmed',
    entity: 'order',
    entityId: id,
    ip: req.ip,
  })
  const row = await loadOrder(req.user.restaurantId, id)
  res.json(mapOrder(row))
})

router.post('/:id/cancel', requireRole('owner'), validate(idParams, 'params'), async (req, res) => {
  const { id } = req.valid.params
  await rpc('cancel_order', { p_order_id: id, p_actor: req.user.id })
  await logAudit(getSupabase(), {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'order.cancelled',
    entity: 'order',
    entityId: id,
    ip: req.ip,
  })
  const row = await loadOrder(req.user.restaurantId, id)
  res.json(mapOrder(row))
})

export default router
