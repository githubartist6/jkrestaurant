import { Router } from 'express'
import { requireAuth, requireRole } from '../lib/auth.js'
import { addDays, startOfDay } from '../lib/format.js'
import { mapOrder } from '../lib/mappers.js'
import { getSupabase, unwrap } from '../lib/supabase.js'

const router = Router()

router.get('/dashboard', requireAuth, requireRole('owner'), async (req, res) => {
  const supabase = getSupabase()
  const restaurantId = req.user.restaurantId
  const todayStart = startOfDay()
  const weekStart = addDays(todayStart, -6)

  const [ordersRes, tablesRes] = await Promise.all([
    supabase
      .from('orders')
      .select('*, order_items(*), order_status_history(*)')
      .eq('restaurant_id', restaurantId)
      .gte('created_at', weekStart.toISOString())
      .order('created_at', { ascending: false })
      .limit(1000),
    supabase.from('restaurant_tables').select('id').eq('restaurant_id', restaurantId),
  ])

  const orders = unwrap(ordersRes, 'Could not load orders')
  const tables = unwrap(tablesRes, 'Could not load tables')

  const todayIso = todayStart.toISOString()
  const todayOrders = orders.filter((o) => o.created_at >= todayIso && o.status !== 'cancelled')
  const paidToday = todayOrders.filter((o) => o.payment_status === 'paid')
  const pending = orders.filter((o) => o.payment_status === 'pending' && o.status !== 'cancelled')
  const activeTableIds = new Set(
    orders
      .filter((o) => ['pending', 'accepted', 'preparing', 'ready', 'served'].includes(o.status))
      .map((o) => o.table_id),
  )

  const weekSales = []
  for (let i = 6; i >= 0; i--) {
    const start = addDays(todayStart, -i)
    const end = addDays(start, 1)
    const value = orders
      .filter(
        (o) =>
          o.payment_status === 'paid' &&
          o.status !== 'cancelled' &&
          o.created_at >= start.toISOString() &&
          o.created_at < end.toISOString(),
      )
      .reduce((sum, o) => sum + Number(o.total), 0)
    weekSales.push({
      label: start.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
      value: Math.round(value),
    })
  }

  const liveOrders = orders
    .filter((o) => ['pending', 'accepted', 'preparing', 'ready'].includes(o.status))
    .slice(0, 10)
    .map(mapOrder)

  res.json({
    todaySales: Math.round(paidToday.reduce((sum, o) => sum + Number(o.total), 0)),
    todayOrders: todayOrders.length,
    pendingPayments: Math.round(pending.reduce((sum, o) => sum + Number(o.total), 0)),
    pendingPaymentsCount: pending.length,
    activeTables: activeTableIds.size,
    totalTables: tables.length,
    weekSales,
    liveOrders,
  })
})

export default router
