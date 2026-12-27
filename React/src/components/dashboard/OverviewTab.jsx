import { useState } from 'react'
import { API_BASE_URL } from '../../services/apiService'
import { formatDateID, shortHash } from '../../utils/money'
import {
  canAccessNavItem,
  getEffectiveRole,
  getOperatingMode,
  getRoleDisplayLabel,
} from '../../utils/rbac'

const QUICK_ACTIONS = [
  {
    id: 'opening_balance',
    title: 'Saldo Awal & Roll-Forward',
    desc: () => 'Kelompok 1 · Roll-forward saldo terkunci & checklist divisi.',
  },
  {
    id: 'journals',
    title: 'Jurnal & Approval',
    desc: (role) =>
      role === 'supervisor'
        ? 'Kelompok 2 · Review & setujui/tolak jurnal pending_review.'
        : role === 'staff'
          ? 'Kelompok 2 · Buat draft double-entry & ajukan review.'
          : 'Kelompok 2 · Buat draft, ajukan, dual-approval, & reversal.',
  },
  {
    id: 'subledger',
    title: 'Sub-Ledger AR/AP',
    desc: (role) =>
      role === 'supervisor'
        ? 'Kelompok 2 · Lihat tagihan, pembayaran, pihak, & aset (RO).'
        : role === 'staff'
          ? 'Kelompok 2 · Akses modul operasional sesuai scope.'
          : 'Kelompok 2 · Tagihan, pembayaran, pihak, & aset tetap.',
  },
  {
    id: 'cashflow',
    title: 'Cashflow & Forecast 1Q',
    desc: () => 'Kelompok 2 · Cashflow kuartalan & simulasi 90 hari.',
  },
  {
    id: 'audit',
    title: 'Audit AI & Chat',
    desc: () => 'Kelompok 2 · Audit grounded, triage temuan, & tanya AI.',
  },
  {
    id: 'ai_tracer',
    title: 'AI Tracer & Temuan',
    desc: () => 'Kelompok 3 · Trace state_hash, review temuan SoD & aturan.',
  },
  {
    id: 'executive',
    title: 'Executive Dashboard',
    desc: (role) =>
      role === 'executive'
        ? 'Kelompok 3 · 6 chart snapshot finansial LOCKED (RO).'
        : 'Kelompok 3 · Lihat 6 chart snapshot periode terkunci.',
  },
  {
    id: 'rbac_requests',
    title: 'Delegasi RBAC',
    desc: () => 'Admin · Antrean perubahan role divisi (TTL 7 hari).',
  },
  {
    id: 'members',
    title: 'Anggota & Rotasi Kode',
    desc: () => 'Admin · Setujui anggota, atur role/scope, & rotasi kode.',
  },
  {
    id: 'operating_mode',
    title: 'Mode Operasi',
    desc: () => 'Admin · Soft-switch Lean, Growth, atau Enterprise.',
  },
]

const STATUS_LABELS = {
  verified: { text: 'Terverifikasi BE', cls: 'badge-success' },
  pending: { text: 'Menunggu Approval', cls: 'badge-warning' },
  endpoint_missing: { text: 'Menunggu Endpoint BE', cls: 'badge-info' },
  contract_mismatch: { text: 'Kontrak Join BE', cls: 'badge-warning' },
  unreachable: { text: 'BE Belum Aktif', cls: 'badge-error' },
  error: { text: 'Perlu Cek BE', cls: 'badge-error' },
}

export default function OverviewTab({
  session,
  operatingMode = '',
  health,
  dbHealth,
  aiStatus,
  loadingStatus,
  onRefreshStatus,
  onNavigate,
}) {
  const [showToken, setShowToken] = useState(false)
  const [copiedToken, setCopiedToken] = useState(false)

  const sessionMeta = STATUS_LABELS[session.backendStatus] ?? STATUS_LABELS.error
  const effectiveRole = getEffectiveRole(session)
  const activeMode = getOperatingMode(session, operatingMode)
  const roleLabel = getRoleDisplayLabel(session)
  const allowedActions = QUICK_ACTIONS.filter((item) =>
    canAccessNavItem(session, item.id, activeMode),
  )

  async function handleCopyToken() {
    if (!session.idToken) return
    try {
      await navigator.clipboard.writeText(session.idToken)
      setCopiedToken(true)
      window.setTimeout(() => setCopiedToken(false), 1800)
    } catch {
      setCopiedToken(false)
    }
  }

  return (
    <>
      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Backend API</span>
          <span className="kpi-value">
            {health?.ok ? 'Online' : 'Offline'}
          </span>
          <span className="kpi-meta">{API_BASE_URL}</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Supabase PostgreSQL</span>
          <span className="kpi-value">
            {dbHealth?.ok ? 'Terhubung' : health?.data?.db_connected ? 'Siap' : 'Belum Aktif'}
          </span>
          <span className="kpi-meta">Double-entry ledger & RLS</span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Gemini AI Auditor</span>
          <span className="kpi-value">
            {aiStatus?.data?.api_key_configured ? 'Siap' : 'Belum Diset'}
          </span>
          <span className="kpi-meta">
            {aiStatus?.data?.model || 'gemini-2.5-flash'} · rules{' '}
            {aiStatus?.data?.rules_version || '-'}
          </span>
        </div>

        <div className="kpi-card">
          <span className="kpi-label">Peran</span>
          <span className="kpi-value" style={{ fontSize: 16 }}>
            {roleLabel}
          </span>
          <span className="kpi-meta">
            <span className={`status-badge ${sessionMeta.cls}`} style={{ marginTop: 0 }}>
              {sessionMeta.text}
            </span>
          </span>
        </div>
      </div>

      <div className="grid-2">
        <section className="dash-card">
          <div className="dash-card-head">
            <div>
              <h2 className="dash-card-title">Aksi Cepat</h2>
            </div>
          </div>

          <div className="grid-2">
            {allowedActions.map((action) => (
              <button
                key={action.id}
                type="button"
                className="role-option"
                onClick={() => onNavigate(action.id)}
              >
                <span className="role-content">
                  <span className="role-label">{action.title}</span>
                  <span className="role-desc">{action.desc(effectiveRole)}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="dash-card">
          <div className="dash-card-head">
            <div>
              <h2 className="dash-card-title">Status Koneksi & Aturan AI</h2>
            </div>
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={onRefreshStatus}
              disabled={loadingStatus}
            >
              {loadingStatus ? 'Mengecek...' : 'Cek Ulang'}
            </button>
          </div>

          <div className="session-info" style={{ marginBottom: 0 }}>
            <div className="session-row">
              <span className="session-label">Environment BE</span>
              <span className="session-value">{health?.data?.env || '-'}</span>
            </div>
            <div className="session-row">
              <span className="session-label">Firebase Admin BE</span>
              <span className="session-value">
                {health?.data?.firebase_configured ? 'Terkonfigurasi' : 'Belum / Offline'}
              </span>
            </div>
            <div className="session-row">
              <span className="session-label">Resend Email</span>
              <span className="session-value">
                {aiStatus?.data?.email_configured ? 'Terkonfigurasi' : 'Belum / Offline'}
              </span>
            </div>
            <div className="session-row">
              <span className="session-label">AI Rules SHA-256</span>
              <span className="session-value">
                <code className="mono-chip">
                  {shortHash(aiStatus?.data?.rules_sha256, 16)}
                </code>
              </span>
            </div>
            <div className="session-row">
              <span className="session-label">Horizon Forecast</span>
              <span className="session-value">
                {aiStatus?.data?.forecast_horizon_days
                  ? `${aiStatus.data.forecast_horizon_days} hari`
                  : '-'}
              </span>
            </div>
            <div className="session-row">
              <span className="session-label">Ambang Anomali</span>
              <span className="session-value">
                {aiStatus?.data?.anomaly_threshold ?? '-'}
              </span>
            </div>
          </div>
        </section>
      </div>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Detail Sesi</h2>
          </div>
          {session.idToken && (
            <div className="table-actions">
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setShowToken((prev) => !prev)}
              >
                {showToken ? 'Sembunyikan Token' : 'Lihat Token'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCopyToken}
              >
                {copiedToken ? 'Disalin' : 'Salin Token'}
              </button>
            </div>
          )}
        </div>

        <div className="dash-form-row-4">
          <div>
            <div className="kpi-label">Nama</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {session.profile?.full_name || session.profile?.display_name || session.user?.displayName || '-'}
            </div>
          </div>
          <div>
            <div className="kpi-label">Email</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {session.user?.email || '-'}
            </div>
          </div>
          <div>
            <div className="kpi-label">Perusahaan</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {session.companyName || session.member?.company_id || '-'}
            </div>
          </div>
          <div>
            <div className="kpi-label">Role BE / Bergabung</div>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginTop: 2 }}>
              {roleLabel} · {formatDateID(session.member?.joined_at)}
            </div>
          </div>
        </div>

        {showToken && session.idToken && (
          <textarea
            className="token-textarea"
            readOnly
            value={session.idToken}
            aria-label="Firebase ID Token"
          />
        )}
      </section>
    </>
  )
}
