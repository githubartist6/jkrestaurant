import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useMemo, useState } from 'react'
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { PaymentStatusBadge } from '@/components/StatusBadge'
import { Button, Card, Chip, EmptyState, PageHeader, Screen } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { data as api } from '@/lib/data'
import { formatMoney, formatTime, timeAgo } from '@/lib/format'
import type { Payment, PaymentStatus } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

type Filter = 'all' | PaymentStatus

const FILTERS: { label: string; value: Filter }[] = [
  { label: 'All', value: 'all' },
  { label: 'Paid', value: 'paid' },
  { label: 'Pending', value: 'pending' },
  { label: 'Failed', value: 'failed' },
  { label: 'Refunded', value: 'refunded' },
]

export default function PaymentsScreen() {
  const t = useTheme()
  const router = useRouter()
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [filter, setFilter] = useState<Filter>('all')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      setPayments(await api.listPayments())
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load payments'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      load(true)
    }, [load]),
  )

  const summary = useMemo(() => {
    const paid = payments.filter((p) => p.status === 'paid')
    return {
      online: paid.filter((p) => p.method === 'online').reduce((s, p) => s + p.amount, 0),
      cash: paid.filter((p) => p.method === 'cash').reduce((s, p) => s + p.amount, 0),
      pending: payments.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amount, 0),
    }
  }, [payments])

  const visible = useMemo(
    () => (filter === 'all' ? payments : payments.filter((p) => p.status === filter)),
    [payments, filter],
  )

  async function confirmCash(payment: Payment) {
    if (busyId) return
    setBusyId(payment.id)
    try {
      await api.confirmCashPayment(payment.orderId)
      setPayments((prev) =>
        prev.map((p) => (p.id === payment.id ? { ...p, status: 'paid' as PaymentStatus } : p)),
      )
      toast.success(`Cash payment confirmed for #${payment.orderNumber}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <Screen>
      <PageHeader title="Payments" subtitle="Online and cash collections" onBack={() => router.back()} />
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
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Card style={{ flex: 1, gap: 4 }}>
            <Text style={styles.smallLabel}>Online received</Text>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{formatMoney(summary.online)}</Text>
          </Card>
          <Card style={{ flex: 1, gap: 4 }}>
            <Text style={styles.smallLabel}>Cash received</Text>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{formatMoney(summary.cash)}</Text>
          </Card>
        </View>
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: t.warningSoft, borderColor: t.warning }}>
          <Ionicons name="hourglass-outline" size={18} color={t.warning} />
          <Text style={{ color: t.warning, fontSize: 13, fontWeight: '700', flex: 1 }}>
            {formatMoney(summary.pending)} awaiting confirmation
          </Text>
        </Card>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip key={f.value} label={f.label} active={filter === f.value} onPress={() => setFilter(f.value)} />
          ))}
        </ScrollView>

        {visible.length === 0 ? (
          <Card>
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'card-outline'}
              title={error ? 'Could not load payments' : loading ? 'Loading payments…' : 'No payments here'}
              message={error ?? 'Payments appear here as soon as customers pay for their orders.'}
            />
          </Card>
        ) : (
          visible.map((payment) => (
            <View
              key={payment.id}
              style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}
            >
              <Pressable
                onPress={() => router.push(`/order/${payment.orderId}`)}
                accessibilityRole="button"
                accessibilityLabel={`Payment for order ${payment.orderNumber}`}
                style={({ pressed }) => ({
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  opacity: pressed ? 0.85 : 1,
                })}
              >
                <View style={[styles.iconBox, { backgroundColor: t.surfaceAlt }]}>
                  <Ionicons
                    name={payment.method === 'cash' ? 'cash-outline' : 'card-outline'}
                    size={18}
                    color={t.text}
                  />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>
                    #{payment.orderNumber} • Table {payment.tableNumber}
                  </Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>
                    {payment.method === 'cash' ? 'Cash' : 'Online • Razorpay'} • {timeAgo(payment.createdAt)},{' '}
                    {formatTime(payment.createdAt)}
                  </Text>
                  {payment.reference ? (
                    <Text style={{ color: t.muted, fontSize: 11 }} numberOfLines={1}>
                      Ref: {payment.reference}
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{formatMoney(payment.amount)}</Text>
                <PaymentStatusBadge status={payment.status} />
                {payment.status === 'pending' && payment.method === 'cash' ? (
                  <Button
                    label="Confirm"
                    size="sm"
                    variant="success"
                    fullWidth={false}
                    loading={busyId === payment.id}
                    onPress={() => confirmCash(payment)}
                  />
                ) : null}
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  smallLabel: { color: '#8E97C4', fontSize: 12, fontWeight: '600' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
  },
  iconBox: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
})
