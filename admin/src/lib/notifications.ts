import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'

let configured = false

export async function configureNotifications() {
  if (Platform.OS === 'web' || configured) return
  configured = true
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('orders', {
      name: 'New orders',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#FF7A00',
      sound: 'default',
    })
  }
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false
  try {
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) return true
    const requested = await Notifications.requestPermissionsAsync()
    return requested.granted
  } catch (error) {
    console.log('[v0] notification permission failed:', error)
    return false
  }
}

export async function notifyNewOrder(title: string, body: string) {
  if (Platform.OS === 'web') return
  try {
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: 'default', data: { url: '/board' } },
      trigger: null,
    })
  } catch (error) {
    console.log('[v0] local notification failed:', error)
  }
}
