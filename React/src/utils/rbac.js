/**
 * Sumber kebenaran tunggal untuk RBAC hierarkis & pemetaan menu sesuai A.1.0.0.0.md,
 * diselaraskan dengan guard role/scope/permission di D:\aruna\GDGoC_BE\internal\routes\routes.go.
 */

const ALL_SCOPES = ['sales', 'procurement', 'treasury', 'assets']

export const SCOPE_LABELS = {
  sales: 'Penjualan (AR)',
  procurement: 'Pembelian (AP)',
  treasury: 'Kasir / Treasury',
  assets: 'Aset Tetap',
}

export const OPERATING_MODES = [
  {
    value: 'lean',
    label: 'Lean (UMKM)',
    desc: 'Modul inti, approval sederhana, aturan AI kustom & BYOK nonaktif.',
  },
  {
    value: 'growth',
    label: 'Growth (Menengah)',
    desc: 'Sub-ledger terpisah, delegasi role divisi, aturan AI dasar & BYOK.',
  },
  {
    value: 'enterprise',
    label: 'Enterprise (Besar)',
    desc: '12 divisi aktif, Dual Approval ketat, AI Tracer penuh & Exec Dashboard.',
  },
]

export const ENTERPRISE_DIVISIONS = [
  { value: 'corpsec_legal', label: 'CorpSec & Legal' },
  { value: 'fpa_strategy', label: 'FP&A / Strategy' },
  { value: 'treasury', label: 'Treasury & Cash' },
  { value: 'ar_billing', label: 'Sales, Billing & AR' },
  { value: 'ap_procurement', label: 'Procurement & AP' },
  { value: 'warehouse_inventory', label: 'Warehouse & Inventory' },
  { value: 'operations_assets', label: 'Operations & Assets' },
  { value: 'hr_payroll', label: 'HR & Payroll' },
  { value: 'tax', label: 'Tax' },
  { value: 'accounting_gl', label: 'Accounting / GL' },
  { value: 'internal_control', label: 'Internal Control' },
  { value: 'internal_audit', label: 'Internal Audit' },
]

export const OPERATIONAL_GROUPS = [
  { id: 'workspace', label: 'Workspace' },
  { id: 'opening_balance', label: 'Kelompok 1 · Saldo Awal' },
  { id: 'period_audit', label: 'Kelompok 2 · Audit Transaksi' },
  { id: 'final_audit', label: 'Kelompok 3 · Audit Hasil Akhir' },
  { id: 'admin', label: 'Administrasi & Pengaturan' },
]

/**
 * Daftar menu lengkap sesuai D:\aruna\GDGoC_BE\doc\A.1.0.0.0.md.
 * Setiap item memiliki `tab` (komponen yang dirender) dan opsional `enterpriseSubTab`.
 */
export const NAV_ITEMS = [
  // Workspace umum
  {
    id: 'overview',
    group: 'workspace',
    label: 'Ringkasan',
    tab: 'overview',
    title: 'Ringkasan Dashboard',
    sub: 'Status sistem, mode operasi, dan akses cepat modul sesuai hak akses.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'tasks',
    group: 'workspace',
    label: 'Tugas',
    tab: 'tasks',
    title: 'Manajemen & Daftar Tugas',
    sub: 'Pembagian tugas, pemantauan progres, dan persetujuan hasil.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'profile',
    group: 'workspace',
    label: 'Profil',
    tab: 'profile',
    title: 'Profil Akun',
    sub: 'Kelola nama, foto profil, dan kata sandi.',
    modes: ['lean', 'growth', 'enterprise'],
  },

  // Kelompok 1 — Saldo Awal (opening_balance)
  {
    id: 'opening_balance',
    group: 'opening_balance',
    label: 'Roll-Forward & Saldo Awal',
    tab: 'enterprise',
    enterpriseSubTab: 'close',
    title: 'Saldo Awal & Roll-Forward',
    sub: 'Roll-forward saldo akhir terkunci ke periode berikutnya dan kesiapan divisi.',
    modes: ['growth', 'enterprise'],
  },

  // Kelompok 2 — Audit Transaksi per Periode (period_audit)
  {
    id: 'journals',
    group: 'period_audit',
    label: 'Jurnal & Dual-Approval',
    tab: 'journals',
    title: 'Jurnal & Dual-Approval',
    sub: 'Buku besar double-entry, pengajuan review, dan persetujuan berjenjang.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'subledger',
    group: 'period_audit',
    label: 'Sub-Ledger AR/AP & Aset',
    tab: 'subledger',
    title: 'Sub-Ledger AR/AP & Aset',
    sub: 'Dokumen tagihan, pembayaran, pihak, dan aset tetap terpisah dari jurnal manual.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'coa_periods',
    group: 'period_audit',
    label: 'COA & Periode',
    tab: 'coa_periods',
    title: 'Bagan Akun (COA) & Periode Fiskal',
    sub: 'Kelola daftar akun buku besar (COA) dan periode fiskal aktif.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'cashflow',
    group: 'period_audit',
    label: 'Cashflow & Forecast 1Q',
    tab: 'cashflow',
    title: 'Cashflow & Forecast 1Q',
    sub: 'Ringkasan kas kuartalan deterministik dan proyeksi 90 hari.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'audit',
    group: 'period_audit',
    label: 'Audit AI & Chat',
    tab: 'audit',
    title: 'Audit AI & Chat',
    sub: 'Audit anomali transaksi grounded dan asisten tanya-jawab read-only.',
    modes: ['lean', 'growth', 'enterprise'],
  },

  // Kelompok 3 — Audit Hasil Akhir (final_audit)
  {
    id: 'ai_tracer',
    group: 'final_audit',
    label: 'AI Tracer & Temuan',
    tab: 'enterprise',
    enterpriseSubTab: 'tracer',
    title: 'AI Financial Tracer & Aturan',
    sub: 'Pelacakan end-to-end berbasis state_hash, review temuan SoD, dan aturan divisi.',
    modes: ['growth', 'enterprise'],
  },
  {
    id: 'executive',
    group: 'final_audit',
    label: 'Executive Dashboard',
    tab: 'enterprise',
    enterpriseSubTab: 'executive',
    title: 'Executive Dashboard (LOCKED)',
    sub: '6 chart finansial eksekutif dari snapshot periode yang sudah terkunci.',
    modes: ['enterprise'],
  },

  // Administrasi & Pengaturan
  {
    id: 'rbac_requests',
    group: 'admin',
    label: 'Delegasi RBAC',
    tab: 'enterprise',
    enterpriseSubTab: 'rbac',
    title: 'Delegasi RBAC Divisi',
    sub: 'Pengajuan perubahan role divisi (PENDING_APPROVAL) dengan TTL 7 hari.',
    modes: ['growth', 'enterprise'],
  },
  {
    id: 'members',
    group: 'admin',
    label: 'Anggota & Rotasi Kode',
    tab: 'members',
    title: 'Anggota & Rotasi Kode',
    sub: 'Manajemen anggota, permintaan ubah nama, dan rotasi kode perusahaan.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'operating_mode',
    group: 'admin',
    label: 'Mode Operasi',
    tab: 'enterprise',
    enterpriseSubTab: 'mode',
    title: 'Mode Operasi Perusahaan',
    sub: 'Soft-switch antara Lean, Growth, dan Enterprise untuk periode OPEN.',
    modes: ['lean', 'growth', 'enterprise'],
  },
  {
    id: 'settings',
    group: 'admin',
    label: 'Pengaturan AI (BYOK)',
    tab: 'settings',
    title: 'Pengaturan AI & BYOK (Admin)',
    sub: 'Konfigurasi API Key Gemini dan aturan AI kustom sesuai mode operasi.',
    modes: ['growth', 'enterprise'],
  },
]

export function getMemberStatus(session) {
  if (!session) return 'pending'
  if (session.member?.status) return session.member.status
  if (session.backendStatus === 'pending') return 'pending'
  if (session.backendStatus === 'verified') return 'active'
  return 'pending'
}

const COMPANY_MODE_STORAGE_KEY = 'aruna_company_operating_modes'

export function getSavedCompanyMode(companyId) {
  if (!companyId || typeof window === 'undefined') return ''
  try {
    const raw = window.localStorage.getItem(COMPANY_MODE_STORAGE_KEY)
    const map = raw ? JSON.parse(raw) : {}
    const mode = String(map?.[companyId] || '').trim().toLowerCase()
    return mode === 'lean' || mode === 'growth' || mode === 'enterprise' ? mode : ''
  } catch {
    return ''
  }
}

export function saveCompanyMode(companyId, mode) {
  if (!companyId || typeof window === 'undefined') return
  const normalized = String(mode || '').trim().toLowerCase()
  if (normalized !== 'lean' && normalized !== 'growth' && normalized !== 'enterprise') {
    return
  }
  try {
    const raw = window.localStorage.getItem(COMPANY_MODE_STORAGE_KEY)
    const map = raw ? JSON.parse(raw) : {}
    map[companyId] = normalized
    window.localStorage.setItem(COMPANY_MODE_STORAGE_KEY, JSON.stringify(map))
  } catch {
    // Abaikan error storage browser
  }
}

export function getOperatingMode(session, overrideMode = '') {
  const companyId = session?.companyId || session?.member?.company_id || ''
  const candidate = String(
    overrideMode ||
      session?.member?.operating_mode ||
      session?.operatingMode ||
      getSavedCompanyMode(companyId) ||
      'lean',
  )
    .trim()
    .toLowerCase()
  if (candidate === 'growth' || candidate === 'enterprise' || candidate === 'lean') {
    return candidate
  }
  return 'lean'
}

export function getRoleScope(session) {
  const scope = String(session?.member?.role_scope || '').trim().toLowerCase()
  if (scope) return scope
  const role = getEffectiveRole(session)
  if (role === 'admin') return 'owner'
  if (role === 'supervisor') return 'division_admin'
  if (role === 'executive') return 'executive'
  if (role === 'staff') return 'maker'
  return 'pending'
}

export function getUserDivision(session) {
  return String(session?.member?.division || '').trim().toLowerCase()
}

export function getUserGroup(session) {
  return String(session?.member?.group || '').trim().toLowerCase()
}

export function getEffectiveRole(session) {
  const status = getMemberStatus(session)
  if (status !== 'active') return 'pending'
  const rawRole = String(session?.member?.role || session?.profile?.role || '').toLowerCase()
  if (
    rawRole === 'admin' ||
    rawRole === 'supervisor' ||
    rawRole === 'staff' ||
    rawRole === 'executive'
  ) {
    return rawRole
  }
  const roleScope = String(session?.member?.role_scope || '').toLowerCase()
  if (roleScope === 'owner' || roleScope === 'main_admin') return 'admin'
  if (roleScope === 'division_admin' || roleScope === 'checker') return 'supervisor'
  if (roleScope === 'executive') return 'executive'
  if (roleScope === 'maker' || roleScope === 'viewer') return 'staff'
  return session?.accessType === 'operator' ? 'admin' : 'pending'
}

export function hasPermission(session, permission) {
  const role = getEffectiveRole(session)
  if (role === 'pending') return false
  if (role === 'executive') {
    return permission === 'executive:view' || permission === 'executive_snapshots:view'
  }
  if (role === 'admin') return true
  const perms = session?.member?.permissions
  if (Array.isArray(perms) && perms.includes(permission)) return true
  return false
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
  const roleScope = getRoleScope(session)
  const division = getUserDivision(session)
  if (role === 'pending') return 'Menunggu Persetujuan'
  if (role === 'admin') return roleScope === 'main_admin' ? 'Main Admin' : 'Owner / Admin'
  if (role === 'executive') return 'Executive (RO)'
  if (role === 'supervisor') {
    return division ? `Division Admin · ${division}` : 'Supervisor'
  }
  const scopes = getEffectiveScopes(session)
  if (scopes.length === 0) return division ? `Staff · ${division}` : 'Staff (Tanpa Scope)'
  if (scopes.length === 1) return `Staff · ${SCOPE_LABELS[scopes[0]]}`
  return `Staff (${scopes.length} Scope)`
}

export function getRolePillClass(session) {
  const role = getEffectiveRole(session)
  if (role === 'admin') return 'role-pill-operator'
  if (role === 'supervisor') return 'role-pill-supervisor'
  if (role === 'executive') return 'role-pill-supervisor'
  if (role === 'staff') return 'role-pill-user'
  return 'role-pill-pending'
}

/**
 * Mengembalikan daftar sub-tab Sub-Ledger yang boleh diakses beserta izin tulisnya.
 */
export function getAccessibleSubledgerTabs(session) {
  const role = getEffectiveRole(session)
  if (role === 'pending' || role === 'executive') return []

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

  // Staff: disesuaikan ketat dengan scopes operasional atau division/permissions v2.0.
  const scopes = getEffectiveScopes(session)
  const division = getUserDivision(session)
  const perms = Array.isArray(session?.member?.permissions) ? session.member.permissions : []
  const tabs = []
  const canSales =
    scopes.includes('sales') ||
    division === 'ar_billing' ||
    perms.some((p) => p.startsWith('ar_billing:'))
  const canProc =
    scopes.includes('procurement') ||
    division === 'ap_procurement' ||
    perms.some((p) => p.startsWith('ap_procurement:'))
  const canTreasury =
    scopes.includes('treasury') ||
    division === 'treasury' ||
    perms.some((p) => p.startsWith('treasury:'))
  const canAssets =
    scopes.includes('assets') ||
    division === 'operations_assets' ||
    perms.some((p) => p.startsWith('operations_assets:'))
  const isViewer = getRoleScope(session) === 'viewer'

  if (canSales || canProc) {
    tabs.push({ id: 'documents', label: 'Dokumen AR/AP', canWrite: !isViewer })
  }
  if (canTreasury) {
    tabs.push({ id: 'payments', label: 'Pembayaran', canWrite: !isViewer })
  }
  if (canSales || canProc || canTreasury || canAssets) {
    tabs.push({ id: 'parties', label: 'Pihak (Parties)', canWrite: false })
  }
  if (canAssets) {
    tabs.push({ id: 'assets', label: 'Aset Tetap', canWrite: !isViewer })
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
  const division = getUserDivision(session)
  const options = []
  if (scopes.includes('sales') || division === 'ar_billing') {
    options.push(
      { value: 'sales_invoice', label: 'Sales Invoice (AR)' },
      { value: 'credit_note', label: 'Credit Note (AR)' },
    )
  }
  if (scopes.includes('procurement') || division === 'ap_procurement') {
    options.push(
      { value: 'purchase_bill', label: 'Purchase Bill (AP)' },
      { value: 'debit_note', label: 'Debit Note (AP)' },
    )
  }
  return options
}

export function getJournalPermissions(session) {
  const role = getEffectiveRole(session)
  const roleScope = getRoleScope(session)
  const isViewer = roleScope === 'viewer'
  return {
    canView: role === 'admin' || role === 'supervisor' || role === 'staff',
    canCreate: role === 'admin' || (role === 'staff' && !isViewer),
    canSubmit: role === 'admin' || (role === 'staff' && !isViewer),
    canApprove: role === 'admin' || role === 'supervisor' || roleScope === 'checker',
    canReverse: role === 'admin',
  }
}

export function canAccessNavItem(session, itemId, overrideMode = '') {
  const role = getEffectiveRole(session)
  const roleScope = getRoleScope(session)
  const mode = getOperatingMode(session, overrideMode)
  const item = NAV_ITEMS.find((n) => n.id === itemId)
  if (!item) return false
  if (Array.isArray(item.modes) && !item.modes.includes(mode)) return false

  switch (itemId) {
    case 'overview':
    case 'profile':
      return role !== 'pending'
    case 'tasks':
      return role === 'admin' || role === 'supervisor' || role === 'staff'
    case 'opening_balance':
      return role === 'admin' || role === 'supervisor'
    case 'journals':
      return role === 'admin' || role === 'supervisor' || role === 'staff'
    case 'coa_periods':
      return role === 'admin' || role === 'supervisor' || role === 'staff'
    case 'subledger':
      return getAccessibleSubledgerTabs(session).length > 0
    case 'cashflow':
    case 'audit':
      return role === 'admin' || role === 'supervisor'
    case 'ai_tracer':
      return role === 'admin' || role === 'supervisor' || hasPermission(session, 'internal_audit:view')
    case 'executive':
      return (
        role === 'admin' ||
        role === 'supervisor' ||
        role === 'executive' ||
        hasPermission(session, 'executive:view')
      )
    case 'rbac_requests':
      return (
        role === 'admin' ||
        role === 'supervisor' ||
        roleScope === 'division_admin'
      )
    case 'members':
    case 'operating_mode':
    case 'settings':
      return role === 'admin'
    default:
      return false
  }
}

export function canAccessTab(session, tabId, overrideMode = '') {
  const role = getEffectiveRole(session)
  if (role === 'pending') return false
  if (tabId === 'enterprise') {
    return (
      canAccessNavItem(session, 'opening_balance', overrideMode) ||
      canAccessNavItem(session, 'ai_tracer', overrideMode) ||
      canAccessNavItem(session, 'executive', overrideMode) ||
      canAccessNavItem(session, 'rbac_requests', overrideMode) ||
      canAccessNavItem(session, 'operating_mode', overrideMode)
    )
  }
  return canAccessNavItem(session, tabId, overrideMode)
}

export function getVisibleNavGroups(session, overrideMode = '') {
  return OPERATIONAL_GROUPS.map((group) => ({
    ...group,
    items: NAV_ITEMS.filter(
      (item) => item.group === group.id && canAccessNavItem(session, item.id, overrideMode),
    ),
  })).filter((g) => g.items.length > 0)
}
