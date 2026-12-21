export function formatMoney(value) {
  return `₹${Math.round(Number(value) || 0).toLocaleString('en-IN')}`
}

export function formatDateTime(value) {
  const date = new Date(value)
  return date.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  })
}

export function startOfDay(date = new Date()) {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export function addDays(date, days) {
  return new Date(date.getTime() + days * 86_400_000)
}
