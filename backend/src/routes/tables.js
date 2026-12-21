import { Router } from 'express'
import { z } from 'zod'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { badRequest, notFound } from '../lib/errors.js'
import { mapTable } from '../lib/mappers.js'
import { isActiveOrderStatus } from '../lib/orderFlow.js'
import { getSupabase, unwrap } from '../lib/supabase.js'
import { randomToken } from '../lib/tokens.js'
import { validate } from '../lib/validate.js'

const router = Router()

const idParams = z.object({ id: z.string().uuid() })
const tableIdParams = z.object({ tableId: z.string().uuid() })

const tableSchema = z.object({
  number: z.coerce.number().int().min(1).max(999),
  capacity: z.coerce.number().int().min(1).max(20),
  active: z.boolean().optional().default(true),
})

const tableUpdateSchema = tableSchema.partial()

async function loadTables(restaurantId) {
  const supabase = getSupabase()
  const tables = unwrap(
    await supabase.from('restaurant_tables').select('*').eq('restaurant_id', restaurantId).order('number'),
    'Could not load tables',
  )
  if (tables.length === 0) return []

  const tableIds = tables.map((t) => t.id)
  const [qrRes, ordersRes] = await Promise.all([
    supabase.from('qr_codes').select('table_id, token').eq('active', true).in('table_id', tableIds),
    supabase
      .from('orders')
      .select('table_id, status')
      .eq('restaurant_id', restaurantId)
      .in('table_id', tableIds)
      .in('status', ['pending', 'accepted', 'preparing', 'ready', 'served']),
  ])
  const qrRows = unwrap(qrRes, 'Could not load QR codes')
  const activeOrders = unwrap(ordersRes, 'Could not load orders')

  const tokenByTable = new Map(qrRows.map((q) => [q.table_id, q.token]))
  const occupied = new Set(activeOrders.filter((o) => isActiveOrderStatus(o.status)).map((o) => o.table_id))

  return tables.map((table) => mapTable(table, tokenByTable.get(table.id), occupied.has(table.id)))
}

async function loadTable(restaurantId, tableId) {
  const tables = await loadTables(restaurantId)
  const table = tables.find((t) => t.id === tableId)
  if (!table) throw notFound('Table not found')
  return table
}

router.get('/tables', requireAuth, requireRole('owner'), async (req, res) => {
  res.json(await loadTables(req.user.restaurantId))
})

router.post('/tables', requireAuth, requireRole('owner'), validate(tableSchema), async (req, res) => {
  const supabase = getSupabase()
  const { number, capacity, active } = req.valid.body

  const { data: table, error } = await supabase
    .from('restaurant_tables')
    .insert({ restaurant_id: req.user.restaurantId, number, capacity, active })
    .select('*')
    .single()
  if (error?.code === '23505') throw badRequest(`Table ${number} already exists`)
  if (error) throw error

  const { error: qrError } = await supabase
    .from('qr_codes')
    .insert({ table_id: table.id, token: randomToken(16), active: true })
  if (qrError) {
    await supabase.from('restaurant_tables').delete().eq('id', table.id)
    throw qrError
  }

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'table.created',
    entity: 'restaurant_table',
    entityId: table.id,
    metadata: { number, capacity },
    ip: req.ip,
  })
  res.status(201).json(await loadTable(req.user.restaurantId, table.id))
})

router.patch('/tables/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), validate(tableUpdateSchema), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params
  const body = req.valid.body
  if (Object.keys(body).length === 0) throw badRequest('Nothing to update')

  const { data, error } = await supabase
    .from('restaurant_tables')
    .update(body)
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('id')
    .maybeSingle()
  if (error?.code === '23505') throw badRequest(`Table ${body.number} already exists`)
  if (error) throw error
  if (!data) throw notFound('Table not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'table.updated',
    entity: 'restaurant_table',
    entityId: id,
    metadata: body,
    ip: req.ip,
  })
  res.json(await loadTable(req.user.restaurantId, id))
})

router.delete('/tables/:id', requireAuth, requireRole('owner'), validate(idParams, 'params'), async (req, res) => {
  const supabase = getSupabase()
  const { id } = req.valid.params

  const { count, error: countError } = await supabase
    .from('orders')
    .select('id', { count: 'exact', head: true })
    .eq('table_id', id)
    .in('status', ['pending', 'accepted', 'preparing', 'ready', 'served'])
  if (countError) throw countError
  if ((count ?? 0) > 0) throw badRequest('This table has an active order')

  const { data, error } = await supabase
    .from('restaurant_tables')
    .delete()
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('id')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Table not found')

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'table.deleted',
    entity: 'restaurant_table',
    entityId: id,
    ip: req.ip,
  })
  res.status(204).end()
})

router.post('/qr/:tableId/rotate', requireAuth, requireRole('owner'), validate(tableIdParams, 'params'), async (req, res) => {
  const supabase = getSupabase()
  const { tableId } = req.valid.params

  const { data: table, error: tableError } = await supabase
    .from('restaurant_tables')
    .select('id')
    .eq('id', tableId)
    .eq('restaurant_id', req.user.restaurantId)
    .maybeSingle()
  if (tableError) throw tableError
  if (!table) throw notFound('Table not found')

  const { error: disableError } = await supabase
    .from('qr_codes')
    .update({ active: false, disabled_at: new Date().toISOString() })
    .eq('table_id', tableId)
    .eq('active', true)
  if (disableError) throw disableError

  const { error: insertError } = await supabase
    .from('qr_codes')
    .insert({ table_id: tableId, token: randomToken(16), active: true })
  if (insertError) throw insertError

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'qr.rotated',
    entity: 'restaurant_table',
    entityId: tableId,
    ip: req.ip,
  })
  res.json(await loadTable(req.user.restaurantId, tableId))
})

export default router
