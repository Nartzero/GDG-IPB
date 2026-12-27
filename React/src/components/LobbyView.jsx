import { useState } from 'react'
import { joinCompanyByCode, normalizeAccessCode } from '../services/apiService'
import { refreshCurrentIdToken } from '../services/authService'
import { copyText } from '../utils/clipboard'
import { getMemberStatus } from '../utils/rbac'

export default function LobbyView({
  session,
  isLoggingOut,
  onLogout,
  onSessionConfirmed,
}) {
  const [checking, setChecking] = useState(false)
  const [notice, setNotice] = useState(session.backendMessage || '')
  const [error, setError] = useState('')
  const [copiedEmail, setCopiedEmail] = useState(false)

  const status = getMemberStatus(session)
  const isRevoked = status === 'revoked'
  const displayName =
    session.profile?.display_name ||
    session.profile?.full_name ||
    session.user?.displayName ||
    session.user?.email ||
    'Pengguna'
  const email = session.user?.email || session.member?.email || '-'
  const maskedCode = session.companyCode
    ? `${session.companyCode.slice(0, 6)}${'•'.repeat(
        Math.max(0, session.companyCode.length - 6),
      )}`
    : '-'

  async function handleCopyEmail() {
    if (!email || email === '-') return
    const ok = await copyText(email)
    setCopiedEmail(ok)
    if (ok) {
      window.setTimeout(() => setCopiedEmail(false), 1800)
    }
  }

  async function handleCheckStatus() {
    const cleanCode = normalizeAccessCode(session.companyCode)
    if (!cleanCode) {
      setError('Kode perusahaan tidak tersedia di sesi ini. Silakan keluar dan masuk kembali.')
      return
    }

    setChecking(true)
    setError('')
    setNotice('')

    try {
      const refreshed = await refreshCurrentIdToken()
      const res = await joinCompanyByCode({
        idToken: refreshed.idToken,
        accessCode: cleanCode,
      })

      if (!res.ok) {
        setError(res.error || 'Gagal memeriksa status konfirmasi dari backend.')
        return
      }

      const nextMember = res.data ?? null
      if (nextMember?.status === 'active') {
        onSessionConfirmed?.({
          ...session,
          user: refreshed.user,
          profile: refreshed.profile || session.profile,
          idToken: refreshed.idToken,
          member: nextMember,
          backendStatus: 'verified',
          backendMessage: '',
        })
        return
      }

      if (nextMember?.status === 'revoked') {
        onSessionConfirmed?.({
          ...session,
          user: refreshed.user,
          profile: refreshed.profile || session.profile,
          idToken: refreshed.idToken,
          member: nextMember,
          backendStatus: 'revoked',
          backendMessage: 'Akses akun Anda telah dicabut oleh Admin/Operator.',
        })
        setError('Akses akun Anda telah dicabut oleh Admin/Operator.')
        return
      }

      setNotice(
        'Akun Anda masih menunggu konfirmasi Admin/Operator. Anda tetap berada di Menu Lobi hingga disetujui.',
      )
    } catch (err) {
      setError(err?.message || 'Gagal memeriksa status akun.')
    } finally {
      setChecking(false)
    }
  }

  return (
    <main className="page">
      <section className="auth-card lobby-card" aria-labelledby="lobby-title">
        <div className="brand-header brand-header-compact">
          <span className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src="/aruna-logo.png" alt="" />
            aruna · Menu Lobi
          </span>
          <h1 id="lobby-title" className="auth-title role-title">
            {isRevoked ? 'Akses Akun Dicabut' : 'Menunggu Konfirmasi Admin'}
          </h1>
          <p className="auth-subtitle">
            {isRevoked
              ? 'Akses Anda telah dicabut oleh Admin.'
              : 'Akun Anda sedang menunggu persetujuan Admin.'}
          </p>
          <span
            className={`status-badge ${isRevoked ? 'badge-error' : 'badge-warning'}`}
          >
            {isRevoked ? 'Dicabut (Revoked)' : 'Belum Dikonfirmasi (Pending)'}
          </span>
        </div>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        {!error && notice && (
          <p className={`alert ${isRevoked ? 'alert-error' : 'alert-info'}`} role="status">
            {notice}
          </p>
        )}

        <div className="session-info">
          <div className="session-row">
            <span className="session-label">Nama</span>
            <span className="session-value">{displayName}</span>
          </div>
          <div className="session-row">
            <span className="session-label">Email</span>
            <span className="session-value code-inline-row">
              <code className="mono-chip">{email}</code>
              {email !== '-' && (
                <button
                  type="button"
                  className="copy-mini-button"
                  onClick={handleCopyEmail}
                >
                  {copiedEmail ? 'Disalin' : 'Salin'}
                </button>
              )}
            </span>
          </div>
          <div className="session-row">
            <span className="session-label">Status Akun</span>
            <span className="session-value">{status}</span>
          </div>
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
          {session.member?.user_code && (
            <div className="session-row">
              <span className="session-label">Kode Pengguna</span>
              <span className="session-value">
                <code className="mono-chip">{session.member.user_code}</code>
              </span>
            </div>
          )}
        </div>

        {!isRevoked && (
          <ol className="lobby-steps">
            <li>
              Bagikan alamat email Anda (<strong>{email}</strong>) kepada
              Operator/Admin perusahaan.
            </li>
            <li>
              Operator/Admin akan menyetujui akun Anda melalui menu{' '}
              <strong>Anggota & Kode</strong> sekaligus menentukan peran
              (Supervisor / Staff) dan scope operasional.
            </li>
            <li>
              Klik tombol <strong>Cek Status Konfirmasi</strong> di bawah untuk
              membuka dashboard sesuai hak akses Anda.
            </li>
          </ol>
        )}

        <div className="lobby-actions">
          {!isRevoked && (
            <button
              type="button"
              className="submit-button"
              style={{ marginTop: 0 }}
              onClick={handleCheckStatus}
              disabled={checking || isLoggingOut}
            >
              {checking ? 'Memeriksa status...' : 'Cek Status Konfirmasi'}
            </button>
          )}
          <button
            type="button"
            className="danger-button"
            onClick={onLogout}
            disabled={isLoggingOut || checking}
          >
            {isLoggingOut ? 'Memproses...' : 'Keluar'}
          </button>
        </div>
      </section>
    </main>
  )
}
