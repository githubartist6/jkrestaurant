import { Stack, usePathname, useRouter } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { ToastHost } from '@/components/ui'
import { configureNotifications } from '@/lib/notifications'
import { useAuthStore } from '@/store/auth'
import { usePrefsStore } from '@/store/prefs'
import { useTheme } from '@/theme/useTheme'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const hydrate = useAuthStore((s) => s.hydrate)
  const hydratePrefs = usePrefsStore((s) => s.hydrate)
  const pathname = usePathname()
  const router = useRouter()
  const t = useTheme()

  useEffect(() => {
    hydrate()
    hydratePrefs()
    configureNotifications()
  }, [hydrate, hydratePrefs])

  useEffect(() => {
    if (status === 'loading') return
    SplashScreen.hideAsync().catch(() => {})
    if (status === 'unauthenticated' && pathname !== '/login') {
      router.replace('/login')
    } else if (status === 'authenticated' && user) {
      const home = user.role === 'owner' ? '/dashboard' : '/board'
      if (pathname === '/login') router.replace(home)
    }
  }, [status, user, pathname, router])

  // Screens must not mount before the stored session is restored, otherwise their first
  // API call goes out without a token, gets a 401 and signs the user out.
  if (status === 'loading') {
    return (
      <SafeAreaProvider>
        <StatusBar style="light" />
        <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={t.primary} />
        </View>
      </SafeAreaProvider>
    )
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: t.bg },
            animation: 'fade',
          }}
        >
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="(owner)" />
          <Stack.Screen name="(kitchen)" />
          <Stack.Screen name="order/[id]" />
          <Stack.Screen name="menu-item" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        </Stack>
        <ToastHost />
      </View>
    </SafeAreaProvider>
  )
}
