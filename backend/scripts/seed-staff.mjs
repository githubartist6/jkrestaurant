import 'dotenv/config'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env before running this script.')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const restaurantId = process.env.DEFAULT_RESTAURANT_ID || '11111111-1111-4111-8111-111111111111'

const accounts = [
  {
    name: 'Rahul Sharma',
    email: process.env.SEED_OWNER_EMAIL || 'owner@jkrestaurant.app',
    password: process.env.SEED_OWNER_PASSWORD || 'Owner@123',
    role: 'owner',
  },
  {
    name: 'Amit Kumar',
    email: process.env.SEED_KITCHEN_EMAIL || 'kitchen@jkrestaurant.app',
    password: process.env.SEED_KITCHEN_PASSWORD || 'Kitchen@123',
    role: 'kitchen',
  },
]

const { data: restaurant, error: restaurantError } = await supabase
  .from('restaurants')
  .select('id, name')
  .eq('id', restaurantId)
  .maybeSingle()

if (restaurantError || !restaurant) {
  console.error('Restaurant not found. Run database/seed.sql first (expected id ' + restaurantId + ').')
  process.exit(1)
}

for (const account of accounts) {
  const { data: existing } = await supabase
    .from('profiles')
    .select('id')
    .ilike('email', account.email)
    .maybeSingle()

  let userId = existing?.id
  if (!userId) {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { name: account.name, role: account.role, restaurant_id: restaurantId },
    })
    if (error) {
      console.error(`Could not create ${account.email}: ${error.message}`)
      continue
    }
    userId = data.user.id
  }

  const { error: profileError } = await supabase.from('profiles').upsert(
    {
      id: userId,
      restaurant_id: restaurantId,
      name: account.name,
      email: account.email,
      role: account.role,
      active: true,
    },
    { onConflict: 'id' },
  )

  if (profileError) {
    console.error(`Profile upsert failed for ${account.email}: ${profileError.message}`)
  } else {
    console.log(`Seeded ${account.role}: ${account.email}`)
  }
}

console.log('Done. Change the seeded passwords before going live.')
