export const ORDER_FLOW = ['pending', 'accepted', 'preparing', 'ready', 'served', 'completed']
export const ORDER_STATUSES = [...ORDER_FLOW, 'cancelled']
export const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded']
export const PAYMENT_METHODS = ['cash', 'online']
export const STAFF_ROLES = ['owner', 'kitchen']
export const CATEGORY_KINDS = ['veg', 'nonveg', 'both']

export function nextStatus(status) {
  const index = ORDER_FLOW.indexOf(status)
  if (index < 0 || index === ORDER_FLOW.length - 1) return null
  return ORDER_FLOW[index + 1]
}

export function canTransition(from, to, role) {
  if (from === 'cancelled' || from === 'completed') return false
  if (to === 'cancelled') return role === 'owner'
  if (to === 'completed') return from === 'served' && role === 'owner'
  return nextStatus(from) === to
}

export function isActiveOrderStatus(status) {
  return ['pending', 'accepted', 'preparing', 'ready', 'served'].includes(status)
}
