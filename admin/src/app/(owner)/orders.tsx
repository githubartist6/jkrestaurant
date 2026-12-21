import { useRouter } from 'expo-router'
import React, { useEffect, useMemo, useState } from 'react'
import { FlatList, RefreshControl, ScrollView, Text, View } from 'react-native'
import { OrderCard } from '@/components/OrderCard'
import { Chip, EmptyState, IconButton, PageHeader, Screen } from '@/components/ui'
import { data as api } from '@/lib/data'
import { ORDER_STATUS_LABEL } from '@/lib/format'
import type { OrderStatus } from '@/lib/types'
import { useOrdersStore } from '@/store/orders'
import { useTheme } from '@/theme/useTheme'

type Filter = 'all' | OrderStatus

const FILTERS: Filter[] = ['all', 'pending', 'accepted', 'preparing', 'ready', 'served', 'completed', 'cancelled']

export default function OrdersScreen() {
  const t = useTheme()
  const router = useRouter()
  const orders = useOrdersStore((s) => s.orders)
  const loading = useOrdersStore((s) => s.loading)
  const loaded = useOrdersStore((s) => s.loaded)
  const refreshing = useOrdersStore((s) => s.refreshing)
  const error = useOrdersStore((s) => s.error)
  const fetchOrders = useOrdersStore((s) => s.fetch)
  const refresh = useOrdersStore((s) => s.refresh)
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    fetchOrders()
  }, [fetchOrders])

  useEffect(() => api.subscribeOrders(() => fetchOrders(true)), [fetchOrders])

  const counts = useMemo(() => {
    const map: Record<string, number> = { all: orders.length }
    orders.forEach((o) => {
      map[o.status] = (map[o.status] ?? 0) + 1
    })
    return map
  }, [orders])

  const visible = useMemo(
    () => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
    [orders, filter],
  )

  return (
    <Screen>
      <PageHeader
        title="Orders"
        subtitle={`${orders.length} orders • live updates on`}
        right={<IconButton icon="refresh-outline" onPress={() => refresh()} accessibilityLabel="Refresh orders" />}
      />

      <View style={{ paddingBottom: 12 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {FILTERS.map((f) => (
            <Chip
              key={f}
              label={f === 'all' ? 'All' : ORDER_STATUS_LABEL[f]}
              active={filter === f}
              count={counts[f] ?? 0}
              onPress={() => setFilter(f)}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 12, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => refresh()} tintColor={t.primary} />
        }
        renderItem={({ item }) => (
          <OrderCard order={item} onPress={() => router.push(`/order/${item.id}`)} />
        )}
        ListEmptyComponent={
          loading && !loaded ? (
            <View style={{ paddingTop: 60, alignItems: 'center' }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Loading orders…</Text>
            </View>
          ) : (
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'receipt-outline'}
              title={error ? 'Could not load orders' : 'No orders here'}
              message={error ?? 'Orders placed from the customer app will show up in this list instantly.'}
            />
          )
        }
      />
    </Screen>
  )
}
