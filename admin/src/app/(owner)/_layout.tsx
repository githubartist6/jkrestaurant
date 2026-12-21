import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { View } from 'react-native'
import { makeTabBar } from '@/components/TabBar'
import { useAuthStore } from '@/store/auth'
import { useTheme } from '@/theme/useTheme'

const TabBar = makeTabBar([
  { name: 'dashboard', label: 'Dashboard', icon: 'grid-outline', iconActive: 'grid' },
  { name: 'orders', label: 'Orders', icon: 'receipt-outline', iconActive: 'receipt' },
  { name: 'menu', label: 'Menu', icon: 'restaurant-outline', iconActive: 'restaurant' },
  { name: 'tables', label: 'Tables', icon: 'qr-code-outline', iconActive: 'qr-code' },
  { name: 'more', label: 'More', icon: 'ellipsis-horizontal-circle-outline', iconActive: 'ellipsis-horizontal-circle' },
])

export default function OwnerLayout() {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const t = useTheme()

  if (status === 'loading') return <View style={{ flex: 1, backgroundColor: t.bg }} />
  if (!user) return <Redirect href="/login" />
  if (user.role !== 'owner') return <Redirect href="/board" />

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
    >
      <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
      <Tabs.Screen name="menu" options={{ title: 'Menu' }} />
      <Tabs.Screen name="tables" options={{ title: 'Tables' }} />
      <Tabs.Screen name="more" options={{ title: 'More' }} />
      <Tabs.Screen name="payments" options={{ href: null }} />
      <Tabs.Screen name="reports" options={{ href: null }} />
      <Tabs.Screen name="staff" options={{ href: null }} />
      <Tabs.Screen name="qr" options={{ href: null }} />
      <Tabs.Screen name="settings" options={{ href: null }} />
      <Tabs.Screen name="account" options={{ href: null }} />
    </Tabs>
  )
}
