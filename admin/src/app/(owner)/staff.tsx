import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useState } from 'react'
import { Modal, RefreshControl, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { Avatar, Badge, Button, Card, EmptyState, IconButton, PageHeader, Screen, Segmented, TextField } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { data as api } from '@/lib/data'
import type { Role, StaffMember } from '@/lib/types'
import { useAuthStore } from '@/store/auth'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

type StaffForm = { open: boolean; name: string; email: string; role: Role; password: string }

const CLOSED: StaffForm = { open: false, name: '', email: '', role: 'kitchen', password: '' }

export default function StaffScreen() {
  const t = useTheme()
  const router = useRouter()
  const me = useAuthStore((s) => s.user)
  const [staff, setStaff] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<StaffForm>(CLOSED)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      setStaff(await api.listStaff())
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load staff'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      load(true)
    }, [load]),
  )

  async function toggleActive(member: StaffMember, active: boolean) {
    if (member.id === me?.id) {
      toast.error('You cannot disable your own account')
      return
    }
    setBusyId(member.id)
    try {
      const updated = await api.setStaffActive(member.id, active)
      setStaff((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
      toast.success(`${member.name} ${active ? 'enabled' : 'disabled'}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  async function save() {
    if (saving) return
    setFormError(null)
    if (!form.name.trim()) {
      setFormError('Name is required')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setFormError('Enter a valid email address')
      return
    }
    if (form.password.length < 8) {
      setFormError('Password must be at least 8 characters')
      return
    }
    setSaving(true)
    try {
      const created = await api.saveStaff({
        name: form.name,
        email: form.email,
        role: form.role,
        password: form.password,
      })
      setStaff((prev) => [...prev, created])
      setForm(CLOSED)
      toast.success(`${created.name} can now sign in as ${created.role}`)
    } catch (err) {
      setFormError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <PageHeader
        title="Staff"
        subtitle={`${staff.filter((s) => s.active).length} active accounts`}
        onBack={() => router.back()}
        right={
          <IconButton
            icon="person-add-outline"
            accessibilityLabel="Add staff member"
            onPress={() => {
              setFormError(null)
              setForm(CLOSED)
              setForm((f) => ({ ...f, open: true }))
            }}
          />
        }
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true)
              load(true)
            }}
            tintColor={t.primary}
          />
        }
      >
        {staff.length === 0 ? (
          <Card>
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'people-outline'}
              title={error ? 'Could not load staff' : loading ? 'Loading staff…' : 'No staff yet'}
              message={error ?? 'Add kitchen staff so they can sign in to the same app.'}
            />
          </Card>
        ) : (
          staff.map((member) => {
            const isSelf = member.id === me?.id
            return (
              <Card key={member.id} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Avatar name={member.name} size={44} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }} numberOfLines={1}>
                        {member.name}
                      </Text>
                      {isSelf ? (
                        <Badge label="You" color={t.info} bg={t.infoSoft} />
                      ) : null}
                    </View>
                    <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>
                      {member.email}
                    </Text>
                  </View>
                  <Badge
                    label={member.role === 'owner' ? 'Owner' : 'Kitchen'}
                    color={member.role === 'owner' ? t.primary : t.warning}
                    bg={member.role === 'owner' ? t.primarySoft : t.warningSoft}
                  />
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <Ionicons
                    name={member.active ? 'checkmark-circle-outline' : 'pause-circle-outline'}
                    size={18}
                    color={member.active ? t.success : t.muted}
                  />
                  <Text style={{ color: t.muted, fontSize: 13, flex: 1 }}>
                    {member.active ? 'Account active' : 'Account disabled — sign in blocked'}
                  </Text>
                  <Switch
                    value={member.active}
                    disabled={isSelf || busyId === member.id}
                    onValueChange={(v) => toggleActive(member, v)}
                    trackColor={{ false: t.border, true: t.primary }}
                    thumbColor="#FFFFFF"
                    accessibilityLabel={`${member.name} account active`}
                  />
                </View>
              </Card>
            )
          })
        )}

        <Card style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="shield-checkmark-outline" size={18} color={t.info} />
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '800' }}>Role permissions</Text>
          </View>
          <Text style={{ color: t.muted, fontSize: 13, lineHeight: 19 }}>
            Owners manage the menu, tables, payments, staff and reports. Kitchen accounts only see live orders and
            can move them through Accepted → Preparing → Ready → Served. Kitchen staff can never confirm payments or
            open sales reports.
          </Text>
        </Card>
      </ScrollView>

      <Modal visible={form.open} transparent animationType="fade" onRequestClose={() => setForm(CLOSED)}>
        <View style={styles.backdrop}>
          <View style={[styles.modalCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>Add Staff Member</Text>
            <TextField
              label="Full name"
              placeholder="e.g. Amit Kumar"
              value={form.name}
              onChangeText={(name) => setForm((f) => ({ ...f, name }))}
            />
            <TextField
              label="Email"
              placeholder="name@jkrestaurant.app"
              value={form.email}
              onChangeText={(email) => setForm((f) => ({ ...f, email }))}
              autoCapitalize="none"
              keyboardType="email-address"
            />
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Role</Text>
              <Segmented
                value={form.role}
                onChange={(role) => setForm((f) => ({ ...f, role }))}
                options={[
                  { label: 'Kitchen', value: 'kitchen' },
                  { label: 'Owner', value: 'owner' },
                ]}
              />
            </View>
            <TextField
              label="Temporary password"
              placeholder="At least 8 characters"
              value={form.password}
              onChangeText={(password) => setForm((f) => ({ ...f, password }))}
              secure
              autoCapitalize="none"
              hint="Share it privately. They can change it from Profile."
            />
            {formError ? (
              <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600' }}>{formError}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setForm(CLOSED)} />
              <Button label="Create Account" style={{ flex: 1 }} loading={saving} onPress={save} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 12 },
  fieldLabel: { color: '#8E97C4', fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    borderRadius: radius.xl,
    borderWidth: 1,
    padding: 20,
    gap: 14,
  },
})
