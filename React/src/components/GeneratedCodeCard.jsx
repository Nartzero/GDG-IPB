import { useState } from 'react'
import { copyText } from '../utils/clipboard'

export default function GeneratedCodeCard({
  companyName,
  companyId,
  initialCode,
  codeExpiresAt,
  email,
  onContinueToLogin,
}) {
  const [copiedField, setCopiedField] = useState('')

  async function handleCopy(field, value) {
    if (!value) return
    const ok = await copyText(value)
    if (ok) {
      setCopiedField(field)
      window.setTimeout(() => setCopiedField(''), 2000)
    } else {
      setCopiedField(`failed-${field}`)
      window.setTimeout(() => setCopiedField(''), 2500)
    }
  }

  const formattedExpiry = codeExpiresAt
    ? new Date(codeExpiresAt).toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '-'

  return (
    <main className="page">
      <section className="auth-card" aria-labelledby="generated-title">
        <div className="brand-header">
          <span className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src="/aruna-logo.png" alt="" />
            aruna
          </span>
          <h1 id="generated-title" className="auth-title role-title">
            Perusahaan Berhasil Dibuat
          </h1>
          <p className="auth-subtitle">
            Simpan kode perusahaan ini sekarang. Server hanya menyimpan versi
            terenkripsi (hash) sehingga kode awal tidak bisa ditampilkan ulang.
          </p>
        </div>

        <div className="alert alert-warning" role="note">
          Bagikan <strong>Kode Perusahaan</strong> hanya kepada anggota yang
          berwenang. Kode akan dirotasi secara berkala oleh backend.
        </div>

        <div className="session-info">
          <div className="session-row">
            <span className="session-label">Nama Perusahaan</span>
            <span className="session-value">{companyName}</span>
          </div>
          <div className="session-row">
            <span className="session-label">Email Operator</span>
            <span className="session-value">{email}</span>
          </div>
          <div className="session-row">
            <span className="session-label">ID Perusahaan</span>
            <span className="session-value code-inline-row">
              <code className="mono-chip">{companyId}</code>
              <button
                type="button"
                className="copy-mini-button"
                onClick={() => handleCopy('companyId', companyId)}
              >
                {copiedField === 'companyId'
                  ? 'Disalin'
                  : copiedField === 'failed-companyId'
                    ? 'Gagal'
                    : 'Salin'}
              </button>
            </span>
          </div>
          <div className="session-row session-row-stack">
            <span className="session-label">Kode Perusahaan (Backend)</span>
            <div className="code-highlight-box">
              <code className="code-highlight">{initialCode}</code>
              <button
                type="button"
                className="copy-mini-button copy-mini-primary"
                onClick={() => handleCopy('initialCode', initialCode)}
              >
                {copiedField === 'initialCode'
                  ? 'Disalin'
                  : copiedField === 'failed-initialCode'
                    ? 'Gagal'
                    : 'Salin'}
              </button>
            </div>
          </div>
          <div className="session-row">
            <span className="session-label">Berlaku Hingga</span>
            <span className="session-value">{formattedExpiry}</span>
          </div>
        </div>

        <button
          type="button"
          className="submit-button"
          onClick={onContinueToLogin}
        >
          Lanjut Pilih Jenis Perusahaan
        </button>
      </section>
    </main>
  )
}
