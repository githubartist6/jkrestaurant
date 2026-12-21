import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import { useLocalSearchParams, useRouter } from 'expo-router'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Platform, ScrollView, Share, StyleSheet, Text, View } from 'react-native'
import QRCode from 'react-native-qrcode-svg'
import { Button, Card, Chip, EmptyState, PageHeader, Screen } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import type { RestaurantSettings, RestaurantTable } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

export default function QrScreen() {
  const t = useTheme()
  const router = useRouter()
  const params = useLocalSearchParams<{ table?: string }>()
  const [tables, setTables] = useState<RestaurantTable[]>([])
  const [settings, setSettings] = useState<RestaurantSettings | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(typeof params.table === 'string' ? params.table : null)
  const [loading, setLoading] = useState(true)
  const [rotating, setRotating] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [tbls, cfg] = await Promise.all([api.listTables(), api.getSettings()])
      setTables(tbls)
      setSettings(cfg)
      setSelectedId((cur) => cur ?? tbls[0]?.id ?? null)
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load QR codes'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const table = useMemo(() => tables.find((tb) => tb.id === selectedId) ?? null, [tables, selectedId])

  const qrUrl = useMemo(() => {
    if (!table || !settings) return ''
    const base = settings.customerAppUrl.replace(/\/$/, '')
    return `${base}/t/${table.qrToken}`
  }, [table, settings])

  async function copyLink() {
    if (!qrUrl) return
    await Clipboard.setStringAsync(qrUrl)
    toast.success('Ordering link copied')
  }

  async function shareLink() {
    if (!qrUrl || !table) return
    try {
      if (Platform.OS === 'web') {
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          await navigator.share({ title: `Table ${table.number} • ${settings?.name ?? 'jkRestaurant'}`, url: qrUrl })
          return
        }
        await copyLink()
        return
      }
      await Share.share({
        message: `${settings?.name ?? 'jkRestaurant'} • Table ${table.number} ordering link: ${qrUrl}`,
        url: qrUrl,
      })
    } catch {
      // the share sheet was dismissed
    }
  }

  async function rotateToken() {
    if (!table || rotating) return
    const ok = await confirmAction(
      'Regenerate QR token?',
      `The printed QR code for Table ${table.number} will stop working immediately. You will need to print the new code.`,
      'Regenerate',
      true,
    )
    if (!ok) return
    setRotating(true)
    try {
      const updated = await api.rotateQrToken(table.id)
      setTables((prev) => prev.map((tb) => (tb.id === updated.id ? updated : tb)))
      toast.success(`New QR token generated for Table ${updated.number}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setRotating(false)
    }
  }

  return (
    <Screen>
      <PageHeader
        title="QR Codes"
        subtitle="One secure code per table"
        onBack={() => router.back()}
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {tables.length === 0 ? (
          <Card>
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'qr-code-outline'}
              title={error ? 'Could not load QR codes' : loading ? 'Loading…' : 'No tables yet'}
              message={error ?? 'Add a table first, then its QR code appears here.'}
            />
          </Card>
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {tables.map((tb) => (
                <Chip
                  key={tb.id}
                  label={`Table ${tb.number}`}
                  active={tb.id === selectedId}
                  onPress={() => setSelectedId(tb.id)}
                />
              ))}
            </ScrollView>

            {table ? (
              <>
                <View style={styles.qrCard}>
                  <Text style={styles.qrBrand}>{settings?.name ?? 'jkRestaurant'}</Text>
                  <Text style={styles.qrTable}>TABLE {table.number}</Text>
                  <View style={styles.qrBox}>
                    {qrUrl ? <QRCode value={qrUrl} size={216} color="#0A0F24" backgroundColor="#FFFFFF" /> : null}
                  </View>
                  <Text style={styles.qrHint}>Scan to view the menu & order</Text>
                  <Text style={styles.qrUrl} numberOfLines={1}>
                    {qrUrl}
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Button
                    label="Copy Link"
                    icon="copy-outline"
                    variant="secondary"
                    style={{ flex: 1 }}
                    onPress={copyLink}
                  />
                  <Button
                    label="Share"
                    icon="share-social-outline"
                    style={{ flex: 1 }}
                    onPress={shareLink}
                  />
                </View>

                <Card style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="shield-checkmark-outline" size={18} color={t.success} />
                    <Text style={{ color: t.text, fontSize: 14, fontWeight: '800' }}>Secure table token</Text>
                  </View>
                  <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
                    The QR opens a link with a random 128-bit token. The table number is resolved on the server from
                    that token, so customers cannot change the table from the URL. Disabled tables and rotated tokens
                    stop working immediately.
                  </Text>
                  <Button
                    label="Regenerate Token"
                    icon="refresh-outline"
                    variant="ghost"
                    loading={rotating}
                    onPress={rotateToken}
                    style={{ borderColor: t.border }}
                  />
                </Card>
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  qrCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: radius.xl,
    padding: 24,
    alignItems: 'center',
    gap: 6,
  },
  qrBrand: { color: '#0A0F24', fontSize: 20, fontWeight: '900', letterSpacing: -0.4 },
  qrTable: { color: '#6C5CE7', fontSize: 13, fontWeight: '800', letterSpacing: 2 },
  qrBox: { padding: 12, marginVertical: 8 },
  qrHint: { color: '#0A0F24', fontSize: 14, fontWeight: '700' },
  qrUrl: { color: '#6B7280', fontSize: 11, maxWidth: 260 },
})
