import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Avatar, Badge, Button, Card, PageHeader, Screen, TextField } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import { useAuthStore } from '@/store/auth'
import { toast } from '@/store/toast'
import { useTheme } from '@/theme/useTheme'

export default function KitchenProfileScreen() {
  const t = useTheme()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function changePassword() {
    if (saving) return
    setError(null)
    if (!current) {
      setError('Enter your current password')
      return
    }
    if (next.length < 8) {
      setError('New password must be at least 8 characters')
      return
    }
    if (next !== confirm) {
      setError('New passwords do not match')
      return
    }
    setSaving(true)
    try {
      await api.changePassword(current, next)
      setCurrent('')
      setNext('')
      setConfirm('')
      toast.success('Password changed')
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function onLogout() {
    const ok = await confirmAction('Sign out?', 'You will need to sign in again to see kitchen orders.', 'Sign out', true)
    if (!ok) return
    await logout()
    router.replace('/login')
  }

  return (
    <Screen>
      <PageHeader title="Profile" subtitle="Kitchen account" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
          <Avatar name={user?.name ?? 'Kitchen'} size={72} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{user?.name}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>{user?.email}</Text>
          <Badge label="Kitchen Staff" color={t.warning} bg={t.warningSoft} />
        </Card>

        <Card style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="shield-checkmark-outline" size={18} color={t.info} />
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '800' }}>Your access</Text>
          </View>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
            You can view live orders and update their status: Accept → Preparing → Ready → Served. Payments, sales
            reports and restaurant settings are managed by the owner.
          </Text>
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }}>Change password</Text>
          <TextField label="Current password" value={current} onChangeText={setCurrent} secure autoCapitalize="none" />
          <TextField label="New password" value={next} onChangeText={setNext} secure autoCapitalize="none" />
          <TextField
            label="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            secure
            autoCapitalize="none"
            error={error ?? undefined}
          />
          <Button label="Update Password" loading={saving} onPress={changePassword} />
        </Card>

        <Button
          label="Sign Out"
          icon="log-out-outline"
          variant="ghost"
          onPress={onLogout}
          style={{ borderColor: t.danger }}
        />
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
})
