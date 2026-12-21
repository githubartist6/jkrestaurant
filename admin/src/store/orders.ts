import { create } from 'zustand'
import { apiErrorMessage } from '@/lib/api'
import { data } from '@/lib/data'
import type { Order, OrderStatus } from '@/lib/types'

type OrdersState = {
  orders: Order[]
  loading: boolean
  refreshing: boolean
  loaded: boolean
  error: string | null
  fetch: (silent?: boolean) => Promise<void>
  refresh: () => Promise<void>
  setStatus: (id: string, status: OrderStatus) => Promise<void>
  confirmCash: (id: string) => Promise<void>
  cancel: (id: string) => Promise<void>
  getById: (id: string) => Order | undefined
  reset: () => void
}

function replaceOrder(orders: Order[], next: Order): Order[] {
  return orders.map((o) => (o.id === next.id ? next : o))
}

export const useOrdersStore = create<OrdersState>((set, get) => ({
  orders: [],
  loading: false,
  refreshing: false,
  loaded: false,
  error: null,

  fetch: async (silent = false) => {
    if (!silent) set({ loading: !get().loaded, error: null })
    try {
      const orders = await data.listOrders()
      set({ orders, loaded: true, error: null })
    } catch (error) {
      set({ error: apiErrorMessage(error, 'Could not load orders') })
    } finally {
      set({ loading: false })
    }
  },

  refresh: async () => {
    set({ refreshing: true })
    try {
      const orders = await data.listOrders()
      set({ orders, loaded: true, error: null })
    } catch (error) {
      set({ error: apiErrorMessage(error, 'Could not refresh orders') })
    } finally {
      set({ refreshing: false })
    }
  },

  setStatus: async (id, status) => {
    const updated = await data.updateOrderStatus(id, status)
    set({ orders: replaceOrder(get().orders, updated) })
  },

  confirmCash: async (id) => {
    const updated = await data.confirmCashPayment(id)
    set({ orders: replaceOrder(get().orders, updated) })
  },

  cancel: async (id) => {
    const updated = await data.cancelOrder(id)
    set({ orders: replaceOrder(get().orders, updated) })
  },

  getById: (id) => get().orders.find((o) => o.id === id),

  reset: () => set({ orders: [], loading: false, refreshing: false, loaded: false, error: null }),
}))
