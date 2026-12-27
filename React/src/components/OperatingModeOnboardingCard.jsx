import { useState } from 'react'
import { switchOperatingMode } from '../services/apiService'
import { copyText } from '../utils/clipboard'
import { saveCompanyMode } from '../utils/rbac'

const MODE_OPTIONS = [
  {
    value: 'lean',
    badge: 'Default',
    title: 'UMKM (Lean)',
    subtitle: 'Cocok untuk usaha kecil & tim inti.',
    highlights: [
      'Modul inti: Kas/Bank, AR/AP, dan GL dasar',
      'Approval sederhana & preset role siap pakai',
      'AI Tracer basic (API Key platform, 1x audit / 7 hari)',
      'Aturan AI kustom nonaktif',
    ],
  },
  {
    value: 'growth',
    badge: 'Menengah',
    title: 'Growth (Menengah)',
    subtitle: 'Untuk bisnis berkembang dengan tim lintas fungsi.',
    highlights: [
      'Sub-ledger terpisah & pelacakan rekonsiliasi',
      'Delegasi perubahan role per divisi (TTL 7 hari)',
      'BYOK Gemini API Key & aturan AI kustom dasar',
      'Checklist tutup buku & tren QoQ dasar',
    ],
  },
  {
    value: 'enterprise',
    badge: 'Lengkap',
    title: 'Enterprise (Besar)',
    subtitle: 'Kontrol penuh & audit ketat untuk 12 divisi.',
    highlights: [
      '12 divisi SaaS aktif & Dual Approval ketat',
      'AI Financial Tracer penuh + lock-blocking STALE',
      'Close checklist 12 divisi & aturan AI per divisi',
      'Executive Dashboard (6 chart snapshot LOCKED)',
    ],
  },
]

export default function OperatingModeOnboardingCard({
  companyName,
  companyId,
  initialCode,
  idToken,
  onComplete,
}) {
  const [selectedMode, setSelectedMode] = useState('lean')
  const [copiedField, setCopiedField] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState('')

  async function handleCopy(field, value) {
    if (!value) return
    const ok = await copyText(value)
    setCopiedField(ok ? field : '')
    if (ok) {
      window.setTimeout(() => setCopiedField(''), 2000)
    }
  }

  async function handleSaveMode() {
    setError('')
    if (selectedMode === 'lean') {
      saveCompanyMode(companyId, 'lean')
      onComplete?.('lean')
      return
    }
    if (!idToken || !companyId || companyId === '-') {
      setError('Sesi pendaftaran tidak lengkap. Silakan lewati dan atur mode di menu Mode Operasi.')
      return
    }
    setIsSaving(true)
    const res = await switchOperatingMode({
      idToken,
      companyId,
      operatingMode: selectedMode,
      reason: 'Pemilihan jenis perusahaan saat onboarding owner',
    })
    setIsSaving(false)
    if (!res.ok) {
      setError(
        res.error ||
          'Gagal menyimpan jenis perusahaan. Anda dapat melewati langkah ini dan mengaturnya nanti di Pengaturan.',
      )
      return
    }
    const finalMode = res.data?.operating_mode || selectedMode
    saveCompanyMode(companyId, finalMode)
    onComplete?.(finalMode)
  }

  function handleSkip() {
    setError('')
    saveCompanyMode(companyId, 'lean')
    onComplete?.('lean')
  }

  const selectedLabel =
    MODE_OPTIONS.find((m) => m.value === selectedMode)?.title || 'UMKM (Lean)'

  return (
    <main className="page">
      <section
        className="auth-card"
        style={{ maxWidth: 640 }}
        aria-labelledby="onboarding-mode-title"
      >
        <div className="brand-header">
          <span className="brand-mark" aria-hidden="true">
            <img className="brand-logo" src="/aruna-logo.png" alt="" />
            aruna
          </span>
          <h1 id="onboarding-mode-title" className="auth-title role-title">
            Pilih Jenis Perusahaan
          </h1>
          <p className="auth-subtitle">
            Sesuaikan struktur modul dan ketatnya kontrol audit untuk{' '}
            <strong>{companyName}</strong>. Jenis perusahaan dapat diubah kapan
            saja melalui menu <strong>Mode Operasi</strong>.
          </p>
        </div>

        {/* Kode perusahaan tetap terlihat dan dapat disalin sesuai A.1.0.0.0.md */}
        <div className="session-info" style={{ marginBottom: 16 }}>
          <div className="session-row">
            <span className="session-label">ID Perusahaan</span>
            <span className="session-value code-inline-row">
              <code className="mono-chip">{companyId}</code>
              <button
                type="button"
                className="copy-mini-button"
                onClick={() => handleCopy('companyId', companyId)}
              >
                {copiedField === 'companyId' ? 'Disalin' : 'Salin'}
              </button>
            </span>
          </div>
          <div className="session-row">
            <span className="session-label">Kode Perusahaan</span>
            <span className="session-value code-inline-row">
              <code className="mono-chip">{initialCode}</code>
              <button
                type="button"
                className="copy-mini-button copy-mini-primary"
                onClick={() => handleCopy('initialCode', initialCode)}
              >
                {copiedField === 'initialCode' ? 'Disalin' : 'Salin'}
              </button>
            </span>
          </div>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <div
          className="role-list"
          role="radiogroup"
          aria-label="Pilihan jenis perusahaan"
          style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          {MODE_OPTIONS.map((opt) => {
            const active = selectedMode === opt.value
            return (
              <button
                key={opt.value}
                type="button"
                role="radio"
                aria-checked={active}
                className={`role-option ${active ? 'selected' : ''}`}
                style={{
                  alignItems: 'flex-start',
                  textAlign: 'left',
                  borderColor: active ? 'var(--primary)' : undefined,
                  backgroundColor: active ? '#f0f9ff' : undefined,
                  boxShadow: active ? '0 0 0 2px rgba(2, 132, 199, 0.16)' : undefined,
                }}
                onClick={() => {
                  setSelectedMode(opt.value)
                  setError('')
                }}
                disabled={isSaving}
              >
                <span className="role-content" style={{ width: '100%' }}>
                  <span
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <span className="role-label">{opt.title}</span>
                    <span className={`status-badge ${active ? 'badge-info' : 'badge-warning'}`} style={{ marginTop: 0 }}>
                      {opt.badge}
                    </span>
                  </span>
                  <span className="role-desc" style={{ display: 'block', marginTop: 2 }}>
                    {opt.subtitle}
                  </span>
                  <ul
                    style={{
                      margin: '8px 0 0 18px',
                      padding: 0,
                      fontSize: 12.5,
                      color: 'var(--text-secondary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 2,
                    }}
                  >
                    {opt.highlights.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </span>
              </button>
            )
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            marginTop: 18,
          }}
        >
          <button
            type="button"
            className="submit-button"
            onClick={handleSaveMode}
            disabled={isSaving}
          >
            {isSaving
              ? 'Menyimpan Jenis Perusahaan...'
              : `Simpan & Gunakan ${selectedLabel}`}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ width: '100%', padding: '10px 14px', justifyContent: 'center' }}
            onClick={handleSkip}
            disabled={isSaving}
          >
            Lewati / Skip (Gunakan UMKM / Lean)
          </button>
        </div>
      </section>
    </main>
  )
}
