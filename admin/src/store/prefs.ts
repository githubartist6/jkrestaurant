import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'

const STORAGE_KEY = 'jk-admin-prefs'

type PrefsState = {
  soundEnabled: boolean
  vibrationEnabled: boolean
  hydrated: boolean
  hydrate: () => Promise<void>
  setSound: (value: boolean) => void
  setVibration: (value: boolean) => void
}

function persist(state: Pick<PrefsState, 'soundEnabled' | 'vibrationEnabled'>) {
  AsyncStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ soundEnabled: state.soundEnabled, vibrationEnabled: state.vibrationEnabled }),
  ).catch(() => {})
}

export const usePrefsStore = create<PrefsState>((set, get) => ({
  soundEnabled: true,
  vibrationEnabled: true,
  hydrated: false,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { soundEnabled?: boolean; vibrationEnabled?: boolean }
        set({
          soundEnabled: parsed.soundEnabled ?? true,
          vibrationEnabled: parsed.vibrationEnabled ?? true,
          hydrated: true,
        })
        return
      }
    } catch {
      // fall back to defaults
    }
    set({ hydrated: true })
  },

  setSound: (value) => {
    set({ soundEnabled: value })
    persist({ soundEnabled: value, vibrationEnabled: get().vibrationEnabled })
  },

  setVibration: (value) => {
    set({ vibrationEnabled: value })
    persist({ soundEnabled: get().soundEnabled, vibrationEnabled: value })
  },
}))
