import { Ionicons } from '@expo/vector-icons'
import React, { useState } from 'react'
import { Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { Button, Card, PageHeader, Screen } from '@/components/ui'
import { requestNotificationPermission } from '@/lib/notifications'
import { playOrderAlert } from '@/lib/sound'
import { usePrefsStore } from '@/store/prefs'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

export default function KitchenSoundScreen() {
  const t = useTheme()
  const soundEnabled = usePrefsStore((s) => s.soundEnabled)
  const vibrationEnabled = usePrefsStore((s) => s.vibrationEnabled)
  const setSound = usePrefsStore((s) => s.setSound)
  const setVibration = usePrefsStore((s) => s.setVibration)
  const [testing, setTesting] = useState(false)

  async function testSound() {
    setTesting(true)
    await playOrderAlert()
    setTimeout(() => setTesting(false), 600)
  }

  async function enableNotifications() {
    if (Platform.OS === 'web') {
      toast.info('Push notifications are available in the Android app')
      return
    }
    const granted = await requestNotificationPermission()
    toast[granted ? 'success' : 'error'](
      granted ? 'Notifications enabled' : 'Notifications are blocked in device settings',
    )
  }

  return (
    <Screen>
      <PageHeader title="Sound & Alerts" subtitle="Never miss a new order" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ gap: 16 }}>
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}>
              <Ionicons name="volume-high-outline" size={20} color={t.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>New order sound</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>Plays a chime when a new order arrives.</Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={setSound}
              trackColor={{ false: t.border, true: t.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel="New order sound"
            />
          </View>
          <View style={[styles.divider, { backgroundColor: t.border }]} />
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: t.primarySoft }]}>
              <Ionicons name="phone-portrait-outline" size={20} color={t.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>Vibrate</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>Vibrates on new orders and status changes.</Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={setVibration}
              trackColor={{ false: t.border, true: t.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Vibrate on new orders"
            />
          </View>
        </Card>

        <Button
          label="Play Test Sound"
          icon="musical-notes-outline"
          size="lg"
          loading={testing}
          onPress={testSound}
        />
        <Button
          label="Enable Notifications"
          icon="notifications-outline"
          variant="secondary"
          onPress={enableNotifications}
        />

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="information-circle-outline" size={18} color={t.info} />
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '800' }}>How alerts work</Text>
          </View>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
            Orders arrive in real time over Supabase Realtime. When a new order appears, the kitchen board plays the
            chime, vibrates and shows a notification with the table number. Keep the app open on the kitchen tablet
            for the fastest alerts.
          </Text>
        </Card>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1 },
})
