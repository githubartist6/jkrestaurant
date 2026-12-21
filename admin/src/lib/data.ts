import { api, apiErrorMessage, isDemo } from './api'
import { demo } from './demo'
import { isSupabaseConfigured, supabase } from './supabase'
import type {
  Category,
  DashboardData,
  LoginResult,
  MenuItem,
  Order,
  OrderStatus,
  Payment,
  RestaurantSettings,
  RestaurantTable,
  Role,
  SalesReport,
  StaffMember,
  User,
  WhatsAppLog,
} from './types'

async function realLogin(email: string, password: string): Promise<LoginResult> {
  if (isSupabaseConfigured && supabase) {
    const { data: auth, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error || !auth.session) throw new Error(error?.message ?? 'Invalid email or password')
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id, name, email, role, restaurant_id, active')
      .eq('id', auth.user.id)
      .single()
    if (profileError || !profile) throw new Error('No staff profile is linked to this account')
    if (profile.active === false) throw new Error('This account has been disabled. Contact the owner.')
    if (profile.role !== 'owner' && profile.role !== 'kitchen') {
      throw new Error('This account cannot access the admin app')
    }
    const user: User = {
      id: profile.id,
      name: profile.name ?? auth.user.email ?? 'Staff',
      email: profile.email ?? auth.user.email ?? email,
      role: profile.role as Role,
      restaurantId: profile.restaurant_id,
    }
    return { user, token: auth.session.access_token, refreshToken: auth.session.refresh_token }
  }
  const { data } = await api.post<LoginResult>('/auth/login', { email, password })
  return data
}

async function realLogout() {
  if (isSupabaseConfigured && supabase) {
    await supabase.auth.signOut()
    return
  }
  try {
    await api.post('/auth/logout')
  } catch {
    // the local session is cleared regardless of the server response
  }
}

function subscribeRealtime(callback: () => void): () => void {
  if (isDemo) return demo.subscribeOrders(callback)
  if (isSupabaseConfigured && supabase) {
    const client = supabase
    // Each screen subscribes independently; a shared channel name would return an
    // already-subscribed channel and adding callbacks to it throws.
    const channel = client
      .channel(`admin-orders-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, callback)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, callback)
      .subscribe()
    return () => {
      client.removeChannel(channel)
    }
  }
  const timer = setInterval(callback, 8000)
  return () => clearInterval(timer)
}

export const data = {
  login: (email: string, password: string): Promise<LoginResult> =>
    isDemo ? demo.login(email, password) : realLogin(email, password),

  logout: (): Promise<void> => (isDemo ? demo.logout() : realLogout()),

  getDashboard: async (): Promise<DashboardData> => {
    if (isDemo) return demo.getDashboard()
    const { data: res } = await api.get<DashboardData>('/restaurant/dashboard')
    return res
  },

  listOrders: async (): Promise<Order[]> => {
    if (isDemo) return demo.listOrders()
    const { data: res } = await api.get<Order[]>('/orders')
    return res
  },

  getOrder: async (id: string): Promise<Order> => {
    if (isDemo) return demo.getOrder(id)
    const { data: res } = await api.get<Order>(`/orders/${id}`)
    return res
  },

  updateOrderStatus: async (id: string, status: OrderStatus): Promise<Order> => {
    if (isDemo) return demo.updateOrderStatus(id, status)
    const { data: res } = await api.patch<Order>(`/orders/${id}/status`, { status })
    return res
  },

  confirmCashPayment: async (id: string): Promise<Order> => {
    if (isDemo) return demo.confirmCashPayment(id)
    const { data: res } = await api.post<Order>(`/orders/${id}/confirm-cash`)
    return res
  },

  cancelOrder: async (id: string): Promise<Order> => {
    if (isDemo) return demo.cancelOrder(id)
    const { data: res } = await api.post<Order>(`/orders/${id}/cancel`)
    return res
  },

  sendWhatsAppBill: async (id: string): Promise<WhatsAppLog> => {
    if (isDemo) return demo.sendWhatsAppBill(id)
    const { data: res } = await api.post<WhatsAppLog>('/whatsapp/send-bill', { orderId: id })
    return res
  },

  listCategories: async (): Promise<Category[]> => {
    if (isDemo) return demo.listCategories()
    const { data: res } = await api.get<Category[]>('/categories')
    return res
  },

  saveCategory: async (input: { id?: string; name: string; kind: Category['kind'] }): Promise<Category> => {
    if (isDemo) return demo.saveCategory(input)
    const { data: res } = input.id
      ? await api.patch<Category>(`/categories/${input.id}`, input)
      : await api.post<Category>('/categories', input)
    return res
  },

  deleteCategory: async (id: string): Promise<void> => {
    if (isDemo) return demo.deleteCategory(id)
    await api.delete(`/categories/${id}`)
  },

  listMenu: async (): Promise<MenuItem[]> => {
    if (isDemo) return demo.listMenu()
    const { data: res } = await api.get<MenuItem[]>('/menu')
    return res
  },

  saveMenuItem: async (input: Omit<MenuItem, 'id'> & { id?: string }): Promise<MenuItem> => {
    if (isDemo) return demo.saveMenuItem(input)
    const { data: res } = input.id
      ? await api.patch<MenuItem>(`/menu/${input.id}`, input)
      : await api.post<MenuItem>('/menu', input)
    return res
  },

  deleteMenuItem: async (id: string): Promise<void> => {
    if (isDemo) return demo.deleteMenuItem(id)
    await api.delete(`/menu/${id}`)
  },

  setItemAvailability: async (id: string, available: boolean): Promise<MenuItem> => {
    if (isDemo) return demo.setItemAvailability(id, available)
    const { data: res } = await api.patch<MenuItem>(`/menu/${id}/availability`, { available })
    return res
  },

  listTables: async (): Promise<RestaurantTable[]> => {
    if (isDemo) return demo.listTables()
    const { data: res } = await api.get<RestaurantTable[]>('/tables')
    return res
  },

  saveTable: async (input: {
    id?: string
    number: number
    capacity: number
    active: boolean
  }): Promise<RestaurantTable> => {
    if (isDemo) return demo.saveTable(input)
    const { data: res } = input.id
      ? await api.patch<RestaurantTable>(`/tables/${input.id}`, input)
      : await api.post<RestaurantTable>('/tables', input)
    return res
  },

  deleteTable: async (id: string): Promise<void> => {
    if (isDemo) return demo.deleteTable(id)
    await api.delete(`/tables/${id}`)
  },

  rotateQrToken: async (id: string): Promise<RestaurantTable> => {
    if (isDemo) return demo.rotateQrToken(id)
    const { data: res } = await api.post<RestaurantTable>(`/qr/${id}/rotate`)
    return res
  },

  listPayments: async (): Promise<Payment[]> => {
    if (isDemo) return demo.listPayments()
    const { data: res } = await api.get<Payment[]>('/payments')
    return res
  },

  getReports: async (period: SalesReport['period']): Promise<SalesReport> => {
    if (isDemo) return demo.getReports(period)
    const { data: res } = await api.get<SalesReport>('/reports/sales', { params: { period } })
    return res
  },

  listStaff: async (): Promise<StaffMember[]> => {
    if (isDemo) return demo.listStaff()
    const { data: res } = await api.get<StaffMember[]>('/staff')
    return res
  },

  saveStaff: async (input: { name: string; email: string; role: Role; password: string }): Promise<StaffMember> => {
    if (isDemo) return demo.saveStaff(input)
    const { data: res } = await api.post<StaffMember>('/staff', input)
    return res
  },

  setStaffActive: async (id: string, active: boolean): Promise<StaffMember> => {
    if (isDemo) return demo.setStaffActive(id, active)
    const { data: res } = await api.patch<StaffMember>(`/staff/${id}`, { active })
    return res
  },

  getSettings: async (): Promise<RestaurantSettings> => {
    if (isDemo) return demo.getSettings()
    const { data: res } = await api.get<RestaurantSettings>('/settings')
    return res
  },

  saveSettings: async (patch: Partial<RestaurantSettings>): Promise<RestaurantSettings> => {
    if (isDemo) return demo.saveSettings(patch)
    const { data: res } = await api.put<RestaurantSettings>('/settings', patch)
    return res
  },

  changePassword: async (current: string, next: string): Promise<void> => {
    if (isDemo) return demo.changePassword(current, next)
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.updateUser({ password: next })
      if (error) throw new Error(error.message)
      return
    }
    await api.post('/auth/change-password', { currentPassword: current, newPassword: next })
  },

  updateProfile: async (name: string): Promise<void> => {
    if (isDemo) return demo.updateProfile(name)
    await api.patch('/auth/profile', { name })
  },

  simulateNewOrder: async (): Promise<Order> => {
    if (isDemo) return demo.simulateNewOrder()
    throw new Error('Only available in demo mode')
  },

  subscribeOrders: subscribeRealtime,
}

export { apiErrorMessage, isDemo }
