const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isValidUuid(value) {
  return UUID_RE.test(String(value || '').trim())
}

export function sanitizeOptionalUuid(value) {
  const trimmed = String(value || '').trim()
  if (!trimmed) return null
  return trimmed
}

/**
 * Picks the best matching open fiscal period for a given YYYY-MM-DD transaction date.
 * Never falls back to non-period entities.
 */
export function pickMatchingOpenPeriod(periods, txDate) {
  if (!Array.isArray(periods) || periods.length === 0) return ''
  const openPeriods = periods.filter((p) => p.status === 'open')
  const pool = openPeriods.length > 0 ? openPeriods : periods
  const dateStr = String(txDate || '').slice(0, 10)
  if (dateStr) {
    const exact = pool.find(
      (p) =>
        (!p.start_date || p.start_date <= dateStr) &&
        (!p.end_date || p.end_date >= dateStr),
    )
    if (exact?.id) return exact.id
  }
  return pool[0]?.id || ''
}
