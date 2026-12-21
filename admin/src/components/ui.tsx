import { Ionicons } from '@expo/vector-icons'
import React, { useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { radius } from '@/theme/tokens'
import { useTheme } from '@/theme/useTheme'
import { useToastStore } from '@/store/toast'

export type IconName = React.ComponentProps<typeof Ionicons>['name']

export function Screen({
  children,
  style,
  topInset = true,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  topInset?: boolean
}) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <View style={[{ flex: 1, backgroundColor: t.bg, paddingTop: topInset ? insets.top : 0 }, style]}>
      {children}
    </View>
  )
}

export function PageHeader({
  title,
  subtitle,
  onBack,
  right,
}: {
  title: string
  subtitle?: string
  onBack?: () => void
  right?: React.ReactNode
}) {
  const t = useTheme()
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={8}
          style={({ pressed }) => [
            styles.backBtn,
            { backgroundColor: t.surface, borderColor: t.border, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="chevron-back" size={22} color={t.text} />
        </Pressable>
      ) : null}
      <View style={styles.headerText}>
        <Text style={[styles.headerTitle, { color: t.text }]} numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.headerSub, { color: t.muted }]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ? <View style={styles.headerRight}>{right}</View> : null}
    </View>
  )
}

export function Card({
  children,
  style,
  padded = true,
}: {
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  padded?: boolean
}) {
  const t = useTheme()
  return (
    <View
      style={[
        {
          backgroundColor: t.surface,
          borderColor: t.border,
          borderWidth: 1,
          borderRadius: radius.lg,
          padding: padded ? 16 : 0,
        },
        style,
      ]}
    >
      {children}
    </View>
  )
}

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success'

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  disabled = false,
  style,
  fullWidth = true,
}: {
  label: string
  onPress?: () => void
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  icon?: IconName
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  fullWidth?: boolean
}) {
  const t = useTheme()
  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary, border: t.primary },
    secondary: { bg: t.surfaceAlt, fg: t.text, border: t.border },
    ghost: { bg: 'transparent', fg: t.primary, border: 'transparent' },
    danger: { bg: t.danger, fg: '#FFFFFF', border: t.danger },
    success: { bg: t.success, fg: '#052E16', border: t.success },
  }
  const c = palette[variant]
  const heights = { sm: 38, md: 48, lg: 56 }
  const fontSizes = { sm: 14, md: 15, lg: 17 }
  const isDisabled = disabled || loading
  return (
    <Pressable
      onPress={isDisabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      style={({ pressed }) => [
        {
          height: heights[size],
          borderRadius: radius.md,
          backgroundColor: c.bg,
          borderColor: c.border,
          borderWidth: 1,
          paddingHorizontal: size === 'sm' ? 14 : 20,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          opacity: isDisabled ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={c.fg} />
      ) : icon ? (
        <Ionicons name={icon} size={size === 'lg' ? 20 : 18} color={c.fg} />
      ) : null}
      <Text style={{ color: c.fg, fontSize: fontSizes[size], fontWeight: '700' }}>{label}</Text>
    </Pressable>
  )
}

export function IconButton({
  icon,
  onPress,
  color,
  bg,
  size = 40,
  accessibilityLabel,
  disabled,
}: {
  icon: IconName
  onPress?: () => void
  color?: string
  bg?: string
  size?: number
  accessibilityLabel?: string
  disabled?: boolean
}) {
  const t = useTheme()
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg ?? t.surface,
        borderWidth: 1,
        borderColor: t.border,
        opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
      })}
    >
      <Ionicons name={icon} size={size * 0.5} color={color ?? t.text} />
    </Pressable>
  )
}

export function TextField({
  label,
  error,
  icon,
  secure = false,
  hint,
  ...props
}: TextInputProps & { label?: string; error?: string; icon?: IconName; secure?: boolean; hint?: string }) {
  const t = useTheme()
  const [hidden, setHidden] = useState(true)
  const [focused, setFocused] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <Text style={[styles.fieldLabel, { color: t.muted }]}>{label}</Text>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          {
            backgroundColor: t.surface,
            borderColor: error ? t.danger : focused ? t.primary : t.border,
          },
        ]}
      >
        {icon ? <Ionicons name={icon} size={18} color={t.muted} style={{ marginLeft: 12 }} /> : null}
        <TextInput
          {...props}
          accessibilityLabel={props.accessibilityLabel ?? label}
          secureTextEntry={secure ? hidden : props.secureTextEntry}
          placeholderTextColor={t.muted}
          onFocus={(e) => {
            setFocused(true)
            props.onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            props.onBlur?.(e)
          }}
          style={[
            styles.input,
            { color: t.text },
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            { outlineStyle: 'none' } as any,
            props.style,
          ]}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
            hitSlop={8}
            style={{ paddingHorizontal: 12 }}
          >
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={18} color={t.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text style={{ color: t.danger, fontSize: 12 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ color: t.muted, fontSize: 12 }}>{hint}</Text>
      ) : null}
    </View>
  )
}

export function Badge({
  label,
  color,
  bg,
  icon,
}: {
  label: string
  color: string
  bg: string
  icon?: IconName
}) {
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={color} /> : null}
      <Text style={{ color, fontSize: 12, fontWeight: '700' }}>{label}</Text>
    </View>
  )
}

export function Chip({
  label,
  active,
  onPress,
  count,
}: {
  label: string
  active?: boolean
  onPress?: () => void
  count?: number
}) {
  const t = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 14,
        height: 36,
        borderRadius: radius.pill,
        backgroundColor: active ? t.primary : t.surface,
        borderWidth: 1,
        borderColor: active ? t.primary : t.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: active ? t.onPrimary : t.text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
      {typeof count === 'number' ? (
        <View
          style={{
            minWidth: 20,
            paddingHorizontal: 5,
            height: 20,
            borderRadius: 10,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: active ? 'rgba(0,0,0,0.18)' : t.surfaceAlt,
          }}
        >
          <Text style={{ color: active ? t.onPrimary : t.muted, fontSize: 11, fontWeight: '700' }}>{count}</Text>
        </View>
      ) : null}
    </Pressable>
  )
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[]
  value: T
  onChange: (value: T) => void
}) {
  const t = useTheme()
  return (
    <View style={[styles.segmented, { backgroundColor: t.surface, borderColor: t.border }]}>
      {options.map((opt) => {
        const active = opt.value === value
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            style={[
              styles.segment,
              { backgroundColor: active ? t.primary : 'transparent' },
            ]}
          >
            <Text style={{ color: active ? t.onPrimary : t.muted, fontSize: 13, fontWeight: '700' }}>
              {opt.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

export function EmptyState({
  icon,
  title,
  message,
}: {
  icon: IconName
  title: string
  message?: string
}) {
  const t = useTheme()
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.surface, borderColor: t.border }]}>
        <Ionicons name={icon} size={28} color={t.muted} />
      </View>
      <Text style={{ color: t.text, fontSize: 16, fontWeight: '700', textAlign: 'center' }}>{title}</Text>
      {message ? (
        <Text style={{ color: t.muted, fontSize: 14, textAlign: 'center', lineHeight: 20, maxWidth: 280 }}>
          {message}
        </Text>
      ) : null}
    </View>
  )
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const t = useTheme()
  const label = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: t.primarySoft,
        borderWidth: 1,
        borderColor: t.primary,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ color: t.text, fontWeight: '800', fontSize: size * 0.36 }}>{label || '?'}</Text>
    </View>
  )
}

export function Divider() {
  const t = useTheme()
  return <View style={{ height: 1, backgroundColor: t.border }} />
}

export function ToastHost() {
  const t = useTheme()
  const toasts = useToastStore((s) => s.toasts)
  if (toasts.length === 0) return null
  return (
    <View pointerEvents="none" style={styles.toastHost}>
      {toasts.map((item) => {
        const color =
          item.tone === 'success' ? t.success : item.tone === 'error' ? t.danger : t.info
        return (
          <View
            key={item.id}
            style={[styles.toast, { backgroundColor: t.surfaceAlt, borderColor: color }]}
          >
            <Ionicons
              name={item.tone === 'success' ? 'checkmark-circle' : item.tone === 'error' ? 'alert-circle' : 'information-circle'}
              size={18}
              color={color}
            />
            <Text style={{ color: t.text, fontSize: 14, fontWeight: '600', flex: 1 }}>{item.message}</Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
  },
  headerText: { flex: 1, gap: 2 },
  headerTitle: { fontSize: 24, fontWeight: '800', letterSpacing: -0.4 },
  headerSub: { fontSize: 13 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  fieldLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 50,
  },
  input: {
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 15,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: radius.md,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segment: {
    flex: 1,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  toastHost: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    gap: 8,
    zIndex: 100,
    alignItems: 'center',
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    maxWidth: 420,
    width: '100%',
  },
})
