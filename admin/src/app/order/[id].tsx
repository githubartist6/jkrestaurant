import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { OrderStatusBadge, PaymentStatusBadge } from '@/components/StatusBadge'
import { Button, Card, EmptyState, PageHeader, Screen } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import {
  formatDateTime,
  formatMoney,
  formatTime,
  nextStatus,
  nextStatusLabel,
  ORDER_FLOW,
  ORDER_STATUS_LABEL,
} from '@/lib/format'
import type { Order } from '@/lib/types'
import { useAuthStore } from '@/store/auth'
import { useOrdersStore } from '@/store/orders'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

function Timeline({ order }: { order: Order }) {
  const t = useTheme()
  const cancelled = order.status === 'cancelled'
  const currentIndex = ORDER_FLOW.indexOf(order.status)
  return (
    <View>
      {ORDER_FLOW.map((step, i) => {
        const done = !cancelled && currentIndex >= i
        const isCurrent = !cancelled && currentIndex === i
        const hist = order.statusHistory.find((h) => h.status === step)
        return (
          <View key={step} style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ alignItems: 'center', width: 20 }}>
              <View
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 7,
                  borderWidth: 2,
                  borderColor: done ? t.primary : t.border,
                  backgroundColor: done ? t.primary : 'transparent',
                  marginTop: 3,
                }}
              />
              {i < ORDER_FLOW.length - 1 ? (
                <View
                  style={{
                    width: 2,
                    flex: 1,
                    backgroundColor: done ? t.primary : t.border,
                    marginVertical: 2,
                  }}
                />
              ) : null}
            </View>
            <View
              style={{
                flex: 1,
                paddingBottom: i < ORDER_FLOW.length - 1 ? 14 : 0,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  color: done ? t.text : t.muted,
                  fontSize: 14,
                  fontWeight: isCurrent ? '800' : '600',
                }}
              >
                {ORDER_STATUS_LABEL[step]}
              </Text>
              {hist ? <Text style={{ color: t.muted, fontSize: 12 }}>{formatTime(hist.at)}</Text> : null}
            </View>
          </View>
        )
      })}
      {cancelled ? (
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 4 }}>
          <View style={{ width: 20, alignItems: 'center' }}>
            <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: t.danger, marginTop: 3 }} />
          </View>
          <Text style={{ color: t.danger, fontSize: 14, fontWeight: '800' }}>Cancelled</Text>
        </View>
      ) : null}
    </View>
  )
}

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const t = useTheme()
  const user = useAuthStore((s) => s.user)
  const isOwner = user?.role === 'owner'
  const order = useOrdersStore((s) => s.orders.find((o) => o.id === id))
  const loaded = useOrdersStore((s) => s.loaded)
  const fetchOrders = useOrdersStore((s) => s.fetch)
  const setStatus = useOrdersStore((s) => s.setStatus)
  const confirmCash = useOrdersStore((s) => s.confirmCash)
  const cancelOrder = useOrdersStore((s) => s.cancel)
  const [busy, setBusy] = useState<'status' | 'cash' | 'cancel' | 'bill' | null>(null)

  useEffect(() => {
    if (!order) fetchOrders(true)
  }, [order, fetchOrders])

  useEffect(() => api.subscribeOrders(() => fetchOrders(true)), [fetchOrders])

  if (!order) {
    return (
      <Screen>
        <PageHeader title="Order" onBack={() => router.back()} />
        <EmptyState
          icon={loaded ? 'alert-circle-outline' : 'time-outline'}
          title={loaded ? 'Order not found' : 'Loading order…'}
          message={loaded ? 'This order may have been removed.' : undefined}
        />
      </Screen>
    )
  }

  const next = nextStatus(order.status)
  const nextLabel = nextStatusLabel(order.status)
  const paymentLocked = order.status === 'pending' && order.paymentStatus !== 'paid'
  const canCancel = order.status !== 'completed' && order.status !== 'cancelled'
  const gstPercent = order.subtotal > 0 ? Math.round((order.tax / order.subtotal) * 100) : 0

  async function onAdvance() {
    if (!order || !next) return
    setBusy('status')
    try {
      await setStatus(order.id, next)
      toast.success(`Order #${order.orderNumber} marked ${ORDER_STATUS_LABEL[next]}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function onConfirmCash() {
    if (!order) return
    setBusy('cash')
    try {
      await confirmCash(order.id)
      toast.success(`Cash payment confirmed for #${order.orderNumber}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function onCancel() {
    if (!order) return
    const ok = await confirmAction(
      'Cancel this order?',
      `Order #${order.orderNumber} for Table ${order.tableNumber} will be cancelled. Paid amounts are marked for refund.`,
      'Cancel order',
      true,
    )
    if (!ok) return
    setBusy('cancel')
    try {
      await cancelOrder(order.id)
      toast.success(`Order #${order.orderNumber} cancelled`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  async function onSendBill() {
    if (!order) return
    setBusy('bill')
    try {
      await api.sendWhatsAppBill(order.id)
      toast.success(`Bill sent to ${order.customerPhone} on WhatsApp`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <Screen>
      <PageHeader
        title={`Order #${order.orderNumber}`}
        subtitle={`Table ${order.tableNumber} • ${formatDateTime(order.createdAt)}`}
        onBack={() => router.back()}
        right={<OrderStatusBadge status={order.status} />}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}>
                <Ionicons name="person-outline" size={18} color={t.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>{order.customerName}</Text>
                <Text style={{ color: t.muted, fontSize: 13 }}>{order.customerPhone}</Text>
              </View>
            </View>
            <View style={[styles.tablePill, { backgroundColor: t.surfaceAlt, borderColor: t.border }]}>
              <Ionicons name="grid-outline" size={14} color={t.muted} />
              <Text style={{ color: t.text, fontSize: 13, fontWeight: '800' }}>Table {order.tableNumber}</Text>
            </View>
          </View>
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={[styles.cardTitle, { color: t.text }]}>Order Status</Text>
          <Timeline order={order} />
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={[styles.cardTitle, { color: t.text }]}>Items</Text>
          {order.items.map((item) => (
            <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 3,
                  borderWidth: 1.5,
                  borderColor: item.isVeg ? t.success : t.danger,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  style={{
                    width: 5,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: item.isVeg ? t.success : t.danger,
                  }}
                />
              </View>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '600', flex: 1 }}>
                {item.name}
              </Text>
              <Text style={{ color: t.muted, fontSize: 13 }}>
                {item.quantity} × {formatMoney(item.price)}
              </Text>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700', minWidth: 64, textAlign: 'right' }}>
                {formatMoney(item.price * item.quantity)}
              </Text>
            </View>
          ))}
          <View style={{ height: 1, backgroundColor: t.border, marginVertical: 2 }} />
          <View style={styles.rowBetween}>
            <Text style={{ color: t.muted, fontSize: 13 }}>Subtotal</Text>
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '600' }}>{formatMoney(order.subtotal)}</Text>
          </View>
          {order.tax > 0 ? (
            <View style={styles.rowBetween}>
              <Text style={{ color: t.muted, fontSize: 13 }}>GST ({gstPercent}%)</Text>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '600' }}>{formatMoney(order.tax)}</Text>
            </View>
          ) : null}
          <View style={styles.rowBetween}>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Total</Text>
            <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{formatMoney(order.total)}</Text>
          </View>
        </Card>

        <Card style={{ gap: 12 }}>
          <View style={styles.rowBetween}>
            <Text style={[styles.cardTitle, { color: t.text }]}>Payment</Text>
            <PaymentStatusBadge status={order.paymentStatus} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.iconBox, { backgroundColor: t.surfaceAlt }]}>
              <Ionicons
                name={order.paymentMethod === 'cash' ? 'cash-outline' : 'card-outline'}
                size={18}
                color={t.text}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>
                {order.paymentMethod === 'cash' ? 'Cash on table' : 'Online • Razorpay'}
              </Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>
                {order.paymentMethod === 'cash'
                  ? 'Owner confirms the cash before the kitchen starts.'
                  : 'Verified on the server through the Razorpay signature.'}
              </Text>
            </View>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{formatMoney(order.total)}</Text>
          </View>

          {order.paymentMethod === 'cash' && order.paymentStatus === 'pending' && isOwner ? (
            <Button
              label="Confirm Cash Received"
              icon="checkmark-circle-outline"
              variant="success"
              loading={busy === 'cash'}
              onPress={onConfirmCash}
            />
          ) : null}

          {order.paymentMethod === 'online' && order.paymentStatus === 'pending' ? (
            <View style={[styles.note, { backgroundColor: t.infoSoft }]}>
              <Ionicons name="hourglass-outline" size={16} color={t.info} />
              <Text style={{ color: t.info, fontSize: 13, fontWeight: '600', flex: 1 }}>
                Waiting for Razorpay confirmation. This screen updates automatically once the payment is verified.
              </Text>
            </View>
          ) : null}

          {order.paymentStatus === 'refunded' ? (
            <View style={[styles.note, { backgroundColor: t.infoSoft }]}>
              <Ionicons name="return-up-back-outline" size={16} color={t.info} />
              <Text style={{ color: t.info, fontSize: 13, fontWeight: '600', flex: 1 }}>
                Refund initiated to the customer.
              </Text>
            </View>
          ) : null}

          {order.paymentStatus === 'paid' && isOwner ? (
            <Button
              label="Send Bill on WhatsApp"
              icon="logo-whatsapp"
              variant="secondary"
              loading={busy === 'bill'}
              onPress={onSendBill}
            />
          ) : null}
        </Card>

        {paymentLocked && !isOwner ? (
          <View style={[styles.note, { backgroundColor: t.warningSoft }]}>
            <Ionicons name="cash-outline" size={16} color={t.warning} />
            <Text style={{ color: t.warning, fontSize: 13, fontWeight: '700', flex: 1 }}>
              Waiting for the owner to confirm the cash payment. You can accept this order once it is paid.
            </Text>
          </View>
        ) : null}

        {next && nextLabel ? (
          <View style={{ gap: 10 }}>
            <Button
              label={nextLabel}
              size="lg"
              icon="arrow-forward-circle-outline"
              loading={busy === 'status'}
              disabled={paymentLocked}
              onPress={onAdvance}
            />
            {paymentLocked && isOwner ? (
              <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>
                Confirm the cash payment first to release this order to the kitchen.
              </Text>
            ) : null}
          </View>
        ) : null}

        {isOwner && canCancel ? (
          <Button
            label="Cancel Order"
            icon="close-circle-outline"
            variant="ghost"
            loading={busy === 'cancel'}
            onPress={onCancel}
            style={{ borderColor: t.danger }}
          />
        ) : null}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cardTitle: { color: '#F2F4FF', fontSize: 15, fontWeight: '800' },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tablePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: radius.md,
    padding: 12,
  },
})
