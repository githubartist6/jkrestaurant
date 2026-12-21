export function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100
}

export function computeTotals(lines, { gstEnabled, gstPercent }) {
  const subtotal = round2(lines.reduce((sum, line) => sum + Number(line.price) * Number(line.quantity), 0))
  const tax = gstEnabled ? round2((subtotal * Number(gstPercent)) / 100) : 0
  return { subtotal, tax, total: round2(subtotal + tax) }
}

export function normalizePhone(raw) {
  const digits = String(raw ?? '').replace(/[^\d+]/g, '')
  if (!digits) return ''
  if (digits.startsWith('+')) return digits
  if (digits.length === 10) return `+91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
  return `+${digits}`
}

export function isValidPhone(raw) {
  return /^\+?[0-9]{10,15}$/.test(String(raw ?? ''))
}

export function isStrongPassword(value) {
  return (
    typeof value === 'string' &&
    value.length >= 8 &&
    value.length <= 72 &&
    /[A-Z]/.test(value) &&
    /[a-z]/.test(value) &&
    /[0-9]/.test(value)
  )
}
