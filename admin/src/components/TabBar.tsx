import { Ionicons } from '@expo/vector-icons'
import type { BottomTabBarProps } from 'expo-router/js-tabs'
import React from 'react'
import { Pressable, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/useTheme'
import type { IconName } from './ui'

export type TabConfig = { name: string; label: string; icon: IconName; iconActive?: IconName }

export function makeTabBar(config: TabConfig[]) {
  return function TabBar({ state, navigateToTab }: BottomTabBarProps) {
    const t = useTheme()
    const insets = useSafeAreaInsets()
    return (
      <View
        style={{
          flexDirection: 'row',
          backgroundColor: t.surface,
          borderTopColor: t.border,
          borderTopWidth: 1,
          paddingBottom: Math.max(insets.bottom, 10),
          paddingTop: 8,
          paddingHorizontal: 8,
        }}
      >
        {state.routes.map((route, index) => {
          const item = config.find((c) => c.name === route.name)
          if (!item) return null
          const focused = state.index === index
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={item.label}
              onPress={() => {
                if (!focused) navigateToTab(route.key)
              }}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, paddingVertical: 4 }}
            >
              <Ionicons
                name={focused ? (item.iconActive ?? item.icon) : item.icon}
                size={22}
                color={focused ? t.primary : t.muted}
              />
              <Text style={{ color: focused ? t.primary : t.muted, fontSize: 11, fontWeight: '700' }}>
                {item.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    )
  }
}
