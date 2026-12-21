import React from 'react'
import { Badge } from './ui'
import { ORDER_STATUS_LABEL, PAYMENT_STATUS_LABEL } from '@/lib/format'
import type { OrderStatus, PaymentStatus } from '@/lib/types'
import { useTheme } from '@/theme/useTheme'

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTheme()
  const map: Record<OrderStatus, { color: string; bg: string }> = {
    pending: { color: t.warning, bg: t.warningSoft },
    accepted: { color: t.info, bg: t.infoSoft },
    preparing: { color: t.primary, bg: t.primarySoft },
    ready: { color: t.success, bg: t.successSoft },
    served: { color: t.success, bg: t.successSoft },
    completed: { color: t.success, bg: t.successSoft },
    cancelled: { color: t.danger, bg: t.dangerSoft },
  }
  const c = map[status]
  return <Badge label={ORDER_STATUS_LABEL[status]} color={c.color} bg={c.bg} />
}

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const t = useTheme()
  const map: Record<PaymentStatus, { color: string; bg: string }> = {
    pending: { color: t.warning, bg: t.warningSoft },
    paid: { color: t.success, bg: t.successSoft },
    failed: { color: t.danger, bg: t.dangerSoft },
    refunded: { color: t.info, bg: t.infoSoft },
  }
  const c = map[status]
  return <Badge label={PAYMENT_STATUS_LABEL[status]} color={c.color} bg={c.bg} />
}
