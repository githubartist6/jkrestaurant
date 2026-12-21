import { Router } from 'express'
import { z } from 'zod'
import { requireAuth, requireRole } from '../lib/auth.js'
import { addDays, startOfDay } from '../lib/format.js'
import { round2 } from '../lib/pricing.js'
import { getSupabase, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const querySchema = z.object({ period: z.enum(['today', '7d', '30d']).default('7d') })

router.get('/sales', requireAuth, requireRole('owner'), validate(querySchema, 'query'), async (req, res) => {
  const period = req.valid.query.period
  const todayStart = startOfDay()
  let from = todayStart
  if (period === '7d') from = addDays(todayStart, -6)
  if (period === '30d') from = addDays(todayStart, -29)

  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('orders')
      .select('*, order_items(*)')
      .eq('restaurant_id', req.user.restaurantId)
      .gte('created_at', from.toISOString())
      .neq('status', 'cancelled')
      .order('created_at', { ascending: true })
      .limit(5000),
    'Could not load the report',
  )

  const paid = rows.filter((o) => o.payment_status === 'paid')
  const revenue = round2(paid.reduce((sum, o) => sum + Number(o.total), 0))
  const onlineRevenue = round2(
    paid.filter((o) => o.payment_method === 'online').reduce((sum, o) => sum + Number(o.total), 0),
  )
  const cashRevenue = round2(
    paid.filter((o) => o.payment_method === 'cash').reduce((sum, o) => sum + Number(o.total), 0),
  )

  const sumBetween = (start, end) =>
    round2(
      paid
        .filter((o) => o.created_at >= start.toISOString() && o.created_at < end.toISOString())
        .reduce((sum, o) => sum + Number(o.total), 0),
    )

  const series = []
  if (period === 'today') {
    for (let bucket = 0; bucket < 8; bucket++) {
      const start = new Date(todayStart.getTime() + bucket * 3 * 3_600_000)
      const end = new Date(start.getTime() + 3 * 3_600_000)
      const hour = bucket * 3
      const label = hour === 0 ? '12a' : hour < 12 ? `${hour}a` : hour === 12 ? '12p' : `${hour - 12}p`
      series.push({ label, value: sumBetween(start, end) })
    }
  } else if (period === '7d') {
    for (let i = 6; i >= 0; i--) {
      const start = addDays(todayStart, -i)
      const end = addDays(start, 1)
      series.push({
        label: start.toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
        value: sumBetween(start, end),
      })
    }
  } else {
    for (let i = 5; i >= 0; i--) {
      const end = addDays(todayStart, -i * 5 + 1)
      const start = addDays(end, -5)
      series.push({
        label: new Date(end.getTime() - 86_400_000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        value: sumBetween(start, end),
      })
    }
  }

  const itemMap = new Map()
  for (const order of paid) {
    for (const item of order.order_items ?? []) {
      const current = itemMap.get(item.name) ?? { name: item.name, quantity: 0, revenue: 0 }
      current.quantity += item.quantity
      current.revenue = round2(current.revenue + Number(item.line_total))
      itemMap.set(item.name, current)
    }
  }
  const topItems = [...itemMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5)

  res.json({
    period,
    revenue,
    orders: rows.length,
    avgOrderValue: paid.length ? Math.round(revenue / paid.length) : 0,
    onlineRevenue,
    cashRevenue,
    series,
    topItems,
  })
})

export default router
