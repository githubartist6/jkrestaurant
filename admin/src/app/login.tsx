import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import React, { useState } from 'react'
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { Button, Screen, TextField } from '@/components/ui'
import { apiErrorMessage, isDemo } from '@/lib/api'
import { useAuthStore } from '@/store/auth'
import { radius } from '@/theme/tokens'
import { ownerTheme as t } from '@/theme/tokens'

const DEMO_ACCOUNTS = [
  { label: 'Owner demo', email: 'owner@jkrestaurant.app', password: 'Owner@123', icon: 'briefcase-outline' as const },
  { label: 'Kitchen demo', email: 'kitchen@jkrestaurant.app', password: 'Kitchen@123', icon: 'flame-outline' as const },
]

export default function LoginScreen() {
  const router = useRouter()
  const login = useAuthStore((s) => s.login)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function submit(nextEmail = email, nextPassword = password) {
    if (loading) return
    setError(null)
    if (!nextEmail.trim() || !nextPassword) {
      setError('Enter your email and password')
      return
    }
    setLoading(true)
    try {
      await login(nextEmail.trim(), nextPassword)
      const user = useAuthStore.getState().user
      router.replace(user?.role === 'kitchen' ? '/board' : '/dashboard')
    } catch (err) {
      setError(apiErrorMessage(err, 'Could not sign in. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  function quickLogin(account: (typeof DEMO_ACCOUNTS)[number]) {
    setEmail(account.email)
    setPassword(account.password)
    submit(account.email, account.password)
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.shell}>
            <View style={styles.brand}>
              <View style={styles.logo}>
                <Text style={styles.logoText}>jk</Text>
              </View>
              <Text style={styles.title}>jkRestaurant</Text>
              <Text style={styles.tagline}>Good Food • Good Mood</Text>
            </View>

            <View style={styles.card}>
              <View style={{ gap: 4 }}>
                <Text style={styles.cardTitle}>Staff sign in</Text>
                <Text style={styles.cardSub}>
                  One app for the owner and the kitchen. Your role decides what you see.
                </Text>
              </View>

              {error ? (
                <View style={styles.errorBox} accessibilityRole="alert">
                  <Ionicons name="alert-circle" size={18} color={t.danger} />
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              ) : null}

              <TextField
                label="Email"
                icon="mail-outline"
                placeholder="you@jkrestaurant.app"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
                returnKeyType="next"
              />
              <TextField
                label="Password"
                icon="lock-closed-outline"
                placeholder="Enter your password"
                value={password}
                onChangeText={setPassword}
                secure
                autoCapitalize="none"
                autoComplete="password"
                returnKeyType="go"
                onSubmitEditing={() => submit()}
              />

              <Button
                label="Sign In"
                icon="log-in-outline"
                size="lg"
                loading={loading}
                onPress={() => submit()}
              />

              {isDemo ? (
                <View style={styles.demoBox}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Ionicons name="flask-outline" size={14} color={t.info} />
                    <Text style={styles.demoTitle}>Demo mode</Text>
                  </View>
                  <Text style={styles.demoText}>
                    No backend is connected yet, so the app runs on sample restaurant data. Try a role:
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {DEMO_ACCOUNTS.map((account) => (
                      <Pressable
                        key={account.email}
                        onPress={() => quickLogin(account)}
                        disabled={loading}
                        accessibilityRole="button"
                        accessibilityLabel={`Sign in with ${account.label}`}
                        style={({ pressed }) => [styles.demoBtn, { opacity: pressed || loading ? 0.7 : 1 }]}
                      >
                        <Ionicons name={account.icon} size={16} color={t.text} />
                        <Text style={styles.demoBtnText}>{account.label}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              ) : null}
            </View>

            <Text style={styles.footer}>Owner & Kitchen Admin • v1.0</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, justifyContent: 'center', padding: 20, paddingVertical: 40 },
  shell: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 28 },
  brand: { alignItems: 'center', gap: 8 },
  logo: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: t.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  logoText: { color: t.onPrimary, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  title: { color: t.text, fontSize: 32, fontWeight: '800', letterSpacing: -0.8 },
  tagline: { color: t.muted, fontSize: 14, fontWeight: '600', letterSpacing: 0.4 },
  card: {
    backgroundColor: t.surface,
    borderColor: t.border,
    borderWidth: 1,
    borderRadius: radius.xl,
    padding: 20,
    gap: 16,
  },
  cardTitle: { color: t.text, fontSize: 20, fontWeight: '800' },
  cardSub: { color: t.muted, fontSize: 13, lineHeight: 19 },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: t.dangerSoft,
    borderRadius: radius.md,
    padding: 12,
  },
  errorText: { color: t.danger, fontSize: 13, fontWeight: '600', flex: 1 },
  demoBox: {
    backgroundColor: t.surfaceAlt,
    borderRadius: radius.md,
    padding: 14,
    gap: 10,
  },
  demoTitle: { color: t.info, fontSize: 12, fontWeight: '800', letterSpacing: 0.6, textTransform: 'uppercase' },
  demoText: { color: t.muted, fontSize: 13, lineHeight: 19 },
  demoBtn: {
    flex: 1,
    height: 42,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: t.border,
    backgroundColor: t.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  demoBtnText: { color: t.text, fontSize: 13, fontWeight: '700' },
  footer: { color: t.muted, fontSize: 12, textAlign: 'center' },
})
