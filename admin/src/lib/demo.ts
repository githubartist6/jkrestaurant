import type {
  Category,
  DashboardData,
  LoginResult,
  MenuItem,
  Order,
  OrderItem,
  OrderStatus,
  Payment,
  PaymentMethod,
  PaymentStatus,
  RestaurantSettings,
  RestaurantTable,
  Role,
  SalesReport,
  StaffMember,
  User,
  WhatsAppLog,
} from './types'

const MIN = 60_000
const HOUR = 3_600_000
const DAY = 86_400_000

const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 10)}`
const iso = (msAgo: number) => new Date(Date.now() - msAgo).toISOString()
const round2 = (n: number) => Math.round(n * 100) / 100

function makeToken() {
  const chars = 'abcdef0123456789'
  let out = ''
  for (let i = 0; i < 32; i++) out += chars[Math.floor(Math.random() * chars.length)]
  return out
}

function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const IMG = {
  paneerTikka: 'https://images.unsplash.com/photo-1567188040759-fb8a883dc6d8?w=400&q=80',
  chickenTikka: 'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=400&q=80',
  springRolls: 'https://images.unsplash.com/photo-1544025162-d76694265947?w=400&q=80',
  butterChicken: 'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?w=400&q=80',
  paneerMasala: 'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&q=80',
  dalMakhani: 'https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=400&q=80',
  chickenBiryani: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?w=400&q=80',
  vegBiryani: 'https://images.unsplash.com/photo-1596797038530-2c107229654b?w=400&q=80',
  naan: 'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80',
  garlicNaan: 'https://images.unsplash.com/photo-1610057099443-fde8c4d50f91?w=400&q=80',
  roti: 'https://images.unsplash.com/photo-1589302168068-964664d93dc0?w=400&q=80',
  gulabJamun: 'https://images.unsplash.com/photo-1601303516361-4f2d5b1b1b1b?w=400&q=80',
  brownie: 'https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=400&q=80',
  chai: 'https://images.unsplash.com/photo-1544787219-7f47ccb76574?w=400&q=80',
  limeSoda: 'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?w=400&q=80',
  lassi: 'https://images.unsplash.com/photo-1600271886742-f049cd451bba?w=400&q=80',
}

type DB = {
  categories: Category[]
  items: MenuItem[]
  tables: RestaurantTable[]
  orders: Order[]
  staff: StaffMember[]
  settings: RestaurantSettings
  whatsappLogs: WhatsAppLog[]
  nextOrderNumber: number
  passwords: Record<string, string>
}

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((fn) => {
    try {
      fn()
    } catch {
      // listener errors must not break the demo backend
    }
  })
}

function seed(): DB {
  const categories: Category[] = [
    { id: 'cat_starters', name: 'Starters', kind: 'both', sortOrder: 1 },
    { id: 'cat_main', name: 'Main Course', kind: 'both', sortOrder: 2 },
    { id: 'cat_breads', name: 'Breads', kind: 'veg', sortOrder: 3 },
    { id: 'cat_desserts', name: 'Desserts', kind: 'veg', sortOrder: 4 },
    { id: 'cat_beverages', name: 'Beverages', kind: 'veg', sortOrder: 5 },
  ]

  const items: MenuItem[] = [
    { id: 'm1', name: 'Paneer Tikka', description: 'Char-grilled cottage cheese with smoky spices', price: 260, categoryId: 'cat_starters', isVeg: true, imageUrl: IMG.paneerTikka, available: true },
    { id: 'm2', name: 'Chicken Tikka', description: 'Tandoori chicken skewers, mint chutney on the side', price: 320, categoryId: 'cat_starters', isVeg: false, imageUrl: IMG.chickenTikka, available: true },
    { id: 'm3', name: 'Veg Spring Rolls', description: 'Crispy rolls stuffed with garden vegetables', price: 180, categoryId: 'cat_starters', isVeg: true, imageUrl: IMG.springRolls, available: true },
    { id: 'm4', name: 'Butter Chicken', description: 'Tender chicken in a silky tomato-butter gravy', price: 380, categoryId: 'cat_main', isVeg: false, imageUrl: IMG.butterChicken, available: true },
    { id: 'm5', name: 'Paneer Butter Masala', description: 'Soft paneer simmered in rich cashew tomato gravy', price: 300, categoryId: 'cat_main', isVeg: true, imageUrl: IMG.paneerMasala, available: true },
    { id: 'm6', name: 'Dal Makhani', description: 'Slow-cooked black lentils finished with cream', price: 240, categoryId: 'cat_main', isVeg: true, imageUrl: IMG.dalMakhani, available: true },
    { id: 'm7', name: 'Hyderabadi Chicken Biryani', description: 'Dum-cooked basmati rice with spiced chicken', price: 340, categoryId: 'cat_main', isVeg: false, imageUrl: IMG.chickenBiryani, available: true },
    { id: 'm8', name: 'Veg Biryani', description: 'Fragrant basmati rice with seasonal vegetables', price: 260, categoryId: 'cat_main', isVeg: true, imageUrl: IMG.vegBiryani, available: true },
    { id: 'm9', name: 'Butter Naan', description: 'Tandoor-baked naan brushed with butter', price: 50, categoryId: 'cat_breads', isVeg: true, imageUrl: IMG.naan, available: true },
    { id: 'm10', name: 'Garlic Naan', description: 'Naan topped with roasted garlic and coriander', price: 70, categoryId: 'cat_breads', isVeg: true, imageUrl: IMG.garlicNaan, available: true },
    { id: 'm11', name: 'Tandoori Roti', description: 'Whole wheat roti straight from the tandoor', price: 30, categoryId: 'cat_breads', isVeg: true, imageUrl: IMG.roti, available: true },
    { id: 'm12', name: 'Gulab Jamun', description: 'Warm milk dumplings in cardamom syrup', price: 120, categoryId: 'cat_desserts', isVeg: true, imageUrl: IMG.gulabJamun, available: true },
    { id: 'm13', name: 'Chocolate Brownie', description: 'Fudgy brownie served warm with vanilla scoop', price: 180, categoryId: 'cat_desserts', isVeg: true, imageUrl: IMG.brownie, available: true },
    { id: 'm14', name: 'Masala Chai', description: 'Kadak chai brewed with ginger and cardamom', price: 60, categoryId: 'cat_beverages', isVeg: true, imageUrl: IMG.chai, available: true },
    { id: 'm15', name: 'Fresh Lime Soda', description: 'Chilled soda with lime, sweet or salted', price: 90, categoryId: 'cat_beverages', isVeg: true, imageUrl: IMG.limeSoda, available: true },
    { id: 'm16', name: 'Mango Lassi', description: 'Thick Alphonso mango yoghurt shake', price: 110, categoryId: 'cat_beverages', isVeg: true, imageUrl: IMG.lassi, available: true },
  ]

  const tables: RestaurantTable[] = [1, 2, 3, 4, 5].map((n) => ({
    id: `tbl_${n}`,
    number: n,
    capacity: n === 5 ? 6 : 4,
    active: true,
    qrToken: makeToken(),
    occupied: false,
  }))

  const staff: StaffMember[] = [
    { id: 'usr_owner', name: 'Rahul Sharma', email: 'owner@jkrestaurant.app', role: 'owner', active: true, createdAt: iso(90 * DAY) },
    { id: 'usr_kitchen', name: 'Amit Kumar', email: 'kitchen@jkrestaurant.app', role: 'kitchen', active: true, createdAt: iso(60 * DAY) },
    { id: 'usr_kitchen2', name: 'Suresh Yadav', email: 'suresh@jkrestaurant.app', role: 'kitchen', active: false, createdAt: iso(20 * DAY) },
  ]

  const settings: RestaurantSettings = {
    name: 'jkRestaurant',
    address: '12, MG Road, Indore, Madhya Pradesh 452001',
    phone: '+91 98765 43210',
    gstEnabled: true,
    gstPercent: 5,
    whatsappBill: true,
    customerAppUrl: 'https://jkrestaurant.vercel.app',
  }

  const db: DB = {
    categories,
    items,
    tables,
    orders: [],
    staff,
    settings,
    whatsappLogs: [],
    nextOrderNumber: 1037,
    passwords: {
      'owner@jkrestaurant.app': 'Owner@123',
      'kitchen@jkrestaurant.app': 'Kitchen@123',
    },
  }

  const itemById = (id: string) => items.find((i) => i.id === id)!

  const buildOrder = (opts: {
    number: number
    table: number
    status: OrderStatus
    paymentStatus: PaymentStatus
    method: PaymentMethod
    lines: [string, number][]
    createdAt: number
    customerName: string
    customerPhone: string
  }): Order => {
    const orderItems: OrderItem[] = opts.lines.map(([id, qty]) => {
      const m = itemById(id)
      return { id: uid('oi'), menuItemId: m.id, name: m.name, price: m.price, quantity: qty, isVeg: m.isVeg }
    })
    const subtotal = orderItems.reduce((s, i) => s + i.price * i.quantity, 0)
    const tax = settings.gstEnabled ? round2((subtotal * settings.gstPercent) / 100) : 0
    const total = round2(subtotal + tax)
    const flow: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready', 'served', 'completed']
    const history: { status: OrderStatus; at: string }[] = [{ status: 'pending', at: new Date(opts.createdAt).toISOString() }]
    if (opts.status === 'cancelled') {
      history.push({ status: 'cancelled', at: new Date(opts.createdAt + 4 * MIN).toISOString() })
    } else {
      const idx = flow.indexOf(opts.status)
      for (let i = 1; i <= idx; i++) {
        history.push({ status: flow[i], at: new Date(opts.createdAt + i * 6 * MIN).toISOString() })
      }
    }
    return {
      id: `ord_${opts.number}`,
      orderNumber: opts.number,
      tableId: `tbl_${opts.table}`,
      tableNumber: opts.table,
      customerName: opts.customerName,
      customerPhone: opts.customerPhone,
      status: opts.status,
      paymentStatus: opts.paymentStatus,
      paymentMethod: opts.method,
      subtotal,
      tax,
      total,
      items: orderItems,
      createdAt: new Date(opts.createdAt).toISOString(),
      updatedAt: new Date(opts.createdAt + 2 * MIN).toISOString(),
      statusHistory: history,
    }
  }

  const now = Date.now()
  const todayOrders: Order[] = [
    buildOrder({ number: 1042, table: 3, status: 'pending', paymentStatus: 'pending', method: 'cash', lines: [['m4', 1], ['m9', 2], ['m14', 2]], createdAt: now - 2 * MIN, customerName: 'Priya Verma', customerPhone: '+919876500001' }),
    buildOrder({ number: 1041, table: 1, status: 'preparing', paymentStatus: 'paid', method: 'online', lines: [['m7', 1], ['m5', 1], ['m10', 2]], createdAt: now - 14 * MIN, customerName: 'Arjun Mehta', customerPhone: '+919876500002' }),
    buildOrder({ number: 1040, table: 5, status: 'ready', paymentStatus: 'paid', method: 'cash', lines: [['m1', 1], ['m6', 1], ['m11', 3]], createdAt: now - 24 * MIN, customerName: 'Neha Joshi', customerPhone: '+919876500003' }),
    buildOrder({ number: 1039, table: 2, status: 'served', paymentStatus: 'paid', method: 'online', lines: [['m2', 1], ['m8', 1], ['m15', 2], ['m13', 1]], createdAt: now - 48 * MIN, customerName: 'Karan Singh', customerPhone: '+919876500004' }),
    buildOrder({ number: 1038, table: 4, status: 'completed', paymentStatus: 'paid', method: 'cash', lines: [['m4', 1], ['m9', 3], ['m12', 1]], createdAt: now - 95 * MIN, customerName: 'Sneha Patel', customerPhone: '+919876500005' }),
    buildOrder({ number: 1037, table: 1, status: 'cancelled', paymentStatus: 'refunded', method: 'online', lines: [['m3', 1]], createdAt: now - 150 * MIN, customerName: 'Rohit Nair', customerPhone: '+919876500006' }),
  ]
  db.orders.push(...todayOrders)

  const rand = mulberry32(20261219)
  const menuIds = items.map((i) => i.id)
  const names = ['Aarav', 'Diya', 'Vivaan', 'Ananya', 'Ishaan', 'Meera', 'Kabir', 'Riya', 'Dev', 'Tara']
  let number = 1036
  for (let d = 1; d <= 6; d++) {
    const count = 6 + Math.floor(rand() * 4)
    for (let k = 0; k < count; k++) {
      const lineCount = 1 + Math.floor(rand() * 3)
      const lines: [string, number][] = []
      for (let l = 0; l < lineCount; l++) {
        lines.push([menuIds[Math.floor(rand() * menuIds.length)], 1 + Math.floor(rand() * 2)])
      }
      const startOfDay = new Date()
      startOfDay.setHours(0, 0, 0, 0)
      const createdAt = startOfDay.getTime() - d * DAY + (11 + Math.floor(rand() * 10)) * HOUR + Math.floor(rand() * 60) * MIN
      const method: PaymentMethod = rand() > 0.45 ? 'online' : 'cash'
      db.orders.push(
        buildOrder({
          number: number--,
          table: 1 + Math.floor(rand() * 5),
          status: 'completed',
          paymentStatus: 'paid',
          method,
          lines,
          createdAt,
          customerName: `${names[Math.floor(rand() * names.length)]} ${names[Math.floor(rand() * names.length)]}`,
          customerPhone: `+9198765${String(10000 + Math.floor(rand() * 89999))}`,
        }),
      )
    }
  }

  return db
}

let db: DB = seed()

function findOrder(id: string): Order {
  const order = db.orders.find((o) => o.id === id)
  if (!order) throw new Error('Order not found')
  return order
}

function isOccupied(tableId: string): boolean {
  return db.orders.some(
    (o) => o.tableId === tableId && ['pending', 'accepted', 'preparing', 'ready', 'served'].includes(o.status),
  )
}

function startOfToday(): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

function paidRevenue(orders: Order[]): number {
  return orders.filter((o) => o.paymentStatus === 'paid' && o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)
}

function delay<T>(value: T, ms = 120): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms))
}

export const demo = {
  async login(email: string, password: string): Promise<LoginResult> {
    const normalized = email.trim().toLowerCase()
    const member = db.staff.find((s) => s.email.toLowerCase() === normalized)
    if (!member || db.passwords[normalized] !== password) {
      throw new Error('Invalid email or password')
    }
    if (!member.active) throw new Error('This account has been disabled. Contact the owner.')
    const user: User = {
      id: member.id,
      name: member.name,
      email: member.email,
      role: member.role,
      restaurantId: 'rest_jk',
    }
    return delay({ user, token: `demo_${member.id}_${Date.now()}`, refreshToken: null })
  },

  async logout(): Promise<void> {
    return delay(undefined, 50)
  },

  async getDashboard(): Promise<DashboardData> {
    const todayStart = startOfToday()
    const todayOrders = db.orders.filter((o) => new Date(o.createdAt).getTime() >= todayStart && o.status !== 'cancelled')
    const pending = db.orders.filter((o) => o.paymentStatus === 'pending' && o.status !== 'cancelled')
    const weekSales: { label: string; value: number }[] = []
    for (let i = 6; i >= 0; i--) {
      const dayStart = todayStart - i * DAY
      const dayEnd = dayStart + DAY
      const dayOrders = db.orders.filter((o) => {
        const t = new Date(o.createdAt).getTime()
        return t >= dayStart && t < dayEnd
      })
      weekSales.push({
        label: new Date(dayStart).toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
        value: paidRevenue(dayOrders),
      })
    }
    const liveOrders = db.orders
      .filter((o) => ['pending', 'accepted', 'preparing', 'ready'].includes(o.status))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    return delay({
      todaySales: paidRevenue(todayOrders),
      todayOrders: todayOrders.length,
      pendingPayments: pending.reduce((s, o) => s + o.total, 0),
      pendingPaymentsCount: pending.length,
      activeTables: db.tables.filter((t) => isOccupied(t.id)).length,
      totalTables: db.tables.length,
      weekSales,
      liveOrders,
    })
  },

  async listOrders(): Promise<Order[]> {
    return delay([...db.orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
  },

  async getOrder(id: string): Promise<Order> {
    return delay(findOrder(id))
  },

  async updateOrderStatus(id: string, status: OrderStatus): Promise<Order> {
    const order = findOrder(id)
    if (order.status === 'cancelled') throw new Error('This order was cancelled')
    if (order.status === 'completed') throw new Error('This order is already completed')
    if (status === 'accepted' && order.paymentStatus !== 'paid') {
      throw new Error('Payment is not confirmed yet. Confirm the cash payment first.')
    }
    order.status = status
    order.updatedAt = new Date().toISOString()
    order.statusHistory.push({ status, at: order.updatedAt })
    emit()
    return delay(order, 80)
  },

  async confirmCashPayment(id: string): Promise<Order> {
    const order = findOrder(id)
    if (order.paymentMethod !== 'cash') throw new Error('This is not a cash order')
    if (order.paymentStatus === 'paid') throw new Error('Payment is already confirmed')
    if (order.status === 'cancelled') throw new Error('This order was cancelled')
    order.paymentStatus = 'paid'
    order.updatedAt = new Date().toISOString()
    emit()
    return delay(order, 80)
  },

  async cancelOrder(id: string): Promise<Order> {
    const order = findOrder(id)
    if (order.status === 'completed') throw new Error('Completed orders cannot be cancelled')
    if (order.status === 'cancelled') return delay(order, 50)
    order.status = 'cancelled'
    if (order.paymentStatus === 'paid') order.paymentStatus = 'refunded'
    order.updatedAt = new Date().toISOString()
    order.statusHistory.push({ status: 'cancelled', at: order.updatedAt })
    emit()
    return delay(order, 80)
  },

  async sendWhatsAppBill(id: string): Promise<WhatsAppLog> {
    const order = findOrder(id)
    if (order.paymentStatus !== 'paid') throw new Error('Bill can be sent after payment is confirmed')
    const log: WhatsAppLog = {
      id: uid('wa'),
      orderId: order.id,
      orderNumber: order.orderNumber,
      phone: order.customerPhone,
      status: 'sent',
      createdAt: new Date().toISOString(),
    }
    db.whatsappLogs.unshift(log)
    emit()
    return delay(log, 300)
  },

  async listCategories(): Promise<Category[]> {
    return delay([...db.categories].sort((a, b) => a.sortOrder - b.sortOrder))
  },

  async saveCategory(input: { id?: string; name: string; kind: Category['kind'] }): Promise<Category> {
    const name = input.name.trim()
    if (!name) throw new Error('Category name is required')
    const duplicate = db.categories.some(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== input.id,
    )
    if (duplicate) throw new Error('A category with this name already exists')
    if (input.id) {
      const cat = db.categories.find((c) => c.id === input.id)
      if (!cat) throw new Error('Category not found')
      cat.name = name
      cat.kind = input.kind
      emit()
      return delay(cat, 80)
    }
    const cat: Category = {
      id: uid('cat'),
      name,
      kind: input.kind,
      sortOrder: Math.max(0, ...db.categories.map((c) => c.sortOrder)) + 1,
    }
    db.categories.push(cat)
    emit()
    return delay(cat, 80)
  },

  async deleteCategory(id: string): Promise<void> {
    if (db.items.some((i) => i.categoryId === id)) {
      throw new Error('Move or delete the items in this category first')
    }
    db.categories = db.categories.filter((c) => c.id !== id)
    emit()
    return delay(undefined, 80)
  },

  async listMenu(): Promise<MenuItem[]> {
    return delay([...db.items])
  },

  async saveMenuItem(input: Omit<MenuItem, 'id'> & { id?: string }): Promise<MenuItem> {
    const name = input.name.trim()
    if (!name) throw new Error('Item name is required')
    if (!Number.isFinite(input.price) || input.price <= 0) throw new Error('Enter a valid price')
    if (!db.categories.some((c) => c.id === input.categoryId)) throw new Error('Choose a category')
    if (input.id) {
      const item = db.items.find((i) => i.id === input.id)
      if (!item) throw new Error('Menu item not found')
      Object.assign(item, { ...input, name })
      emit()
      return delay(item, 80)
    }
    const item: MenuItem = { ...input, name, id: uid('m') }
    db.items.push(item)
    emit()
    return delay(item, 80)
  },

  async deleteMenuItem(id: string): Promise<void> {
    db.items = db.items.filter((i) => i.id !== id)
    emit()
    return delay(undefined, 80)
  },

  async setItemAvailability(id: string, available: boolean): Promise<MenuItem> {
    const item = db.items.find((i) => i.id === id)
    if (!item) throw new Error('Menu item not found')
    item.available = available
    emit()
    return delay(item, 60)
  },

  async listTables(): Promise<RestaurantTable[]> {
    return delay(
      [...db.tables]
        .sort((a, b) => a.number - b.number)
        .map((t) => ({ ...t, occupied: isOccupied(t.id) })),
    )
  },

  async saveTable(input: { id?: string; number: number; capacity: number; active: boolean }): Promise<RestaurantTable> {
    if (!Number.isInteger(input.number) || input.number < 1) throw new Error('Enter a valid table number')
    if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 20) {
      throw new Error('Capacity must be between 1 and 20')
    }
    const duplicate = db.tables.some((t) => t.number === input.number && t.id !== input.id)
    if (duplicate) throw new Error(`Table ${input.number} already exists`)
    if (input.id) {
      const table = db.tables.find((t) => t.id === input.id)
      if (!table) throw new Error('Table not found')
      table.number = input.number
      table.capacity = input.capacity
      table.active = input.active
      emit()
      return delay({ ...table, occupied: isOccupied(table.id) }, 80)
    }
    const table: RestaurantTable = {
      id: uid('tbl'),
      number: input.number,
      capacity: input.capacity,
      active: input.active,
      qrToken: makeToken(),
      occupied: false,
    }
    db.tables.push(table)
    emit()
    return delay(table, 80)
  },

  async deleteTable(id: string): Promise<void> {
    if (isOccupied(id)) throw new Error('This table has an active order')
    db.tables = db.tables.filter((t) => t.id !== id)
    emit()
    return delay(undefined, 80)
  },

  async rotateQrToken(id: string): Promise<RestaurantTable> {
    const table = db.tables.find((t) => t.id === id)
    if (!table) throw new Error('Table not found')
    table.qrToken = makeToken()
    emit()
    return delay({ ...table, occupied: isOccupied(table.id) }, 80)
  },

  async listPayments(): Promise<Payment[]> {
    const payments: Payment[] = db.orders.map((o) => ({
      id: `pay_${o.id}`,
      orderId: o.id,
      orderNumber: o.orderNumber,
      tableNumber: o.tableNumber,
      amount: o.total,
      method: o.paymentMethod,
      status: o.paymentStatus,
      createdAt: o.createdAt,
      reference: o.paymentMethod === 'online' ? `pay_RZP${o.orderNumber}JK` : null,
    }))
    return delay(payments.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()))
  },

  async getReports(period: SalesReport['period']): Promise<SalesReport> {
    const now = Date.now()
    const todayStart = startOfToday()
    let from = todayStart
    if (period === '7d') from = todayStart - 6 * DAY
    if (period === '30d') from = todayStart - 29 * DAY
    const scoped = db.orders.filter((o) => {
      const t = new Date(o.createdAt).getTime()
      return t >= from && t <= now && o.status !== 'cancelled'
    })
    const paid = scoped.filter((o) => o.paymentStatus === 'paid')
    const revenue = paid.reduce((s, o) => s + o.total, 0)
    const onlineRevenue = paid.filter((o) => o.paymentMethod === 'online').reduce((s, o) => s + o.total, 0)
    const cashRevenue = paid.filter((o) => o.paymentMethod === 'cash').reduce((s, o) => s + o.total, 0)

    const series: { label: string; value: number }[] = []
    if (period === 'today') {
      for (let b = 0; b < 8; b++) {
        const start = todayStart + b * 3 * HOUR
        const end = start + 3 * HOUR
        const bucket = paid.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= start && t < end
        })
        const hour = b * 3
        const label = hour === 0 ? '12a' : hour < 12 ? `${hour}a` : hour === 12 ? '12p' : `${hour - 12}p`
        series.push({ label, value: bucket.reduce((s, o) => s + o.total, 0) })
      }
    } else if (period === '7d') {
      for (let i = 6; i >= 0; i--) {
        const start = todayStart - i * DAY
        const end = start + DAY
        const bucket = paid.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= start && t < end
        })
        series.push({
          label: new Date(start).toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2),
          value: bucket.reduce((s, o) => s + o.total, 0),
        })
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const end = todayStart - i * 5 * DAY + DAY
        const start = end - 5 * DAY
        const bucket = paid.filter((o) => {
          const t = new Date(o.createdAt).getTime()
          return t >= start && t < end
        })
        series.push({
          label: new Date(end - DAY).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
          value: bucket.reduce((s, o) => s + o.total, 0),
        })
      }
    }

    const itemMap = new Map<string, { name: string; quantity: number; revenue: number }>()
    paid.forEach((o) =>
      o.items.forEach((it) => {
        const cur = itemMap.get(it.name) ?? { name: it.name, quantity: 0, revenue: 0 }
        cur.quantity += it.quantity
        cur.revenue += it.price * it.quantity
        itemMap.set(it.name, cur)
      }),
    )
    const topItems = [...itemMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5)

    return delay({
      period,
      revenue,
      orders: scoped.length,
      avgOrderValue: paid.length ? Math.round(revenue / paid.length) : 0,
      onlineRevenue,
      cashRevenue,
      series,
      topItems,
    })
  },

  async listStaff(): Promise<StaffMember[]> {
    return delay([...db.staff])
  },

  async saveStaff(input: { name: string; email: string; role: Role; password: string }): Promise<StaffMember> {
    const name = input.name.trim()
    const email = input.email.trim().toLowerCase()
    if (!name) throw new Error('Name is required')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address')
    if (input.password.length < 8) throw new Error('Password must be at least 8 characters')
    if (db.staff.some((s) => s.email.toLowerCase() === email)) throw new Error('A staff member with this email already exists')
    const member: StaffMember = {
      id: uid('usr'),
      name,
      email,
      role: input.role,
      active: true,
      createdAt: new Date().toISOString(),
    }
    db.staff.push(member)
    db.passwords[email] = input.password
    emit()
    return delay(member, 120)
  },

  async setStaffActive(id: string, active: boolean): Promise<StaffMember> {
    const member = db.staff.find((s) => s.id === id)
    if (!member) throw new Error('Staff member not found')
    member.active = active
    emit()
    return delay(member, 80)
  },

  async getSettings(): Promise<RestaurantSettings> {
    return delay({ ...db.settings })
  },

  async saveSettings(patch: Partial<RestaurantSettings>): Promise<RestaurantSettings> {
    if (patch.name !== undefined && !patch.name.trim()) throw new Error('Restaurant name is required')
    if (patch.gstPercent !== undefined && (patch.gstPercent < 0 || patch.gstPercent > 28)) {
      throw new Error('GST must be between 0 and 28 percent')
    }
    db.settings = { ...db.settings, ...patch }
    emit()
    return delay({ ...db.settings }, 100)
  },

  async changePassword(current: string, next: string): Promise<void> {
    if (!current) throw new Error('Enter your current password')
    if (next.length < 8) throw new Error('New password must be at least 8 characters')
    if (!/[A-Z]/.test(next) || !/[a-z]/.test(next) || !/[0-9]/.test(next)) {
      throw new Error('Use upper case, lower case and a number in the new password')
    }
    return delay(undefined, 150)
  },

  async updateProfile(name: string): Promise<void> {
    if (!name.trim()) throw new Error('Name is required')
    return delay(undefined, 100)
  },

  async simulateNewOrder(): Promise<Order> {
    const table = db.tables[Math.floor(Math.random() * db.tables.length)]
    const pool = db.items.filter((i) => i.available)
    const picks = new Set<string>()
    while (picks.size < 2 + Math.floor(Math.random() * 2)) {
      picks.add(pool[Math.floor(Math.random() * pool.length)].id)
    }
    const lines: [string, number][] = [...picks].map((id) => [id, 1 + Math.floor(Math.random() * 2)])
    const number = db.nextOrderNumber++
    const order: Order = {
      id: `ord_${number}`,
      orderNumber: number,
      tableId: table.id,
      tableNumber: table.number,
      customerName: 'Walk-in Guest',
      customerPhone: '+919876500099',
      status: 'pending',
      paymentStatus: 'pending',
      paymentMethod: 'cash',
      subtotal: 0,
      tax: 0,
      total: 0,
      items: lines.map(([id, qty]) => {
        const m = db.items.find((i) => i.id === id)!
        return { id: uid('oi'), menuItemId: m.id, name: m.name, price: m.price, quantity: qty, isVeg: m.isVeg }
      }),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      statusHistory: [{ status: 'pending', at: new Date().toISOString() }],
    }
    order.subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0)
    order.tax = db.settings.gstEnabled ? round2((order.subtotal * db.settings.gstPercent) / 100) : 0
    order.total = round2(order.subtotal + order.tax)
    db.orders.unshift(order)
    emit()
    return delay(order, 60)
  },

  subscribeOrders(callback: () => void): () => void {
    listeners.add(callback)
    return () => {
      listeners.delete(callback)
    }
  },
}
