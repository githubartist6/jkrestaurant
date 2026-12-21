import { Router } from 'express'
import { z } from 'zod'
import { logAudit } from '../lib/audit.js'
import { requireAuth, requireRole } from '../lib/auth.js'
import { AppError, badRequest, conflict, notFound } from '../lib/errors.js'
import { mapStaff } from '../lib/mappers.js'
import { STAFF_ROLES } from '../lib/orderFlow.js'
import { isStrongPassword } from '../lib/pricing.js'
import { getSupabase, unwrap } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const idParams = z.object({ id: z.string().uuid() })

const staffSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  role: z.enum(STAFF_ROLES),
  password: z.string().min(8, 'Password must be at least 8 characters').max(72),
})

const activeSchema = z.object({ active: z.boolean() })

router.use(requireAuth, requireRole('owner'))

router.get('/', async (req, res) => {
  const supabase = getSupabase()
  const rows = unwrap(
    await supabase
      .from('profiles')
      .select('*')
      .eq('restaurant_id', req.user.restaurantId)
      .order('created_at', { ascending: true }),
    'Could not load staff',
  )
  res.json(rows.map(mapStaff))
})

router.post('/', validate(staffSchema), async (req, res) => {
  const { name, email, role, password } = req.valid.body
  if (!isStrongPassword(password)) {
    throw badRequest('Use at least 8 characters with upper case, lower case and a number')
  }

  const supabase = getSupabase()
  const { data: existing, error: existingError } = await supabase
    .from('profiles')
    .select('id')
    .ilike('email', email)
    .maybeSingle()
  if (existingError) throw existingError
  if (existing) throw conflict('A staff member with this email already exists')

  const { data: created, error: createError } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name, role, restaurant_id: req.user.restaurantId },
  })
  if (createError) throw new AppError(400, createError.message)
  const userId = created.user.id

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .upsert(
      {
        id: userId,
        restaurant_id: req.user.restaurantId,
        name,
        email,
        role,
        active: true,
      },
      { onConflict: 'id' },
    )
    .select('*')
    .single()

  if (profileError) {
    try {
      await supabase.auth.admin.deleteUser(userId)
    } catch {
      // best effort rollback
    }
    throw profileError
  }

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'staff.created',
    entity: 'profile',
    entityId: userId,
    metadata: { email, role },
    ip: req.ip,
  })
  res.status(201).json(mapStaff(profile))
})

router.patch('/:id', validate(idParams, 'params'), validate(activeSchema), async (req, res) => {
  const { id } = req.valid.params
  const { active } = req.valid.body
  if (id === req.user.id && !active) throw badRequest('You cannot disable your own account')

  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('profiles')
    .update({ active })
    .eq('id', id)
    .eq('restaurant_id', req.user.restaurantId)
    .select('*')
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Staff member not found')

  try {
    await supabase.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' })
  } catch {
    // the profile flag still blocks API access even if the auth ban call fails
  }

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: active ? 'staff.enabled' : 'staff.disabled',
    entity: 'profile',
    entityId: id,
    ip: req.ip,
  })
  res.json(mapStaff(data))
})

export default router
