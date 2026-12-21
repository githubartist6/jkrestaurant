import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useState } from 'react'
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, Screen, TextField } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import type { RestaurantTable } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

type TableForm = { open: boolean; id?: string; number: string; capacity: string; active: boolean }

const CLOSED: TableForm = { open: false, number: '', capacity: '4', active: true }

export default function TablesScreen() {
  const t = useTheme()
  const router = useRouter()
  const [tables, setTables] = useState<RestaurantTable[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<TableForm>(CLOSED)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      setTables(await api.listTables())
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load tables'))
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

  function openAdd() {
    const nextNumber = Math.max(0, ...tables.map((tb) => tb.number)) + 1
    setFormError(null)
    setForm({ open: true, number: String(nextNumber), capacity: '4', active: true })
  }

  function openEdit(table: RestaurantTable) {
    setFormError(null)
    setForm({
      open: true,
      id: table.id,
      number: String(table.number),
      capacity: String(table.capacity),
      active: table.active,
    })
  }

  async function save() {
    if (saving) return
    setFormError(null)
    const number = Number(form.number)
    const capacity = Number(form.capacity)
    if (!Number.isInteger(number) || number < 1) {
      setFormError('Enter a valid table number')
      return
    }
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 20) {
      setFormError('Capacity must be between 1 and 20')
      return
    }
    setSaving(true)
    try {
      const saved = await api.saveTable({ id: form.id, number, capacity, active: form.active })
      setTables((prev) =>
        form.id
          ? prev.map((tb) => (tb.id === saved.id ? saved : tb)).sort((a, b) => a.number - b.number)
          : [...prev, saved].sort((a, b) => a.number - b.number),
      )
      setForm(CLOSED)
      toast.success(form.id ? `Table ${saved.number} updated` : `Table ${saved.number} added`)
    } catch (err) {
      setFormError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!form.id) return
    const ok = await confirmAction(
      'Delete this table?',
      `Table ${form.number} and its QR code will stop working. Tables with active orders cannot be deleted.`,
      'Delete',
      true,
    )
    if (!ok) return
    setSaving(true)
    try {
      await api.deleteTable(form.id)
      setTables((prev) => prev.filter((tb) => tb.id !== form.id))
      setForm(CLOSED)
      toast.success('Table deleted')
    } catch (err) {
      setFormError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const occupied = tables.filter((tb) => tb.occupied).length

  return (
    <Screen>
      <PageHeader
        title="Tables"
        subtitle={`${tables.length} tables • ${occupied} occupied`}
        right={<IconButton icon="add" accessibilityLabel="Add table" onPress={openAdd} />}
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
        {tables.length === 0 ? (
          <Card>
            <EmptyState
              icon={error ? 'cloud-offline-outline' : 'grid-outline'}
              title={error ? 'Could not load tables' : loading ? 'Loading tables…' : 'No tables yet'}
              message={error ?? 'Add your dining tables to generate a QR code for each one.'}
            />
          </Card>
        ) : (
          <View style={styles.grid}>
            {tables.map((table) => (
              <View
                key={table.id}
                style={[styles.tableCard, { backgroundColor: t.surface, borderColor: t.border }]}
              >
                <Pressable
                  onPress={() => openEdit(table)}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit table ${table.number}`}
                  style={({ pressed }) => ({ flex: 1, gap: 8, opacity: pressed ? 0.85 : 1 })}
                >
                  <View>
                    <Text style={{ color: t.muted, fontSize: 11, fontWeight: '800', letterSpacing: 1 }}>TABLE</Text>
                    <Text style={{ color: t.text, fontSize: 40, fontWeight: '900', lineHeight: 44 }}>
                      {table.number}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="people-outline" size={14} color={t.muted} />
                    <Text style={{ color: t.muted, fontSize: 12 }}>{table.capacity} seats</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <Badge
                      label={table.occupied ? 'Occupied' : 'Available'}
                      color={table.occupied ? t.warning : t.success}
                      bg={table.occupied ? t.warningSoft : t.successSoft}
                    />
                    {!table.active ? (
                      <Badge label="Disabled" color={t.muted} bg={t.surfaceAlt} />
                    ) : null}
                  </View>
                </Pressable>
                <Pressable
                  onPress={() => router.push({ pathname: '/qr', params: { table: table.id } })}
                  accessibilityRole="button"
                  accessibilityLabel={`QR code for table ${table.number}`}
                  hitSlop={8}
                  style={[styles.qrBtn, { backgroundColor: t.primarySoft, position: 'absolute', top: 14, right: 14 }]}
                >
                  <Ionicons name="qr-code-outline" size={18} color={t.primary} />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <Modal visible={form.open} transparent animationType="fade" onRequestClose={() => setForm(CLOSED)}>
        <View style={styles.backdrop}>
          <View style={[styles.modalCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>
              {form.id ? `Edit Table ${form.number}` : 'New Table'}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Table number"
                  value={form.number}
                  onChangeText={(v) => setForm((f) => ({ ...f, number: v.replace(/[^0-9]/g, '') }))}
                  keyboardType="number-pad"
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label="Seats"
                  value={form.capacity}
                  onChangeText={(v) => setForm((f) => ({ ...f, capacity: v.replace(/[^0-9]/g, '') }))}
                  keyboardType="number-pad"
                />
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: t.text, fontSize: 14, fontWeight: '700' }}>Table active</Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>Disabled tables cannot accept QR orders.</Text>
              </View>
              <Switch
                value={form.active}
                onValueChange={(v) => setForm((f) => ({ ...f, active: v }))}
                trackColor={{ false: t.border, true: t.primary }}
                thumbColor="#FFFFFF"
                accessibilityLabel="Table active"
              />
            </View>
            {formError ? (
              <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600' }}>{formError}</Text>
            ) : null}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button label="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setForm(CLOSED)} />
              <Button label="Save" style={{ flex: 1 }} loading={saving} onPress={save} />
            </View>
            {form.id ? (
              <Button
                label="Delete Table"
                variant="ghost"
                icon="trash-outline"
                onPress={remove}
                style={{ borderColor: t.danger }}
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tableCard: {
    width: '48%',
    flexGrow: 1,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 14,
    gap: 8,
  },
  qrBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
    gap: 16,
  },
})
