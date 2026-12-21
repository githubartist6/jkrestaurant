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
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

export default function ProfileScreen() {
  const t = useTheme()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const updateName = useAuthStore((s) => s.updateName)
  const logout = useAuthStore((s) => s.logout)
  const [name, setName] = useState(user?.name ?? '')
  const [savingName, setSavingName] = useState(false)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  async function saveName() {
    if (savingName) return
    if (!name.trim()) {
      toast.error('Name is required')
      return
    }
    setSavingName(true)
    try {
      await api.updateProfile(name.trim())
      updateName(name.trim())
      toast.success('Profile updated')
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setSavingName(false)
    }
  }

  async function changePassword() {
    if (savingPassword) return
    setPasswordError(null)
    if (!current) {
      setPasswordError('Enter your current password')
      return
    }
    if (next.length < 8) {
      setPasswordError('New password must be at least 8 characters')
      return
    }
    if (!/[A-Z]/.test(next) || !/[a-z]/.test(next) || !/[0-9]/.test(next)) {
      setPasswordError('Use upper case, lower case and a number')
      return
    }
    if (next !== confirm) {
      setPasswordError('New passwords do not match')
      return
    }
    setSavingPassword(true)
    try {
      await api.changePassword(current, next)
      setCurrent('')
      setNext('')
      setConfirm('')
      toast.success('Password changed')
    } catch (err) {
      setPasswordError(apiErrorMessage(err))
    } finally {
      setSavingPassword(false)
    }
  }

  async function onLogout() {
    const ok = await confirmAction('Sign out?', 'You will need to sign in again to manage the restaurant.', 'Sign out', true)
    if (!ok) return
    await logout()
    router.replace('/login')
  }

  return (
    <Screen>
      <PageHeader title="Profile" subtitle="Your account and password" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
          <Avatar name={user?.name ?? 'Owner'} size={72} />
          <Text style={{ color: t.text, fontSize: 20, fontWeight: '800' }}>{user?.name}</Text>
          <Text style={{ color: t.muted, fontSize: 13 }}>{user?.email}</Text>
          <Badge
            label={user?.role === 'kitchen' ? 'Kitchen Staff' : 'Owner'}
            color={user?.role === 'kitchen' ? t.warning : t.primary}
            bg={user?.role === 'kitchen' ? t.warningSoft : t.primarySoft}
          />
        </Card>

        <Card style={{ gap: 14 }}>
          <Text style={styles.sectionTitle}>Display name</Text>
          <TextField label="Full name" value={name} onChangeText={setName} />
          <Button label="Save Name" variant="secondary" loading={savingName} onPress={saveName} />
        </Card>

        <Card style={{ gap: 14 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="lock-closed-outline" size={18} color={t.primary} />
            <Text style={styles.sectionTitle}>Change password</Text>
          </View>
          <TextField
            label="Current password"
            value={current}
            onChangeText={setCurrent}
            secure
            autoCapitalize="none"
          />
          <TextField
            label="New password"
            value={next}
            onChangeText={setNext}
            secure
            autoCapitalize="none"
            hint="At least 8 characters with upper case, lower case and a number."
          />
          <TextField
            label="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            secure
            autoCapitalize="none"
            error={passwordError ?? undefined}
          />
          <Button label="Update Password" loading={savingPassword} onPress={changePassword} />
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
  sectionTitle: { color: '#F2F4FF', fontSize: 15, fontWeight: '800' },
})
