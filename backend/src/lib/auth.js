import { forbidden, unauthorized } from './errors.js'
import { getSupabase } from './supabase.js'

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization ?? ''
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
    if (!token) throw unauthorized()

    const supabase = getSupabase()
    const { data, error } = await supabase.auth.getUser(token)
    if (error || !data?.user) throw unauthorized('Your session has expired. Please sign in again.')

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, restaurant_id, name, email, role, active')
      .eq('id', data.user.id)
      .maybeSingle()
    if (profileError) throw profileError
    if (!profile || !profile.active) throw forbidden('This account is disabled or has no staff profile')

    req.user = {
      id: profile.id,
      name: profile.name,
      email: profile.email,
      role: profile.role,
      restaurantId: profile.restaurant_id,
    }
    req.accessToken = token
    next()
  } catch (error) {
    next(error)
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized())
    if (!roles.includes(req.user.role)) return next(forbidden())
    next()
  }
}
