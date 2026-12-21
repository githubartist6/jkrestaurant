import { useAuthStore } from '@/store/auth'
import { kitchenTheme, ownerTheme, type Theme } from './tokens'

export function useTheme(): Theme {
  const role = useAuthStore((s) => s.user?.role)
  return role === 'kitchen' ? kitchenTheme : ownerTheme
}
