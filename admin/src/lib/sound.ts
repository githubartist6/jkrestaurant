import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio'
import { Platform } from 'react-native'

let player: AudioPlayer | null = null

export async function playOrderAlert() {
  try {
    if (Platform.OS !== 'web') {
      await setAudioModeAsync({ playsInSilentMode: true })
    }
    if (!player) {
      player = createAudioPlayer(require('../../assets/sounds/order-alert.wav'))
    }
    player.seekTo(0)
    player.play()
  } catch (error) {
    console.log('[v0] order alert sound failed:', error)
  }
}
