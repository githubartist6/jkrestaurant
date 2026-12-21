import { useRouter } from 'expo-router'
import React, { useCallback, useEffect, useState } from 'react'
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native'
import { BarChart, ProgressRow, StatCard } from '@/components/Charts'
import { Card, EmptyState, PageHeader, Screen, Segmented } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { data as api } from '@/lib/data'
import { formatMoney } from '@/lib/format'
import type { SalesReport } from '@/lib/types'
import { useTheme } from '@/theme/useTheme'

function compactMoney(value: number) {
  if (value >= 1000) return `₹${(value / 1000).toFixed(1)}k`
  return `₹${value}`
}

export default function ReportsScreen() {
  const t = useTheme()
  const router = useRouter()
  const [period, setPeriod] = useState<SalesReport['period']>('7d')
  const [report, setReport] = useState<SalesReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (nextPeriod: SalesReport['period'], silent = false) => {
    if (!silent) setLoading(true)
    try {
      setReport(await api.getReports(nextPeriod))
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load reports'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    load(period)
  }, [period, load])

  const maxQty = report ? Math.max(1, ...report.topItems.map((i) => i.quantity)) : 1
  const paymentTotal = report ? report.onlineRevenue + report.cashRevenue : 0

  return (
    <Screen>
      <PageHeader title="Sales Reports" subtitle="Revenue, orders and best sellers" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              load(period, true)
            }}
            tintColor={t.primary}
          />
        }
      >
        <Segmented
          value={period}
          onChange={setPeriod}
          options={[
            { label: 'Today', value: 'today' },
            { label: '7 Days', value: '7d' },
            { label: '30 Days', value: '30d' },
          ]}
        />

        {error ? (
          <Card style={{ borderColor: t.danger, backgroundColor: t.dangerSoft }}>
            <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600' }}>{error}</Text>
          </Card>
        ) : null}

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard
            icon="cash-outline"
            label="Revenue"
            value={report ? formatMoney(report.revenue) : '—'}
            tone="success"
          />
          <StatCard
            icon="receipt-outline"
            label="Orders"
            value={report ? String(report.orders) : '—'}
            tone="primary"
          />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <StatCard
            icon="trending-up-outline"
            label="Avg Order Value"
            value={report ? formatMoney(report.avgOrderValue) : '—'}
            tone="info"
          />
          <StatCard
            icon="card-outline"
            label="Online Share"
            value={report && paymentTotal > 0 ? `${Math.round((report.onlineRevenue / paymentTotal) * 100)}%` : '—'}
            tone="warning"
          />
        </View>

        <Card style={{ gap: 14 }}>
          <View>
            <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Revenue trend</Text>
            <Text style={{ color: t.muted, fontSize: 12 }}>
              {period === 'today' ? 'Today in 3-hour blocks' : period === '7d' ? 'Last 7 days' : 'Last 30 days, 5-day blocks'}
            </Text>
          </View>
          {report && report.series.some((s) => s.value > 0) ? (
            <BarChart data={report.series} formatValue={compactMoney} />
          ) : (
            <EmptyState
              icon="bar-chart-outline"
              title={loading ? 'Loading report…' : 'No sales in this period'}
              message="Paid orders will show up here."
            />
          )}
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Top selling items</Text>
          {report && report.topItems.length > 0 ? (
            report.topItems.map((item) => (
              <ProgressRow
                key={item.name}
                label={item.name}
                value={item.quantity}
                max={maxQty}
                right={`${item.quantity} sold • ${formatMoney(item.revenue)}`}
              />
            ))
          ) : (
            <Text style={{ color: t.muted, fontSize: 13 }}>No items sold in this period yet.</Text>
          )}
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Payment split</Text>
          {report ? (
            <>
              <ProgressRow
                label="Online • Razorpay"
                value={report.onlineRevenue}
                max={Math.max(1, paymentTotal)}
                right={formatMoney(report.onlineRevenue)}
              />
              <ProgressRow
                label="Cash on table"
                value={report.cashRevenue}
                max={Math.max(1, paymentTotal)}
                right={formatMoney(report.cashRevenue)}
              />
            </>
          ) : (
            <Text style={{ color: t.muted, fontSize: 13 }}>Loading…</Text>
          )}
        </Card>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
})
