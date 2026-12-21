import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import React, { useEffect, useState } from 'react'
import { Image, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { Button, Card, Chip, IconButton, PageHeader, Screen, Segmented, TextField } from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import type { Category } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

type Form = {
  name: string
  description: string
  price: string
  categoryId: string
  isVeg: boolean
  imageUrl: string
  available: boolean
}

const EMPTY: Form = {
  name: '',
  description: '',
  price: '',
  categoryId: '',
  isVeg: true,
  imageUrl: '',
  available: true,
}

export default function MenuItemScreen() {
  const t = useTheme()
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id?: string }>()
  const editing = typeof id === 'string' && id.length > 0
  const [form, setForm] = useState<Form>(EMPTY)
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    ;(async () => {
      try {
        const [cats, menu] = await Promise.all([api.listCategories(), api.listMenu()])
        if (!active) return
        setCategories(cats)
        if (editing) {
          const item = menu.find((m) => m.id === id)
          if (!item) {
            setError('This menu item no longer exists')
          } else {
            setForm({
              name: item.name,
              description: item.description,
              price: String(item.price),
              categoryId: item.categoryId,
              isVeg: item.isVeg,
              imageUrl: item.imageUrl,
              available: item.available,
            })
          }
        } else {
          setForm({ ...EMPTY, categoryId: cats[0]?.id ?? '' })
        }
      } catch (err) {
        if (active) setError(apiErrorMessage(err, 'Could not load the item'))
      } finally {
        if (active) setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [editing, id])

  function update<K extends keyof Form>(key: K, value: Form[K]) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function save() {
    if (saving) return
    setError(null)
    if (!form.name.trim()) {
      setError('Item name is required')
      return
    }
    const price = Number(form.price)
    if (!Number.isFinite(price) || price <= 0) {
      setError('Enter a valid price greater than zero')
      return
    }
    if (!form.categoryId) {
      setError('Choose a category for this item')
      return
    }
    setSaving(true)
    try {
      await api.saveMenuItem({
        id: editing ? id : undefined,
        name: form.name,
        description: form.description,
        price,
        categoryId: form.categoryId,
        isVeg: form.isVeg,
        imageUrl: form.imageUrl.trim(),
        available: form.available,
      })
      toast.success(editing ? 'Food item updated' : 'Food item added to the menu')
      router.back()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    if (!editing || deleting) return
    const ok = await confirmAction(
      'Delete this item?',
      `"${form.name}" will be removed from the menu. Past orders keep their saved item snapshot.`,
      'Delete',
      true,
    )
    if (!ok) return
    setDeleting(true)
    try {
      await api.deleteMenuItem(id)
      toast.success('Food item deleted')
      router.back()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Screen>
      <PageHeader
        title={editing ? 'Edit Food Item' : 'Add Food Item'}
        subtitle={editing ? 'Changes go live on the customer menu' : 'Fill in the details below'}
        onBack={() => router.back()}
        right={
          editing ? (
            <IconButton
              icon="trash-outline"
              color={t.danger}
              accessibilityLabel="Delete food item"
              onPress={remove}
              disabled={deleting}
            />
          ) : undefined
        }
      />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={[styles.preview, { backgroundColor: t.surface, borderColor: t.border }]}>
          {form.imageUrl.trim() ? (
            <Image source={{ uri: form.imageUrl.trim() }} style={styles.previewImg} />
          ) : (
            <View style={{ alignItems: 'center', gap: 8 }}>
              <Ionicons name="image-outline" size={30} color={t.muted} />
              <Text style={{ color: t.muted, fontSize: 13 }}>Add an image URL to preview the dish</Text>
            </View>
          )}
        </View>

        <Card style={{ gap: 14 }}>
          <TextField
            label="Food name"
            placeholder="e.g. Paneer Tikka"
            value={form.name}
            onChangeText={(v) => update('name', v)}
          />
          <TextField
            label="Description"
            placeholder="Short description shown on the menu"
            value={form.description}
            onChangeText={(v) => update('description', v)}
            multiline
            numberOfLines={3}
            style={{ minHeight: 76, textAlignVertical: 'top' }}
          />
          <TextField
            label="Price (₹)"
            placeholder="0"
            value={form.price}
            onChangeText={(v) => update('price', v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
          />
          <TextField
            label="Image URL"
            placeholder="https://…"
            value={form.imageUrl}
            onChangeText={(v) => update('imageUrl', v)}
            autoCapitalize="none"
            keyboardType="url"
          />
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.label}>Category</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {categories.map((cat) => (
              <Chip
                key={cat.id}
                label={cat.name}
                active={form.categoryId === cat.id}
                onPress={() => update('categoryId', cat.id)}
              />
            ))}
          </View>
          {categories.length === 0 && !loading ? (
            <Text style={{ color: t.muted, fontSize: 13 }}>
              No categories yet. Create one from the Menu → Categories tab first.
            </Text>
          ) : null}
        </Card>

        <Card style={{ gap: 12 }}>
          <Text style={styles.label}>Food type</Text>
          <Segmented
            value={form.isVeg ? 'veg' : 'nonveg'}
            onChange={(v) => update('isVeg', v === 'veg')}
            options={[
              { label: 'Veg', value: 'veg' },
              { label: 'Non-Veg', value: 'nonveg' },
            ]}
          />
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.text, fontSize: 15, fontWeight: '700' }}>Available on menu</Text>
              <Text style={{ color: t.muted, fontSize: 12 }}>
                Turn off to hide this item from customers without deleting it.
              </Text>
            </View>
            <Switch
              value={form.available}
              onValueChange={(v) => update('available', v)}
              trackColor={{ false: t.border, true: t.primary }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Available on menu"
            />
          </View>
        </Card>

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: t.dangerSoft }]} accessibilityRole="alert">
            <Ionicons name="alert-circle" size={18} color={t.danger} />
            <Text style={{ color: t.danger, fontSize: 13, fontWeight: '600', flex: 1 }}>{error}</Text>
          </View>
        ) : null}

        <Button
          label={editing ? 'Save Changes' : 'Add to Menu'}
          icon="checkmark-outline"
          size="lg"
          loading={saving}
          disabled={loading}
          onPress={save}
        />
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 40, gap: 14 },
  preview: {
    height: 180,
    borderRadius: radius.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  previewImg: { width: '100%', height: '100%' },
  label: { color: '#8E97C4', fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: radius.md, padding: 12 },
})
