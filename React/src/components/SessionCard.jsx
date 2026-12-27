import { displayLabel } from '../utils/displayLabel'
import { useState } from 'react'
import { API_BASE_URL } from '../services/apiService'

const ACCESS_LABELS = {
  operator: 'Operator',
  pengguna: 'Pengguna',
}

const BACKEND_STATUS_META = {
  verified: { label: 'Terverifikasi Backend', tone: 'badge-success' },
  pending: { label: 'Menunggu Persetujuan Admin', tone: 'badge-warning' },
  endpoint_missing: {
    label: 'Menunggu Endpoint BE',
    tone: 'badge-info',
  },
  contract_mismatch: {
    label: 'Kontrak Join BE Perlu Diperbarui',
    tone: 'badge-warning',
  },
  unreachable: { label: 'Backend Belum Aktif', tone: 'badge-error' },
  error: { label: 'Verifikasi BE Gagal', tone: 'badge-error' },
}

export default function SessionCard({ session, isLoggingOut, onLogout }) {
  const [showToken, setShowToken] = useState(false)
  const [copiedToken, setCopiedToken] = useState(false)

  const displayName =
    session.profile?.full_name || session.user?.displayName || '-'
  const accessLabel = ACCESS_LABELS[session.accessType] ?? 'Tidak diketahui'
  const statusMeta =
    BACKEND_STATUS_META[session.backendStatus] ?? BACKEND_STATUS_META.error
  const maskedCode = session.companyCode
    ? `${session.companyCode.slice(0, 6)}${'•'.repeat(
        Math.max(0, session.companyCode.length - 6),
      )}`
    : '-'

  async function handleCopyToken() {
    if (!session.idToken) return
    try {
      await navigator.clipboard.writeText(session.idToken)
      setCopiedToken(true)
      window.setTimeout(() => setCopiedToken(false), 2000)
    } catch {
      setCopiedToken(false)
    }
  }

  return (
    <main className="page">
      <section className="auth-card" aria-labelledby="session-title">
        <div className="brand-header">
          <span className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src="/aruna-logo.png" alt="" />
            aruna
          </span>
          <h1 id="session-title" className="auth-title role-title">
            Masuk Berhasil
          </h1>
          <span className={`status-badge ${statusMeta.tone}`}>
            {statusMeta.label}
          </span>
        </div>

        {session.backendMessage && (
          <p className="alert alert-info" role="status">
            {session.backendMessage}
          </p>
        )}

        <div className="session-info">
          <div className="session-row">
            <span className="session-label">Opsi Akses</span>
            <span className="session-value">{accessLabel}</span>
          </div>
          <div className="session-row">
            <span className="session-label">Nama</span>
            <span className="session-value">{displayName}</span>
          </div>
          <div className="session-row">
            <span className="session-label">Email</span>
            <span className="session-value">{session.user?.email ?? '-'}</span>
          </div>
          {session.accessType === 'operator' && (
            <div className="session-row">
              <span className="session-label">Nama Perusahaan</span>
              <span className="session-value">
                {session.companyName || '-'}
              </span>
            </div>
          )}
          <div className="session-row">
            <span className="session-label">Kode Perusahaan</span>
            <span className="session-value">
              <code className="mono-chip">{maskedCode}</code>
            </span>
          </div>
          {session.member?.company_id && (
            <div className="session-row">
              <span className="session-label">ID Perusahaan</span>
              <span className="session-value">
                <code className="mono-chip">{session.member.company_id}</code>
              </span>
            </div>
          )}
          {session.member?.role && (
            <div className="session-row">
              <span className="session-label">Peran BE</span>
              <span className="session-value">{displayLabel(session.member.role)}</span>
            </div>
          )}
          {session.member?.status && (
            <div className="session-row">
              <span className="session-label">Status Anggota</span>
              <span className="session-value">{session.member.status}</span>
            </div>
          )}
          <div className="session-row">
            <span className="session-label">Endpoint BE</span>
            <span className="session-value">
              <code className="mono-chip">{API_BASE_URL}</code>
            </span>
          </div>
        </div>

        {session.idToken && (
          <div className="token-box">
            <div className="token-header">
              <span className="session-label">Firebase ID Token</span>
              <div className="token-actions">
                <button
                  type="button"
                  className="copy-mini-button"
                  onClick={() => setShowToken((prev) => !prev)}
                >
                  {showToken ? 'Sembunyikan' : 'Lihat'}
                </button>
                <button
                  type="button"
                  className="copy-mini-button copy-mini-primary"
                  onClick={handleCopyToken}
                >
                  {copiedToken ? 'Disalin' : 'Salin'}
                </button>
              </div>
            </div>
            {showToken && (
              <textarea
                className="token-textarea"
                readOnly
                value={session.idToken}
                aria-label="Firebase ID Token"
              />
            )}
          </div>
        )}

        <p className="session-note">
          Tampilan sementara untuk pengujian autentikasi dan integrasi awal
          backend Golang.
        </p>

        <button
          type="button"
          className="submit-button"
          onClick={onLogout}
          disabled={isLoggingOut}
        >
          {isLoggingOut ? 'Memproses...' : 'Keluar'}
        </button>
      </section>
    </main>
  )
}
