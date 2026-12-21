import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { setUnauthorizedHandler } from '@/lib/api'
import { data } from '@/lib/data'
import { setAccessToken } from '@/lib/session'
import type { User } from '@/lib/types'

const STORAGE_KEY = 'jk-admin-session'

type AuthState = {
  user: User | null
  token: string | null
  status: 'loading' | 'authenticated' | 'unauthenticated'
  hydrate: () => Promise<void>
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  updateName: (name: string) => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  status: 'loading',

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { user: User; token: string }
        if (parsed?.user && parsed?.token) {
          setAccessToken(parsed.token)
          set({ user: parsed.user, token: parsed.token, status: 'authenticated' })
          return
        }
      }
    } catch {
      // corrupted session data falls through to the login screen
    }
    set({ status: 'unauthenticated' })
  },

  login: async (email, password) => {
    const result = await data.login(email, password)
    setAccessToken(result.token)
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ user: result.user, token: result.token }))
    set({ user: result.user, token: result.token, status: 'authenticated' })
  },

  logout: async () => {
    try {
      await data.logout()
    } catch {
      // local session is cleared even if the server call fails
    }
    setAccessToken(null)
    await AsyncStorage.removeItem(STORAGE_KEY)
    set({ user: null, token: null, status: 'unauthenticated' })
  },

  updateName: (name) => {
    const user = get().user
    if (!user) return
    const next = { ...user, name }
    set({ user: next })
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ user: next, token: get().token })).catch(() => {})
  },
}))

setUnauthorizedHandler(() => {
  useAuthStore.getState().logout()
})
