const abbreviations = new Set(['AI', 'AR', 'AP', 'HR', 'GL', 'RBAC', 'API', 'ID', 'COA', 'FP', 'A', 'VAT', 'PPN', 'PPH', 'CALK', 'SQL', 'JSON', 'TTL', 'SOD', 'QoQ', 'YoY', 'FP&A'])

export function displayLabel(value) {
  if (value === null || value === undefined || value === '') return '—'
  const words = String(value).replace(/[_-]+/g, ' ').trim().split(/\s+/)
  return words.map(word => {
    const upper = word.toUpperCase()
    const known = [...abbreviations].find(item => item.toUpperCase() === upper)
    if (known) return known
    return word.charAt(0).toLocaleUpperCase('id-ID') + word.slice(1).toLocaleLowerCase('id-ID')
  }).join(' ')
}
