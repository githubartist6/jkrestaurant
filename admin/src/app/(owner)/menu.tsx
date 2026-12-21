import { Ionicons } from '@expo/vector-icons'
import { useFocusEffect, useRouter } from 'expo-router'
import React, { useCallback, useMemo, useState } from 'react'
import {
  Image,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  IconButton,
  PageHeader,
  Screen,
  Segmented,
  TextField,
} from '@/components/ui'
import { apiErrorMessage } from '@/lib/api'
import { confirmAction } from '@/lib/confirm'
import { data as api } from '@/lib/data'
import { formatMoney } from '@/lib/format'
import type { Category, MenuItem } from '@/lib/types'
import { toast } from '@/store/toast'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'

const KIND_LABEL: Record<Category['kind'], string> = { veg: 'Veg', nonveg: 'Non-Veg', both: 'Veg & Non-Veg' }

export default function MenuScreen() {
  const t = useTheme()
  const router = useRouter()
  const [tab, setTab] = useState<'items' | 'categories'>('items')
  const [items, setItems] = useState<MenuItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [search, setSearch] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [catModal, setCatModal] = useState<{ open: boolean; id?: string; name: string; kind: Category['kind'] }>({
    open: false,
    name: '',
    kind: 'veg',
  })
  const [catSaving, setCatSaving] = useState(false)
  const [catError, setCatError] = useState<string | null>(null)

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const [menu, cats] = await Promise.all([api.listMenu(), api.listCategories()])
      setItems(menu)
      setCategories(cats)
      setError(null)
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not load the menu'))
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

  const categoryName = useMemo(() => {
    const map = new Map(categories.map((c) => [c.id, c.name]))
    return (id: string) => map.get(id) ?? 'Uncategorised'
  }, [categories])

  const visibleItems = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (i) => i.name.toLowerCase().includes(q) || categoryName(i.categoryId).toLowerCase().includes(q),
    )
  }, [items, search, categoryName])

  async function toggleAvailability(item: MenuItem, value: boolean) {
    setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, available: value } : i)))
    try {
      await api.setItemAvailability(item.id, value)
      toast.success(`${item.name} is now ${value ? 'available' : 'hidden'}`)
    } catch (err) {
      setItems((prev) => prev.map((i) => (i.id === item.id ? { ...i, available: !value } : i)))
      toast.error(apiErrorMessage(err))
    }
  }

  async function deleteCategory(cat: Category) {
    const ok = await confirmAction(
      'Delete category?',
      `"${cat.name}" will be removed. Categories that still contain items cannot be deleted.`,
      'Delete',
      true,
    )
    if (!ok) return
    try {
      await api.deleteCategory(cat.id)
      setCategories((prev) => prev.filter((c) => c.id !== cat.id))
      toast.success('Category deleted')
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  async function saveCategory() {
    if (catSaving) return
    setCatError(null)
    if (!catModal.name.trim()) {
      setCatError('Category name is required')
      return
    }
    setCatSaving(true)
    try {
      const saved = await api.saveCategory({ id: catModal.id, name: catModal.name, kind: catModal.kind })
      setCategories((prev) =>
        catModal.id ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved],
      )
      setCatModal({ open: false, name: '', kind: 'veg' })
      toast.success(catModal.id ? 'Category updated' : 'Category added')
    } catch (err) {
      setCatError(apiErrorMessage(err))
    } finally {
      setCatSaving(false)
    }
  }

  return (
    <Screen>
      <PageHeader
        title="Menu"
        subtitle={`${items.length} items • ${categories.length} categories`}
        right={
          <IconButton
            icon="add"
            accessibilityLabel={tab === 'items' ? 'Add food item' : 'Add category'}
            onPress={() =>
              tab === 'items'
                ? router.push('/menu-item')
                : setCatModal({ open: true, name: '', kind: 'veg' })
            }
          />
        }
      />

      <View style={{ paddingHorizontal: 20, paddingBottom: 12 }}>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { label: 'Items', value: 'items' },
            { label: 'Categories', value: 'categories' },
          ]}
        />
      </View>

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
        {tab === 'items' ? (
          <>
            <TextField
              icon="search-outline"
              placeholder="Search items or categories"
              value={search}
              onChangeText={setSearch}
              autoCapitalize="none"
            />
            {visibleItems.length === 0 ? (
              <Card>
                <EmptyState
                  icon={error ? 'cloud-offline-outline' : 'restaurant-outline'}
                  title={error ? 'Could not load the menu' : loading ? 'Loading menu…' : 'No items found'}
                  message={error ?? (search ? 'Try a different search.' : 'Add your first food item to get started.')}
                />
              </Card>
            ) : (
              visibleItems.map((item) => (
                <View
                  key={item.id}
                  style={[styles.itemRow, { backgroundColor: t.surface, borderColor: t.border }]}
                >
                  <Pressable
                    onPress={() => router.push({ pathname: '/menu-item', params: { id: item.id } })}
                    accessibilityRole="button"
                    accessibilityLabel={`Edit ${item.name}`}
                    style={({ pressed }) => ({
                      flex: 1,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      opacity: pressed ? 0.85 : 1,
                    })}
                  >
                    <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <View
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: 3,
                            borderWidth: 1.5,
                            borderColor: item.isVeg ? t.success : t.danger,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <View
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: 3,
                              backgroundColor: item.isVeg ? t.success : t.danger,
                            }}
                          />
                        </View>
                        <Text style={{ color: t.text, fontSize: 15, fontWeight: '700', flex: 1 }} numberOfLines={1}>
                          {item.name}
                        </Text>
                      </View>
                      <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>
                        {categoryName(item.categoryId)}
                      </Text>
                      <Text style={{ color: t.text, fontSize: 15, fontWeight: '800' }}>{formatMoney(item.price)}</Text>
                    </View>
                  </Pressable>
                  <View style={{ alignItems: 'center', gap: 4 }}>
                    <Switch
                      value={item.available}
                      onValueChange={(v) => toggleAvailability(item, v)}
                      trackColor={{ false: t.border, true: t.primary }}
                      thumbColor="#FFFFFF"
                      accessibilityLabel={`${item.name} availability`}
                    />
                    <Text style={{ color: item.available ? t.success : t.muted, fontSize: 11, fontWeight: '700' }}>
                      {item.available ? 'Available' : 'Hidden'}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </>
        ) : (
          <>
            {categories.length === 0 ? (
              <Card>
                <EmptyState
                  icon="albums-outline"
                  title="No categories yet"
                  message="Create categories like Starters, Main Course or Beverages."
                />
              </Card>
            ) : (
              categories.map((cat) => {
                const count = items.filter((i) => i.categoryId === cat.id).length
                return (
                  <Card key={cat.id} style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <Text style={{ color: t.text, fontSize: 16, fontWeight: '800' }}>{cat.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Badge
                            label={KIND_LABEL[cat.kind]}
                            color={cat.kind === 'nonveg' ? t.danger : t.success}
                            bg={cat.kind === 'nonveg' ? t.dangerSoft : t.successSoft}
                          />
                          <Text style={{ color: t.muted, fontSize: 12 }}>
                            {count} {count === 1 ? 'item' : 'items'}
                          </Text>
                        </View>
                      </View>
                      <IconButton
                        icon="create-outline"
                        accessibilityLabel={`Edit ${cat.name}`}
                        onPress={() => setCatModal({ open: true, id: cat.id, name: cat.name, kind: cat.kind })}
                      />
                      <IconButton
                        icon="trash-outline"
                        color={t.danger}
                        accessibilityLabel={`Delete ${cat.name}`}
                        onPress={() => deleteCategory(cat)}
                      />
                    </View>
                  </Card>
                )
              })
            )}
            <Button
              label="Add Category"
              icon="add-circle-outline"
              variant="secondary"
              onPress={() => setCatModal({ open: true, name: '', kind: 'veg' })}
            />
          </>
        )}
      </ScrollView>

      <Modal
        visible={catModal.open}
        transparent
        animationType="fade"
        onRequestClose={() => setCatModal({ open: false, name: '', kind: 'veg' })}
      >
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: t.surface, borderColor: t.border }]}>
            <Text style={{ color: t.text, fontSize: 18, fontWeight: '800' }}>
              {catModal.id ? 'Edit Category' : 'New Category'}
            </Text>
            <TextField
              label="Category name"
              placeholder="e.g. Starters"
              value={catModal.name}
              onChangeText={(name) => setCatModal((m) => ({ ...m, name }))}
              error={catError ?? undefined}
              autoFocus
            />
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Food type</Text>
              <Segmented
                value={catModal.kind}
                onChange={(kind) => setCatModal((m) => ({ ...m, kind }))}
                options={[
                  { label: 'Veg', value: 'veg' },
                  { label: 'Non-Veg', value: 'nonveg' },
                  { label: 'Both', value: 'both' },
                ]}
              />
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button
                label="Cancel"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() => setCatModal({ open: false, name: '', kind: 'veg' })}
              />
              <Button
                label="Save"
                style={{ flex: 1 }}
                loading={catSaving}
                onPress={saveCategory}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 32, gap: 12 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: 12,
  },
  thumb: { width: 60, height: 60, borderRadius: radius.md, backgroundColor: '#1A2450' },
  modalBackdrop: {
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
  fieldLabel: { color: '#8E97C4', fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
})
