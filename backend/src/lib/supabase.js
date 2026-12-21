import { createClient } from '@supabase/supabase-js'
import { config, isSupabaseConfigured } from '../config.js'
import { serviceUnavailable, toAppError } from './errors.js'

let client = null

export function getSupabase() {
  if (client) return client
  if (!isSupabaseConfigured()) {
    throw serviceUnavailable('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  }
  client = createClient(config.supabaseUrl, config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
  return client
}

export function setSupabaseForTests(fake) {
  client = fake
}

// Password sign-in must never run on the shared service-role client: supabase-js stores
// the returned session on the client and would send that user's JWT on later requests,
// silently dropping the service-role bypass. Use a throwaway client for credential checks.
export function createAuthClient() {
  if (!isSupabaseConfigured()) {
    throw serviceUnavailable('Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  }
  return createClient(config.supabaseUrl, config.supabaseAnonKey || config.supabaseServiceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
  })
}

export function unwrap(result, fallback) {
  if (result?.error) throw toAppError(result.error, fallback)
  return result?.data
}

export async function rpc(name, params, fallback) {
  const supabase = getSupabase()
  const result = await supabase.rpc(name, params)
  return unwrap(result, fallback)
}
