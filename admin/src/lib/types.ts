export type Role = 'owner' | 'kitchen'

export type OrderStatus =
  | 'pending'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'served'
  | 'completed'
  | 'cancelled'

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded'
export type PaymentMethod = 'cash' | 'online'

export interface User {
  id: string
  name: string
  email: string
  role: Role
  restaurantId: string
}

export interface OrderItem {
  id: string
  menuItemId: string
  name: string
  price: number
  quantity: number
  isVeg: boolean
}

export interface Order {
  id: string
  orderNumber: number
  tableId: string
  tableNumber: number
  customerName: string
  customerPhone: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  paymentMethod: PaymentMethod
  subtotal: number
  tax: number
  total: number
  items: OrderItem[]
  createdAt: string
  updatedAt: string
  statusHistory: { status: OrderStatus; at: string }[]
}

export interface Category {
  id: string
  name: string
  kind: 'veg' | 'nonveg' | 'both'
  sortOrder: number
}

export interface MenuItem {
  id: string
  name: string
  description: string
  price: number
  categoryId: string
  isVeg: boolean
  imageUrl: string
  available: boolean
}

export interface RestaurantTable {
  id: string
  number: number
  capacity: number
  active: boolean
  qrToken: string
  occupied: boolean
}

export interface Payment {
  id: string
  orderId: string
  orderNumber: number
  tableNumber: number
  amount: number
  method: PaymentMethod
  status: PaymentStatus
  createdAt: string
  reference: string | null
}

export interface StaffMember {
  id: string
  name: string
  email: string
  role: Role
  active: boolean
  createdAt: string
}

export interface RestaurantSettings {
  name: string
  address: string
  phone: string
  gstEnabled: boolean
  gstPercent: number
  whatsappBill: boolean
  customerAppUrl: string
}

export interface DashboardData {
  todaySales: number
  todayOrders: number
  pendingPayments: number
  pendingPaymentsCount: number
  activeTables: number
  totalTables: number
  weekSales: { label: string; value: number }[]
  liveOrders: Order[]
}

export interface SalesReport {
  period: 'today' | '7d' | '30d'
  revenue: number
  orders: number
  avgOrderValue: number
  onlineRevenue: number
  cashRevenue: number
  series: { label: string; value: number }[]
  topItems: { name: string; quantity: number; revenue: number }[]
}

export interface LoginResult {
  user: User
  token: string
  refreshToken: string | null
}

export interface WhatsAppLog {
  id: string
  orderId: string
  orderNumber: number
  phone: string
  status: 'sent' | 'failed'
  createdAt: string
}
