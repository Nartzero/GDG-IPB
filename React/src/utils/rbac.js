/**
 * Sumber kebenaran tunggal untuk RBAC menu & aksi dashboard di FE,
 * diselaraskan dengan guard role/scope di D:\aruna\GDGoC_BE\internal\routes\routes.go.
 */

const ALL_SCOPES = ['sales', 'procurement', 'treasury', 'assets']

export const SCOPE_LABELS = {
  sales: 'Penjualan (AR)',
  procurement: 'Pembelian (AP)',
  treasury: 'Kasir / Treasury',
  assets: 'Aset Tetap',
}

export function getMemberStatus(session) {
  if (!session) return 'pending'
  if (session.member?.status) return session.member.status
  if (session.backendStatus === 'pending') return 'pending'
  if (session.backendStatus === 'verified') return 'active'
  return 'pending'
}

export function getEffectiveRole(session) {
  const status = getMemberStatus(session)
  if (status !== 'active') return 'pending'
  const rawRole = session?.member?.role || session?.profile?.role
  if (rawRole === 'admin' || rawRole === 'supervisor' || rawRole === 'staff') {
    return rawRole
  }
  return session?.accessType === 'operator' ? 'admin' : 'pending'
}

export function getEffectiveScopes(session) {
  const role = getEffectiveRole(session)
  if (role === 'admin') return ALL_SCOPES
  if (role === 'supervisor') return ALL_SCOPES
  if (role === 'staff' && Array.isArray(session?.member?.scopes)) {
    return session.member.scopes.filter((s) => ALL_SCOPES.includes(s))
  }
  return []
}

export function hasScope(session, scope) {
  const role = getEffectiveRole(session)
  if (role === 'admin') return true
  if (role !== 'staff') return false
  return getEffectiveScopes(session).includes(scope)
}

export function getRoleDisplayLabel(session) {
  const role = getEffectiveRole(session)
  if (role === 'pending') return 'Menunggu Persetujuan'
  if (role === 'admin') return 'Admin'
  if (role === 'supervisor') return 'Supervisor'
  const scopes = getEffectiveScopes(session)
  if (scopes.length === 0) return 'Staff (Tanpa Scope)'
  if (scopes.length === 1) return `Staff · ${SCOPE_LABELS[scopes[0]]}`
  return `Staff (${scopes.length} Scope)`
}

export function getRolePillClass(session) {
  const role = getEffectiveRole(session)
  if (role === 'admin') return 'role-pill-operator'
  if (role === 'supervisor') return 'role-pill-supervisor'
  if (role === 'staff') return 'role-pill-user'
  return 'role-pill-pending'
}

/**
 * Mengembalikan daftar sub-tab Sub-Ledger yang boleh diakses beserta izin tulisnya.
 */
export function getAccessibleSubledgerTabs(session) {
  const role = getEffectiveRole(session)
  if (role === 'pending') return []

  if (role === 'admin') {
    return [
      { id: 'documents', label: 'Dokumen AR/AP', canWrite: true },
      { id: 'payments', label: 'Pembayaran', canWrite: true },
      { id: 'parties', label: 'Pihak (Parties)', canWrite: true },
      { id: 'assets', label: 'Aset Tetap', canWrite: true },
    ]
  }

  if (role === 'supervisor') {
    return [
      { id: 'documents', label: 'Dokumen AR/AP', canWrite: false },
      { id: 'payments', label: 'Pembayaran', canWrite: false },
      { id: 'parties', label: 'Pihak (Parties)', canWrite: false },
      { id: 'assets', label: 'Aset Tetap', canWrite: false },
    ]
  }

  // Staff: disesuaikan ketat dengan scopes operasional.
  const scopes = getEffectiveScopes(session)
  const tabs = []
  const canSales = scopes.includes('sales')
  const canProc = scopes.includes('procurement')
  const canTreasury = scopes.includes('treasury')
  const canAssets = scopes.includes('assets')

  if (canSales || canProc) {
    tabs.push({ id: 'documents', label: 'Dokumen AR/AP', canWrite: true })
  }
  if (canTreasury) {
    tabs.push({ id: 'payments', label: 'Pembayaran', canWrite: true })
  }
  if (canSales || canProc || canTreasury || canAssets) {
    tabs.push({ id: 'parties', label: 'Pihak (Parties)', canWrite: false })
  }
  if (canAssets) {
    tabs.push({ id: 'assets', label: 'Aset Tetap', canWrite: true })
  }
  return tabs
}

export function getAllowedDocTypes(session) {
  const role = getEffectiveRole(session)
  if (role === 'admin' || role === 'supervisor') {
    return [
      { value: 'sales_invoice', label: 'Sales Invoice (AR)' },
      { value: 'purchase_bill', label: 'Purchase Bill (AP)' },
      { value: 'credit_note', label: 'Credit Note (AR)' },
      { value: 'debit_note', label: 'Debit Note (AP)' },
    ]
  }
  if (role !== 'staff') return []
  const scopes = getEffectiveScopes(session)
  const options = []
  if (scopes.includes('sales')) {
    options.push(
      { value: 'sales_invoice', label: 'Sales Invoice (AR)' },
      { value: 'credit_note', label: 'Credit Note (AR)' },
    )
  }
  if (scopes.includes('procurement')) {
    options.push(
      { value: 'purchase_bill', label: 'Purchase Bill (AP)' },
      { value: 'debit_note', label: 'Debit Note (AP)' },
    )
  }
  return options
}

export function getJournalPermissions(session) {
  const role = getEffectiveRole(session)
  return {
    canView: role === 'admin' || role === 'supervisor' || role === 'staff',
    canCreate: role === 'admin' || role === 'staff',
    canSubmit: role === 'admin' || role === 'staff',
    canApprove: role === 'admin' || role === 'supervisor',
    canReverse: role === 'admin',
  }
}

export function canAccessTab(session, tabId) {
  const role = getEffectiveRole(session)

  switch (tabId) {
    case 'overview':
      return true
    case 'journals':
      return role === 'admin' || role === 'supervisor' || role === 'staff'
    case 'cashflow':
      return role === 'admin' || role === 'supervisor'
    case 'audit':
      return role === 'admin' || role === 'supervisor'
    case 'subledger':
      return getAccessibleSubledgerTabs(session).length > 0
    case 'members':
      return role === 'admin'
    case 'settings':
      return role === 'admin'
    case 'tasks':
    case 'profile':
      return role === 'admin' || role === 'supervisor' || role === 'staff'
    default:
      return false
  }
}
