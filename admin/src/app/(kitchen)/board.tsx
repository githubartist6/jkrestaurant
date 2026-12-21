import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import React, { useEffect, useMemo, useRef, useState } from 'react'
import { FlatList, Platform, RefreshControl, ScrollView, Text, View } from 'react-native'
import { KitchenOrderCard } from '@/components/KitchenOrderCard'
import { Chip, EmptyState, IconButton, PageHeader, Screen } from '@/components/ui'
import { apiErrorMessage, isDemo } from '@/lib/api'
import { data as api } from '@/lib/data'
import { ORDER_STATUS_LABEL } from '@/lib/format'
import { notifyNewOrder, requestNotificationPermission } from '@/lib/notifications'
import { playOrderAlert } from '@/lib/sound'
import type { Order, OrderStatus } from '@/lib/types'
import { useOrdersStore } from '@/store/orders'
import { usePrefsStore } from '@/store/prefs'
import { toast } from '@/store/toast'
import { useTheme } from '@/theme/useTheme'

const TABS: OrderStatus[] = ['pending', 'accepted', 'preparing', 'ready', 'served']

export default function KitchenBoardScreen() {
  const t = useTheme()
  const router = useRouter()
  const orders = useOrdersStore((s) => s.orders)
  const loaded = useOrdersStore((s) => s.loaded)
  const loading = useOrdersStore((s) => s.loading)
  const refreshing = useOrdersStore((s) => s.refreshing)
  const error = useOrdersStore((s) => s.error)
  const fetchOrders = useOrdersStore((s) => s.fetch)
  const refresh = useOrdersStore((s) => s.refresh)
  const setStatus = useOrdersStore((s) => s.setStatus)
  const soundEnabled = usePrefsStore((s) => s.soundEnabled)
  const setSound = usePrefsStore((s) => s.setSound)
  const [tab, setTab] = useState<OrderStatus>('pending')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [simulating, setSimulating] = useState(false)
  const knownPending = useRef<Set<string> | null>(null)

  useEffect(() => {
    fetchOrders()
    requestNotificationPermission()
  }, [fetchOrders])

  useEffect(() => api.subscribeOrders(() => fetchOrders(true)), [fetchOrders])

  useEffect(() => {
    const pending = orders.filter((o) => o.status === 'pending')
    if (knownPending.current === null) {
      if (loaded) knownPending.current = new Set(pending.map((o) => o.id))
      return
    }
    const fresh = pending.filter((o) => !knownPending.current!.has(o.id))
    pending.forEach((o) => knownPending.current!.add(o.id))
    if (fresh.length === 0) return
    const first = fresh[0]
    const prefs = usePrefsStore.getState()
    if (prefs.soundEnabled) playOrderAlert()
    if (prefs.vibrationEnabled && Platform.OS !== 'web') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
    }
    const qty = first.items.reduce((s, i) => s + i.quantity, 0)
    notifyNewOrder('New order received', `Table ${first.tableNumber} • Order #${first.orderNumber} • ${qty} items`)
    toast.info(`New order #${first.orderNumber} • Table ${first.tableNumber}`)
  }, [orders, loaded])

  const counts = useMemo(() => {
    const map: Record<string, number> = {}
    orders.forEach((o) => {
      map[o.status] = (map[o.status] ?? 0) + 1
    })
    return map
  }, [orders])

  const visible = useMemo(
    () =>
      orders
        .filter((o) => o.status === tab)
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()),
    [orders, tab],
  )

  async function advance(order: Order, next: OrderStatus) {
    if (busyId) return
    setBusyId(order.id)
    try {
      await setStatus(order.id, next)
      if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {})
      toast.success(`#${order.orderNumber} • ${ORDER_STATUS_LABEL[next]}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function simulateOrder() {
    if (simulating) return
    setSimulating(true)
    try {
      const order = await api.simulateNewOrder()
      toast.info(`Demo order #${order.orderNumber} created for Table ${order.tableNumber}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setSimulating(false)
    }
  }

  return (
    <Screen>
      <PageHeader
        title="Kitchen"
        subtitle="Live orders • updates automatically"
        right={
          <>
            {isDemo ? (
              <IconButton
                icon="add-circle-outline"
                accessibilityLabel="Simulate a new customer order"
                onPress={simulateOrder}
                disabled={simulating}
              />
            ) : null}
            <IconButton
              icon={soundEnabled ? 'volume-high-outline' : 'volume-mute-outline'}
              accessibilityLabel={soundEnabled ? 'Mute new order sound' : 'Unmute new order sound'}
              color={soundEnabled ? t.primary : t.muted}
              onPress={() => {
                setSound(!soundEnabled)
                toast.info(soundEnabled ? 'New order sound muted' : 'New order sound on')
              }}
            />
          </>
        }
      />

      <View style={{ paddingBottom: 12 }}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {TABS.map((status) => (
            <Chip
              key={status}
              label={status === 'pending' ? 'New' : ORDER_STATUS_LABEL[status]}
              active={tab === status}
              count={counts[status] ?? 0}
              onPress={() => setTab(status)}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={visible}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 32, gap: 14, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => refresh()} tintColor={t.primary} />
        }
        renderItem={({ item }) => (
          <KitchenOrderCard
            order={item}
            busy={busyId === item.id}
            onPress={() => router.push(`/order/${item.id}`)}
            onAdvance={advance}
          />
        )}
        ListEmptyComponent={
          loading && !loaded ? (
            <View style={{ paddingTop: 60, alignItems: 'center' }}>
              <Text style={{ color: t.muted, fontSize: 14 }}>Loading orders…</Text>
            </View>
          ) : (
            <EmptyState
              icon={error ? 'cloud-offline-outline' : tab === 'pending' ? 'notifications-outline' : 'checkmark-done-outline'}
              title={
                error
                  ? 'Could not load orders'
                  : tab === 'pending'
                    ? 'No new orders'
                    : `No ${ORDER_STATUS_LABEL[tab].toLowerCase()} orders`
              }
              message={
                error ??
                (tab === 'pending'
                  ? 'New orders will appear here with a sound alert the moment they are placed.'
                  : 'Orders move here as you update their status.')
              }
            />
          )
        }
      />
    </Screen>
  )
}
