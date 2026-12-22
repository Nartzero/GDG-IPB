/**
 * Utility formatting & parsing uang eksak berbasis integer minor unit (tanpa float64),
 * sesuai kontrak GDGoC_BE (utils.Money: 100000 = 1000.00).
 */

export function formatMinorUnit(minor, currency = 'IDR') {
  if (minor === null || minor === undefined || minor === '') return '-'

  let value
  try {
    value = BigInt(String(minor).trim())
  } catch {
    return String(minor)
  }

  const isNegative = value < 0n
  const abs = isNegative ? -value : value
  const whole = abs / 100n
  const frac = (abs % 100n).toString().padStart(2, '0')
  const wholeFormatted = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const prefix = currency === 'IDR' ? 'Rp ' : `${currency} `
  return `${isNegative ? '-' : ''}${prefix}${wholeFormatted},${frac}`
}

/**
 * Mengubah string desimal (mis. "100000", "100000.5", "100000.50") ke integer
 * minor unit (number aman untuk nilai JS normal, atau null jika tidak valid).
 */
export function parseDecimalToMinor(input) {
  const cleaned = String(input ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')

  if (!cleaned) return 0
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null

  const isNegative = cleaned.startsWith('-')
  const raw = isNegative ? cleaned.slice(1) : cleaned
  const [wholePart, fracPart = ''] = raw.split('.')
  const fracPadded = fracPart.padEnd(2, '0')
  const minor = BigInt(wholePart) * 100n + BigInt(fracPadded)
  const signed = isNegative ? -minor : minor

  const asNumber = Number(signed)
  if (!Number.isSafeInteger(asNumber)) return null
  return asNumber
}

/**
 * Memformat string desimal dari API forecast (mis. "100000.00") ke format lokal IDR.
 */
export function formatDecimalString(value, currency = 'IDR') {
  const minor = parseDecimalToMinor(value)
  if (minor === null) return String(value ?? '-')
  return formatMinorUnit(minor, currency)
}

/**
 * Normalisasi input desimal untuk POST /api/v1/forecasts/1q (format string "100000.00").
 */
export function normalizeDecimalForApi(input) {
  const cleaned = String(input ?? '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/,/g, '.')

  if (!cleaned) return null
  if (!/^-?\d+(\.\d{1,2})?$/.test(cleaned)) return null

  const isNegative = cleaned.startsWith('-')
  const raw = isNegative ? cleaned.slice(1) : cleaned
  const [wholePart, fracPart = ''] = raw.split('.')
  const normalizedWhole = wholePart.replace(/^0+(?=\d)/, '') || '0'
  return `${isNegative ? '-' : ''}${normalizedWhole}.${fracPart.padEnd(2, '0')}`
}

export function formatDateID(value, { withTime = false } = {}) {
  if (!value) return '-'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleString('id-ID', {
    dateStyle: 'medium',
    ...(withTime ? { timeStyle: 'short' } : {}),
  })
}

export function shortHash(hash, length = 12) {
  if (!hash) return '-'
  if (hash.length <= length) return hash
  return `${hash.slice(0, length)}…`
}
