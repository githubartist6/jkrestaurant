import { Ionicons } from '@expo/vector-icons'
import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'
import type { IconName } from './ui'

export function StatCard({
  icon,
  label,
  value,
  hint,
  tone,
}: {
  icon: IconName
  label: string
  value: string
  hint?: string
  tone?: 'primary' | 'success' | 'warning' | 'info'
}) {
  const t = useTheme()
  const toneColor =
    tone === 'success' ? t.success : tone === 'warning' ? t.warning : tone === 'info' ? t.info : t.primary
  const toneBg =
    tone === 'success' ? t.successSoft : tone === 'warning' ? t.warningSoft : tone === 'info' ? t.infoSoft : t.primarySoft
  return (
    <View style={[styles.stat, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={[styles.statIcon, { backgroundColor: toneBg }]}>
        <Ionicons name={icon} size={18} color={toneColor} />
      </View>
      <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>{label}</Text>
      <Text style={{ color: t.text, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }} numberOfLines={1}>
        {value}
      </Text>
      {hint ? <Text style={{ color: t.muted, fontSize: 11 }}>{hint}</Text> : null}
    </View>
  )
}

export function BarChart({
  data,
  height = 150,
  color,
  formatValue,
}: {
  data: { label: string; value: number }[]
  height?: number
  color?: string
  formatValue?: (value: number) => string
}) {
  const t = useTheme()
  const barColor = color ?? t.primary
  const max = Math.max(1, ...data.map((d) => d.value))
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', height, gap: 8 }}>
        {data.map((d, i) => {
          const h = Math.max(4, (d.value / max) * (height - 26))
          const isMax = d.value === max && d.value > 0
          return (
            <View key={i} style={styles.barCol}>
              {isMax ? (
                <Text style={{ color: t.text, fontSize: 10, fontWeight: '700' }} numberOfLines={1}>
                  {formatValue ? formatValue(d.value) : d.value}
                </Text>
              ) : null}
              <View
                style={{
                  width: '100%',
                  maxWidth: 30,
                  height: h,
                  borderRadius: 6,
                  backgroundColor: isMax ? barColor : `${barColor}55`,
                }}
              />
            </View>
          )
        })}
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
        {data.map((d, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.muted, fontSize: 11 }} numberOfLines={1}>
            {d.label}
          </Text>
        ))}
      </View>
    </View>
  )
}

export function ProgressRow({
  label,
  value,
  max,
  right,
}: {
  label: string
  value: number
  max: number
  right: string
}) {
  const t = useTheme()
  const pct = max > 0 ? Math.max(4, Math.round((value / max) * 100)) : 0
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
        <Text style={{ color: t.text, fontSize: 14, fontWeight: '600', flex: 1 }} numberOfLines={1}>
          {label}
        </Text>
        <Text style={{ color: t.muted, fontSize: 13, fontWeight: '600' }}>{right}</Text>
      </View>
      <View style={{ height: 6, borderRadius: 3, backgroundColor: t.surfaceAlt, overflow: 'hidden' }}>
        <View style={{ width: `${pct}%`, height: 6, borderRadius: 3, backgroundColor: t.primary }} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  stat: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    gap: 6,
    minHeight: 118,
  },
  statIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 6,
  },
})
