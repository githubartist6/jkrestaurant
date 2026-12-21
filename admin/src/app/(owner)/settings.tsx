import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { Button, Card, PageHeader, Screen, TextField } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { data as api } from '@/lib/data'
import type { RestaurantSettings } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

export default function SettingsScreen() {
  const t = useTheme()
  const router = useRouter()
  const [settings, setSettings] = useState<RestaurantSettings | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const cfg = await api.getSettings()
        if (active) setSettings(cfg)
      } catch (err) {
        if (active) setError(apiErrorMessage(err, 'Could not load settings'))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [])

  function update<K extends keyof RestaurantSettings>(key: K, value: RestaurantSettings[K]) {
    setSettings((s) => (s ? { ...s, [key]: value } : s))
  }

  async function save() {
    if (!settings || saving) return
    setError(null)
    if (!settings.name.trim()) {
      setError('Restaurant name is required')
      return
    }
    const gst = Number(settings.gstPercent)
    if (!Number.isFinite(gst) || gst < 0 || gst > 28) {
      setError('GST must be between 0 and 28 percent')
      return
    }
    setSaving(true)
    try {
      const saved = await api.saveSettings({ ...settings, gstPercent: gst })
      setSettings(saved)
      toast.success('Restaurant settings saved')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <PageHeader title="Restaurant Settings" subtitle="Billing, tax and WhatsApp" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {!settings ? (
          <Card>
            <Text style={{ color: t.muted, fontSize: 14 }}>{loading ? 'Loading settings…' : error ?? 'Settings unavailable'}</Text>
          </Card>
        ) : (
          <>
            <Card style={{ gap: 14 }}>
              <Text style={styles.sectionTitle}>Restaurant profile</Text>
              <TextField
                label="Restaurant name"
                value={settings.name}
                onChangeText={(v) => update('name', v)}
              />
              <TextField
                label="Phone"
                value={settings.phone}
                onChangeText={(v) => update('phone', v)}
                keyboardType="phone-pad"
              />
              <TextField
                label="Address"
                value={settings.address}
                onChangeText={(v) => update('address', v)}
                multiline
                numberOfLines={2}
                style={{ minHeight: 64, textAlignVertical: 'top' }}
              />
              <TextField
                label="Customer app URL"
                value={settings.customerAppUrl}
                onChangeText={(v) => update('customerAppUrl', v)}
                autoCapitalize="none"
                keyboardType="url"
                hint="Used to build the table QR links, e.g. https://jkrestaurant.vercel.app"
              />
            </Card>

            <Card style={{ gap: 14 }}>
              <Text style={styles.sectionTitle}>Tax & billing</Text>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Apply GST on orders</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>
                    Tax is calculated on the server from menu prices, never from the app.
                  </Text>
                </View>
                <Switch
                  value={settings.gstEnabled}
                  onValueChange={(v) => update('gstEnabled', v)}
                  trackColor={{ false: t.border, true: t.primary }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel="Apply GST on orders"
                />
              </View>
              {settings.gstEnabled ? (
                <TextField
                  label="GST percentage"
                  value={String(settings.gstPercent)}
                  onChangeText={(v) => update('gstPercent', Number(v.replace(/[^0-9.]/g, '')) || 0)}
                  keyboardType="decimal-pad"
                />
              ) : null}
            </Card>

            <Card style={{ gap: 14 }}>
              <Text style={styles.sectionTitle}>WhatsApp bill</Text>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Send bill on WhatsApp</Text>
                  <Text style={{ color: t.muted, fontSize: 12 }}>
                    After payment is confirmed, the customer receives the invoice on WhatsApp.
                  </Text>
                </View>
                <Switch
                  value={settings.whatsappBill}
                  onValueChange={(v) => update('whatsappBill', v)}
                  trackColor={{ false: t.border, true: t.primary }}
                  thumbColor="#FFFFFF"
                  accessibilityLabel="Send bill on WhatsApp"
                />
              </View>
              <View style={[styles.note, { backgroundColor: t.infoSoft }]}>
                <Ionicons name="information-circle-outline" size={16} color={t.info} />
                <Text style={{ color: t.info, fontSize: 12, fontWeight: '600', flex: 1 }}>
                  WhatsApp messages use approved Meta Cloud API templates configured on the backend.
                </Text>
              </View>
            </Card>

            {error ? (
              <View style={[styles.note, { backgroundColor: t.dangerSoft }]} accessibilityRole="alert">
                <Ionicons name="alert-circle" size={16} color={t.danger} />
                <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>{error}</Text>
              </View>
            ) : null}

            <Button label="Save Settings" icon="checkmark-outline" size="lg" loading={saving} onPress={save} />
          </>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  sectionTitle: { color: '#F2F4FF', fontSize: 15, fontWeight: '800' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, padding: 12 },
})
