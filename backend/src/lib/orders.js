import { notFound } from './errors.js'
import { getSupabase } from './supabase.js'

export const ORDER_SELECT = '*, order_items(*), order_status_history(*)'

export async function loadOrder(restaurantId, orderId) {
  const supabase = getSupabase()
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .eq('id', orderId)
    .eq('restaurant_id', restaurantId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw notFound('Order not found')
  return data
}

export async function loadRestaurantContext(restaurantId) {
  const supabase = getSupabase()
  const [restaurantRes, settingsRes] = await Promise.all([
    supabase.from('restaurants').select('*').eq('id', restaurantId).maybeSingle(),
    supabase.from('restaurant_settings').select('*').eq('restaurant_id', restaurantId).maybeSingle(),
  ])
  if (restaurantRes.error) throw restaurantRes.error
  if (settingsRes.error) throw settingsRes.error
  if (!restaurantRes.data) throw notFound('Restaurant not found')
  return { restaurant: restaurantRes.data, settings: settingsRes.data }
}
