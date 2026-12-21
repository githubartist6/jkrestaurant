import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { elapsed, nextStatus, nextStatusLabel } from '@/lib/format'
import type { Order, OrderStatus } from '@/lib/types'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'
import { OrderStatusBadge } from './StatusBadge'
import { Button, type IconName } from './ui'

const ACTION_ICON: Partial<Record<OrderStatus, IconName>> = {
  pending: 'checkmark-circle-outline',
  accepted: 'flame-outline',
  preparing: 'notifications-outline',
  ready: 'restaurant-outline',
  served: 'checkmark-done-outline',
}

export function KitchenOrderCard({
  order,
  onPress,
  onAdvance,
  busy,
}: {
  order: Order
  onPress: () => void
  onAdvance: (order: Order, next: OrderStatus) => void
  busy?: boolean
}) {
  const t = useTheme()
  const next = nextStatus(order.status)
  const label = nextStatusLabel(order.status)
  const locked = order.status === 'pending' && order.paymentStatus !== 'paid'
  const totalQty = order.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <View
      style={{
        backgroundColor: t.surface,
        borderColor: t.border,
        borderWidth: 1,
        borderRadius: radius.lg,
        padding: 16,
        gap: 14,
      }}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Order ${order.orderNumber}, table ${order.tableNumber}`}
        style={({ pressed }) => ({ gap: 14, opacity: pressed ? 0.9 : 1 })}
      >
      <View style={{ flexDirection: 'row', gap: 14 }}>
        <View
          style={{
            width: 86,
            height: 86,
            borderRadius: radius.lg,
            backgroundColor: t.primary,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.onPrimary, fontSize: 10, fontWeight: '800', letterSpacing: 1.5 }}>TABLE</Text>
          <Text style={{ color: t.onPrimary, fontSize: 42, fontWeight: '900', lineHeight: 46 }}>
            {order.tableNumber}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>#{order.orderNumber}</Text>
            <View style={{ flex: 1 }} />
            <OrderStatusBadge status={order.status} />
          </View>
          <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={1}>
            {order.customerName}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="time-outline" size={14} color={t.muted} />
            <Text style={{ color: t.muted, fontSize: 13 }}>{elapsed(order.createdAt)} ago</Text>
            <Text style={{ color: t.muted, fontSize: 13 }}>• {totalQty} items</Text>
          </View>
        </View>
      </View>

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12 }}>
        {order.items.map((item) => (
          <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View
              style={{
                minWidth: 36,
                height: 30,
                paddingHorizontal: 8,
                borderRadius: 8,
                backgroundColor: t.surfaceAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: t.primary, fontSize: 16, fontWeight: '800' }}>{item.quantity}×</Text>
            </View>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '700', flex: 1 }}>{item.name}</Text>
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
          </View>
        ))}
      </View>

      {locked ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: t.warningSoft,
            borderRadius: radius.md,
            padding: 10,
          }}
        >
          <Ionicons name="cash-outline" size={16} color={t.warning} />
          <Text style={{ color: t.warning, fontSize: 13, fontWeight: '700', flex: 1 }}>
            Cash payment not confirmed by owner yet
          </Text>
        </View>
      ) : null}
      </Pressable>

      {label && next ? (
        <Button
          label={label}
          size="lg"
          icon={ACTION_ICON[order.status]}
          disabled={locked}
          loading={busy}
          onPress={() => onAdvance(order, next)}
        />
      ) : null}
    </View>
  )
}
