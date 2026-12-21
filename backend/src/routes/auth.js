import { Router } from 'express'
import { z } from 'zod'
import { authLimiter } from '../middleware/rateLimit.js'
import { logAudit } from '../lib/audit.js'
import { requireAuth } from '../lib/auth.js'
import { AppError, badRequest, forbidden, unauthorized } from '../lib/errors.js'
import { isStrongPassword } from '../lib/pricing.js'
import { createAuthClient, getSupabase } from '../lib/supabase.js'
import { validate } from '../lib/validate.js'

const router = Router()

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(200),
})

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(72),
})

const profileSchema = z.object({
  name: z.string().trim().min(2).max(80),
})

router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const { email, password } = req.valid.body
  const supabase = getSupabase()

  const { data, error } = await createAuthClient().auth.signInWithPassword({ email, password })
  if (error || !data.session) throw unauthorized('Invalid email or password')

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, name, email, role, restaurant_id, active')
    .eq('id', data.user.id)
    .maybeSingle()
  if (profileError) throw profileError
  if (!profile) throw forbidden('No staff profile is linked to this account')
  if (!profile.active) throw forbidden('This account has been disabled. Contact the owner.')

  res.json({
    user: {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role,
      restaurantId: profile.restaurant_id,
    },
    token: data.session.access_token,
    refreshToken: data.session.refresh_token,
  })
})

router.post('/logout', requireAuth, async (req, res) => {
  try {
    await getSupabase().auth.admin.signOut(req.accessToken)
  } catch {
    // the client clears its session regardless
  }
  res.status(204).end()
})

router.post('/change-password', requireAuth, validate(passwordSchema), async (req, res) => {
  const { currentPassword, newPassword } = req.valid.body
  if (!isStrongPassword(newPassword)) {
    throw badRequest('Use at least 8 characters with upper case, lower case and a number')
  }
  const supabase = getSupabase()

  const { error: signInError } = await createAuthClient().auth.signInWithPassword({
    email: req.user.email,
    password: currentPassword,
  })
  if (signInError) throw badRequest('Current password is incorrect')

  const { error } = await supabase.auth.admin.updateUserById(req.user.id, { password: newPassword })
  if (error) throw new AppError(400, error.message)

  await logAudit(supabase, {
    restaurantId: req.user.restaurantId,
    actor: req.user,
    action: 'auth.change_password',
    entity: 'profile',
    entityId: req.user.id,
    ip: req.ip,
  })
  res.json({ ok: true })
})

router.patch('/profile', requireAuth, validate(profileSchema), async (req, res) => {
  const supabase = getSupabase()
  const { error } = await supabase.from('profiles').update({ name: req.valid.body.name }).eq('id', req.user.id)
  if (error) throw error
  res.json({ ok: true })
})

export default router
