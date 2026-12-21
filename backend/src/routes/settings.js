import { Router } from 'express'
import { z } from 'zod'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { mapSettings } from '../lib/mappers.js'
import { loadRestaurantContext } from '../lib/orders.js'
import { getSupabase } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const settingsSchema = z.object({
  name: z.string().trim().min(1, 'Restaurant name is required').max(120),
  address: z.string().trim().max(300).optional().default(''),
  phone: z.string().trim().max(30).optional().default(''),
  gstEnabled: z.boolean(),
  gstPercent: z.coerce.number().min(0).max(28),
  whatsappBill: z.boolean(),
  customerAppUrl: z
    .string()
    .trim()
    .max(300)
    .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), 'Enter a valid URL'),
})

router.use(requireAuth, requireRole('owner'))

router.get('/', async (req, res) => {
  const { restaurant, settings } = await loadRestaurantContext(req.user.restaurantId)
  res.json(mapSettings(restaurant, settings))
})

router.put('/', validate(settingsSchema), async (req, res) => {
  const body = req.valid.body
  const supabase = getSupabase()
  const restaurantId = req.user.restaurantId

  const { error: restaurantError } = await supabase
    .from('restaurants')
    .update({ name: body.name, address: body.address, phone: body.phone })
    .eq('id', restaurantId)
  if (restaurantError) throw restaurantError

  const { error: settingsError } = await supabase.from('restaurant_settings').upsert(
    {
      restaurant_id: restaurantId,
      gst_enabled: body.gstEnabled,
      gst_percent: body.gstPercent,
      whatsapp_bill: body.whatsappBill,
      customer_app_url: body.customerAppUrl,
    },
    { onConflict: 'restaurant_id' },
  )
  if (settingsError) throw settingsError

  await logAudit(supabase, {
    restaurantId,
    actor: req.user,
    action: 'settings.updated',
    entity: 'restaurant_settings',
    entityId: restaurantId,
    metadata: { gstEnabled: body.gstEnabled, gstPercent: body.gstPercent, whatsappBill: body.whatsappBill },
    ip: req.ip,
  })

  const { restaurant, settings } = await loadRestaurantContext(restaurantId)
  res.json(mapSettings(restaurant, settings))
})

export default router
