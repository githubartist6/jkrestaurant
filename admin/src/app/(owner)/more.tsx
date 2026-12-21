import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Avatar, Badge, Card, PageHeader, Screen, type IconName } from '@/components/ui'
import { confirmAction } from '@/lib/confirm'
import { useAuthStore } from '@/store/auth'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

const MANAGE: { label: string; hint: string; icon: IconName; href: string }[] = [
  { label: 'Payments', hint: 'Online & cash collections', icon: 'card-outline', href: '/payments' },
  { label: 'Reports', hint: 'Daily, weekly & top items', icon: 'bar-chart-outline', href: '/reports' },
  { label: 'Staff', hint: 'Owner & kitchen accounts', icon: 'people-outline', href: '/staff' },
  { label: 'QR Codes', hint: 'Download & share table codes', icon: 'qr-code-outline', href: '/qr' },
  { label: 'Settings', hint: 'GST, WhatsApp & restaurant info', icon: 'settings-outline', href: '/settings' },
]

export default function MoreScreen() {
  const t = useTheme()
  const router = useRouter()
  const user = useAuthStore((s) => s.user)
  const logout = useAuthStore((s) => s.logout)

  async function onLogout() {
    const ok = await confirmAction('Sign out?', 'You will need to sign in again to manage the restaurant.', 'Sign out', true)
    if (!ok) return
    await logout()
    router.replace('/login')
  }

  return (
    <Screen>
      <PageHeader title="More" subtitle="Manage your restaurant" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Pressable
            onPress={() => router.push('/account')}
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          style={({ pressed }) => [
            styles.profileCard,
            { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Avatar name={user?.name ?? 'Owner'} size={52} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ color: t.text, fontSize: 17, fontWeight: '800' }}>{user?.name}</Text>
            <Text style={{ color: t.muted, fontSize: 13 }}>{user?.email}</Text>
          </View>
          <Badge label="Owner" color={t.primary} bg={t.primarySoft} />
          <Ionicons name="chevron-forward" size={18} color={t.muted} />
        </Pressable>

        <Text style={styles.sectionLabel}>Manage</Text>
        <Card padded={false} style={{ overflow: 'hidden' }}>
          {MANAGE.map((item, index) => (
            <Pressable
              key={item.label}
              onPress={() => router.push(item.href as never)}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: index < MANAGE.length - 1 ? 1 : 0,
                  borderBottomColor: t.border,
                  backgroundColor: pressed ? t.surfaceAlt : 'transparent',
                },
              ]}
            >
              <View style={[styles.rowIcon, { backgroundColor: t.primarySoft }]}>
                <Ionicons name={item.icon} size={18} color={t.primary} />
              </View>
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>{item.label}</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>{item.hint}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={t.muted} />
            </Pressable>
          ))}
        </Card>

        <Text style={styles.sectionLabel}>Account</Text>
        <Card padded={false} style={{ overflow: 'hidden' }}>
          <Pressable
          onPress={() => router.push('/account')}
            accessibilityRole="button"
            accessibilityLabel="Profile and password"
            style={({ pressed }) => [
              styles.row,
              { borderBottomWidth: 1, borderBottomColor: t.border, backgroundColor: pressed ? t.surfaceAlt : 'transparent' },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: t.surfaceAlt }]}>
              <Ionicons name="person-outline" size={18} color={t.text} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Profile & Password</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>Update your name or change password</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={t.muted} />
          </Pressable>
          <Pressable
            onPress={onLogout}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
            style={({ pressed }) => [
              styles.row,
              { backgroundColor: pressed ? t.dangerSoft : 'transparent' },
            ]}
          >
            <View style={[styles.rowIcon, { backgroundColor: t.dangerSoft }]}>
              <Ionicons name="log-out-outline" size={18} color={t.danger} />
            </View>
            <Text style={{ color: t.danger, fontSize: 15, fontWeight: '700', flex: 1 }}>Sign Out</Text>
          </Pressable>
        </Card>

        <Text style={{ color: t.muted, fontSize: 12, textAlign: 'center' }}>
          jkRestaurant Admin • Good Food • Good Mood
        </Text>
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  profileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 16,
  },
  sectionLabel: {
    color: '#8E97C4',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginTop: 4,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 14 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
})
