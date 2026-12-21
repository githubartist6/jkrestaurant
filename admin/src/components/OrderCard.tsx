import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { formatMoney, timeAgo } from '@/lib/format'
import type { Order } from '@/lib/types'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'
import { OrderStatusBadge, PaymentStatusBadge } from './StatusBadge'

export function OrderCard({ order, onPress }: { order: Order; onPress: () => void }) {
  const t = useTheme()
  const summary = order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Order ${order.orderNumber}, table ${order.tableNumber}`}
      style={({ pressed }) => ({
        backgroundColor: t.surface,
        borderColor: t.border,
        borderWidth: 1,
        borderRadius: radius.lg,
        padding: 14,
        gap: 10,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>#{order.orderNumber}</Text>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            backgroundColor: t.surfaceAlt,
            paddingHorizontal: 8,
            paddingVertical: 3,
            borderRadius: radius.pill,
          }}
        >
          <Ionicons name="grid-outline" size={12} color={t.muted} />
          <Text style={{ color: t.text, fontSize: 12, fontWeight: '700' }}>Table {order.tableNumber}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <OrderStatusBadge status={order.status} />
      </View>
      <Text style={{ color: t.muted, fontSize: 13 }} numberOfLines={1}>
        {summary}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{formatMoney(order.total)}</Text>
        <PaymentStatusBadge status={order.paymentStatus} />
        <View style={{ flex: 1 }} />
        <Text style={{ color: t.muted, fontSize: 12 }}>{timeAgo(order.createdAt)}</Text>
        <Ionicons name="chevron-forward" size={16} color={t.muted} />
      </View>
    </Pressable>
  )
}
