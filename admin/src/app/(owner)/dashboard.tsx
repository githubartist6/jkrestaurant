import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { useCallback, useEffect, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { BarChart, StatCard } from '@/components/Charts'
import { OrderCard } from '@/components/OrderCard'
import { Avatar, Card, EmptyState, Screen, type IconName } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { data as api } from '@/lib/data'
import { formatMoney, greeting } from '@/lib/format'
import type { DashboardData } from '@/lib/types'
import { useAuthStore } from '@/store/auth'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

function compactMoney(value: number) {
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`
  return `₹${value}`
}

const QUICK_ACTIONS: { label: string; icon: IconName; href: string }[] = [
  { label: 'Add Item', icon: 'add-circle-outline', href: '/menu-item' },
  { label: 'QR Codes', icon: 'qr-code-outline', href: '/qr' },
  { label: 'Reports', icon: 'bar-chart-outline', href: '/reports' },
]

export default function DashboardScreen() {
  const t = useTheme()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const [dash, setDash] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const next = await api.getDashboard()
      setDash(next)
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load the dashboard'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => api.subscribeOrders(() => load(true)), [load])

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              load(true)
            }}
            tintColor={t.primary}
          />
        }
      >
        <View style={styles.topRow}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{today}</Text>
            <Text style={{ color: t.text, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 }}>
              {greeting()}, {user?.name.split(' ')[0] ?? 'Owner'}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push('/account')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Avatar name={user?.name ?? 'Owner'} size={44} />
          </Pressable>
        </View>

        {error ? (
          <Card style={{ borderColor: t.danger, backgroundColor: t.dangerSoft }}>
            <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </Card>
        ) : null}

        <View style={styles.statGrid}>
          <StatCard
            icon="cash-outline"
            label="Today's Sales"
            value={dash ? formatMoney(dash.todaySales) : '—'}
            hint="Paid orders only"
            tone="success"
          />
          <StatCard
            icon="receipt-outline"
            label="Orders Today"
            value={dash ? String(dash.todayOrders) : '—'}
            hint="Excludes cancelled"
            tone="primary"
          />
          <StatCard
            icon="hourglass-outline"
            label="Pending Payments"
            value={dash ? formatMoney(dash.pendingPayments) : '—'}
            hint={dash ? `${dash.pendingPaymentsCount} awaiting confirmation` : ' '}
            tone="warning"
          />
          <StatCard
            icon="grid-outline"
            label="Active Tables"
            value={dash ? `${dash.activeTables}/${dash.totalTables}` : '—'}
            hint="Tables with live orders"
            tone="info"
          />
        </View>

        <Card style={{ gap: 14 }}>
          <View style={styles.cardHead}>
            <View>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Sales this week</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>Last 7 days, paid orders</Text>
            </View>
            <View style={[styles.legend, { backgroundColor: t.primarySoft }]}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: t.primary }} />
              <Text style={{ color: t.text, fontSize: 11, fontWeight: '700' }}>Revenue</Text>
            </View>
          </View>
          {dash ? (
            <BarChart data={dash.weekSales} formatValue={compactMoney} />
          ) : (
            <View style={{ height: 150, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: t.muted, fontSize: 13 }}>{loading ? 'Loading sales…' : 'No sales data'}</Text>
            </View>
          )}
        </Card>

        <View style={{ gap: 12 }}>
          <View style={styles.sectionHead}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>Live Orders</Text>
            <Pressable
              onPress={() => router.push('/orders')}
              accessibilityRole="button"
              accessibilityLabel="View all orders"
              hitSlop={8}
            >
              <Text style={{ color: t.primary, fontSize: 13, fontWeight: '700' }}>View all</Text>
            </Pressable>
          </View>
          {dash && dash.liveOrders.length > 0 ? (
            dash.liveOrders.slice(0, 3).map((order) => (
              <OrderCard key={order.id} order={order} onPress={() => router.push(`/order/${order.id}`)} />
            ))
          ) : (
            <Card>
              <EmptyState
                icon="checkmark-done-outline"
                title="All caught up"
                message="New orders will appear here the moment a customer places one."
              />
            </Card>
          )}
        </View>

        <View style={{ gap: 12 }}>
          <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>Quick Actions</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {QUICK_ACTIONS.map((action) => (
              <Pressable
                key={action.label}
                onPress={() => router.push(action.href as never)}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                style={({ pressed }) => [
                  styles.quick,
                  { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.8 : 1 },
                ]}
              >
                <View style={[styles.quickIcon, { backgroundColor: t.primarySoft }]}>
                  <Ionicons name={action.icon} size={20} color={t.primary} />
                </View>
                <Text style={{ color: t.text, fontSize: 13, fontWeight: '700' }}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { padding: 20, paddingBottom: 32, gap: 20 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  quick: {
    flex: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    gap: 10,
    alignItems: 'flex-start',
  },
  quickIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
