import 'dotenv/config'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env before running this script.')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
const RESTAURANT = '11111111-1111-4111-8111-111111111111'

const restaurant = {
  id: RESTAURANT,
  name: 'jkRestaurant',
  address: '12, MG Road, Indore, Madhya Pradesh 452001',
  phone: '+91 98765 43210',
  order_counter: 1041,
}

const settings = {
  restaurant_id: RESTAURANT,
  gst_enabled: true,
  gst_percent: 5,
  whatsapp_bill: true,
  customer_app_url: 'https://jkrestaurant.vercel.app',
}

const tables = [
  { id: '33333333-3333-4333-8333-000000000001', restaurant_id: RESTAURANT, number: 1, capacity: 4, active: true },
  { id: '33333333-3333-4333-8333-000000000002', restaurant_id: RESTAURANT, number: 2, capacity: 4, active: true },
  { id: '33333333-3333-4333-8333-000000000003', restaurant_id: RESTAURANT, number: 3, capacity: 4, active: true },
  { id: '33333333-3333-4333-8333-000000000004', restaurant_id: RESTAURANT, number: 4, capacity: 4, active: true },
  { id: '33333333-3333-4333-8333-000000000005', restaurant_id: RESTAURANT, number: 5, capacity: 6, active: true },
]

const categories = [
  { id: '22222222-2222-4222-8222-000000000001', restaurant_id: RESTAURANT, name: 'Starters', kind: 'both', sort_order: 1 },
  { id: '22222222-2222-4222-8222-000000000002', restaurant_id: RESTAURANT, name: 'Main Course', kind: 'both', sort_order: 2 },
  { id: '22222222-2222-4222-8222-000000000003', restaurant_id: RESTAURANT, name: 'Breads', kind: 'veg', sort_order: 3 },
  { id: '22222222-2222-4222-8222-000000000004', restaurant_id: RESTAURANT, name: 'Desserts', kind: 'veg', sort_order: 4 },
  { id: '22222222-2222-4222-8222-000000000005', restaurant_id: RESTAURANT, name: 'Beverages', kind: 'veg', sort_order: 5 },
]

const item = (n, category, name, description, price, isVeg, image) => ({
  id: `44444444-4444-4444-8444-${String(n).padStart(12, '0')}`,
  restaurant_id: RESTAURANT,
  category_id: `22222222-2222-4222-8222-${String(category).padStart(12, '0')}`,
  name,
  description,
  price,
  is_veg: isVeg,
  image_url: image,
  available: true,
})

const menuItems = [
  item(1, 1, 'Paneer Tikka', 'Char-grilled cottage cheese with smoky spices', 260, true, 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=400&q=80'),
  item(2, 1, 'Chicken Tikka', 'Tandoori chicken skewers, mint chutney on the side', 320, false, 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&q=80'),
  item(3, 1, 'Veg Spring Rolls', 'Crispy rolls stuffed with garden vegetables', 180, true, 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80'),
  item(4, 2, 'Butter Chicken', 'Tender chicken in a silky tomato-butter gravy', 380, false, 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=400&q=80'),
  item(5, 2, 'Paneer Butter Masala', 'Soft paneer simmered in rich cashew tomato gravy', 300, true, 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&q=80'),
  item(6, 2, 'Dal Makhani', 'Slow-cooked black lentils finished with cream', 240, true, 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&q=80'),
  item(7, 2, 'Hyderabadi Chicken Biryani', 'Dum-cooked basmati rice with spiced chicken', 340, false, 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80'),
  item(8, 2, 'Veg Biryani', 'Fragrant basmati rice with seasonal vegetables', 260, true, 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&q=80'),
  item(9, 3, 'Butter Naan', 'Tandoor-baked naan brushed with butter', 50, true, 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80'),
  item(10, 3, 'Garlic Naan', 'Naan topped with roasted garlic and coriander', 70, true, 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=400&q=80'),
  item(11, 3, 'Tandoori Roti', 'Whole wheat roti straight from the tandoor', 30, true, 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=400&q=80'),
  item(12, 4, 'Gulab Jamun', 'Warm milk dumplings in cardamom syrup', 120, true, 'https://images.unsplash.com/photo-1601303516361-4f2d5b1b1b1b?w=400&q=80'),
  item(13, 4, 'Chocolate Brownie', 'Fudgy brownie served warm with vanilla scoop', 180, true, 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80'),
  item(14, 5, 'Masala Chai', 'Kadak chai brewed with ginger and cardamom', 60, true, 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=400&q=80'),
  item(15, 5, 'Fresh Lime Soda', 'Chilled soda with lime, sweet or salted', 90, true, 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&q=80'),
  item(16, 5, 'Mango Lassi', 'Thick Alphonso mango yoghurt shake', 110, true, 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400&q=80'),
]

async function upsert(table, rows, onConflict) {
  const { error } = await supabase.from(table).upsert(rows, { onConflict })
  if (error) throw new Error(`${table}: ${error.message}`)
}

try {
  await upsert('restaurants', restaurant, 'id')
  await upsert('restaurant_settings', settings, 'restaurant_id')
  await upsert('restaurant_tables', tables, 'id')
  await upsert('categories', categories, 'id')
  await upsert('menu_items', menuItems, 'id')

  const { data: activeQr, error: qrError } = await supabase
    .from('qr_codes')
    .select('table_id')
    .eq('active', true)
    .in('table_id', tables.map((t) => t.id))
  if (qrError) throw new Error(`qr_codes: ${qrError.message}`)

  const hasQr = new Set((activeQr ?? []).map((q) => q.table_id))
  const missing = tables.filter((t) => !hasQr.has(t.id))
  if (missing.length > 0) {
    const { error } = await supabase
      .from('qr_codes')
      .insert(missing.map((t) => ({ table_id: t.id, token: crypto.randomBytes(16).toString('hex'), active: true })))
    if (error) throw new Error(`qr_codes: ${error.message}`)
  }

  const counts = await Promise.all([
    supabase.from('restaurants').select('id', { count: 'exact', head: true }),
    supabase.from('restaurant_tables').select('id', { count: 'exact', head: true }),
    supabase.from('qr_codes').select('id', { count: 'exact', head: true }).eq('active', true),
    supabase.from('categories').select('id', { count: 'exact', head: true }),
    supabase.from('menu_items').select('id', { count: 'exact', head: true }),
  ])

  console.log('Seed applied:', {
    restaurants: counts[0].count,
    tables: counts[1].count,
    qr_codes: counts[2].count,
    categories: counts[3].count,
    menu_items: counts[4].count,
  })
} catch (error) {
  console.error('Seed failed:', error.message)
  process.exitCode = 1
}
