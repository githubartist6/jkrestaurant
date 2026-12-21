import { Redirect } from 'expo-router'
import { Tabs } from 'expo-router/js-tabs'
import { View } from 'react-native'
import { makeTabBar } from '@/components/TabBar'
import { useAuthStore } from '@/store/auth'
import { useTheme } from '@/theme/useTheme'

const TabBar = makeTabBar([
  { name: 'board', label: 'Orders', icon: 'flame-outline', iconActive: 'flame' },
  { name: 'sound', label: 'Sound', icon: 'volume-high-outline', iconActive: 'volume-high' },
  { name: 'profile', label: 'Profile', icon: 'person-outline', iconActive: 'person' },
])

export default function KitchenLayout() {
  const user = useAuthStore((s) => s.user)
  const status = useAuthStore((s) => s.status)
  const t = useTheme()

  if (status === 'loading') return <View style={{ flex: 1, backgroundColor: t.bg }} />
  if (!user) return <Redirect href="/login" />
  if (user.role !== 'kitchen') return <Redirect href="/dashboard" />

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
    >
      <Tabs.Screen name="board" options={{ title: 'Orders' }} />
      <Tabs.Screen name="sound" options={{ title: 'Sound' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  )
}
