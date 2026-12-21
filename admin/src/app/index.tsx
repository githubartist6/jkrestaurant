import { Redirect } from 'expo-router'
import { ActivityIndicator, View } from 'react-native'
import { useAuthStore } from '@/store/auth'
import { useTheme } from '@/theme/useTheme'

export default function Index() {
  const status = useAuthStore((s) => s.status)
  const user = useAuthStore((s) => s.user)
  const t = useTheme()

  if (status === 'loading') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
        <ActivityIndicator color={t.primary} />
      </View>
    )
  }
  if (!user) return <Redirect href="/login" />
  return <Redirect href={user.role === 'owner' ? '/dashboard' : '/board'} />
}
