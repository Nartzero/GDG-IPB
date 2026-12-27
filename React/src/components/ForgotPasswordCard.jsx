import { useState } from 'react'
import {
  normalizeAccessCode,
  normalizeCompanyName,
  resetForgotPassword,
  verifyForgotPasswordCompany,
} from '../services/apiService'

function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
        <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
        <line x1="2" y1="2" x2="22" y2="22" />
      </svg>
    )
  }

  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function ArrowLeftIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  )
}

export default function ForgotPasswordCard({
  accessType,
  initialCompanyName = '',
  initialCompanyCode = '',
  initialEmail = '',
  passwordRules = [],
  onBackToLogin,
  onResetSuccess,
}) {
  const [step, setStep] = useState('verify') // 'verify' | 'reset'
  const [companyName, setCompanyName] = useState(initialCompanyName)
  const [companyCode, setCompanyCode] = useState(initialCompanyCode)
  const [verifiedData, setVerifiedData] = useState(null)

  const [email, setEmail] = useState(initialEmail)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCode, setShowCode] = useState(true)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  const isOperator = accessType === 'operator'
  const roleLabel = isOperator ? 'Operator' : 'Pengguna'

  async function handleVerifyCompany(event) {
    event.preventDefault()
    setError('')

    if (normalizeCompanyName(companyName).length < 2) {
      setError('Nama perusahaan wajib diisi minimal 2 karakter.')
      return
    }
    if (normalizeAccessCode(companyCode).length < 4) {
      setError('Kode perusahaan wajib diisi.')
      return
    }

    setIsSubmitting(true)
    const res = await verifyForgotPasswordCompany({
      companyName,
      accessCode: companyCode,
    })
    setIsSubmitting(false)

    if (!res.ok || !res.data?.valid || !res.data?.reset_token) {
      setError(res.error || 'Nama perusahaan atau kode perusahaan tidak valid.')
      return
    }

    setVerifiedData({
      companyId: res.data.company_id,
      companyName: res.data.company_name || companyName.trim(),
      resetToken: res.data.reset_token,
      expiresAt: res.data.expires_at,
    })
    setStep('reset')
  }

  function handleChangeCompany() {
    setStep('verify')
    setVerifiedData(null)
    setNewPassword('')
    setConfirmPassword('')
    setError('')
  }

  async function handleResetSubmit(event) {
    event.preventDefault()
    setError('')

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email.trim())) {
      setError('Masukkan alamat email yang valid.')
      return
    }

    const failedRule = passwordRules.find((rule) => !rule.test(newPassword))
    if (failedRule) {
      setError(`Kata sandi baru belum memenuhi syarat: ${failedRule.label.toLowerCase()}.`)
      return
    }

    if (newPassword !== confirmPassword) {
      setError('Konfirmasi kata sandi baru tidak cocok.')
      return
    }

    setIsSubmitting(true)
    const res = await resetForgotPassword({
      resetToken: verifiedData?.resetToken || '',
      companyName: verifiedData?.companyName || companyName,
      accessCode: companyCode,
      email,
      newPassword,
    })
    setIsSubmitting(false)

    if (!res.ok) {
      if (res.status === 403 && /token/i.test(res.error || '')) {
        setStep('verify')
        setVerifiedData(null)
      }
      setError(res.error || 'Gagal memperbarui kata sandi.')
      return
    }

    onResetSuccess?.({
      email: email.trim().toLowerCase(),
      companyName: normalizeCompanyName(verifiedData?.companyName || companyName),
      companyCode: normalizeAccessCode(companyCode),
    })
  }

  return (
    <main className="page">
      <section className="auth-card" aria-labelledby="forgot-title">
        <div className="card-topbar">
          <button
            type="button"
            className="back-button"
            onClick={onBackToLogin}
            disabled={isSubmitting}
          >
            <ArrowLeftIcon />
            Kembali ke masuk
          </button>
          <span
            className={`role-pill ${
              isOperator ? 'role-pill-operator' : 'role-pill-user'
            }`}
          >
            {roleLabel}
          </span>
        </div>

        <div className="brand-header brand-header-compact">
          <span className="brand-mark" aria-hidden="true"><img className="brand-logo" src="/aruna-logo.png" alt="" /> aruna</span>
          <h1 id="forgot-title" className="auth-title role-title">
            Lupa Kata Sandi
          </h1>
          <p className="auth-subtitle">
            {step === 'verify'
              ? 'Masukkan nama perusahaan dan kode perusahaan terlebih dahulu untuk memverifikasi akses reset kata sandi.'
              : 'Perusahaan telah terkonfirmasi valid. Silakan perbarui kata sandi akun Anda.'}
          </p>
        </div>

        <div className="reset-steps" aria-label="Tahapan reset kata sandi">
          <div
            className={`reset-step-pill ${
              step === 'verify' ? 'active' : 'done'
            }`}
          >
            <span className="reset-step-num" aria-hidden="true">
              {step === 'reset' ? '✓' : '1'}
            </span>
            <span>Verifikasi Perusahaan</span>
          </div>
          <div
            className={`reset-step-pill ${step === 'reset' ? 'active' : ''}`}
          >
            <span className="reset-step-num" aria-hidden="true">
              2
            </span>
            <span>Perbarui Sandi</span>
          </div>
        </div>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        {step === 'verify' ? (
          <form className="auth-form" onSubmit={handleVerifyCompany} noValidate>
            <div className="field">
              <label className="field-label" htmlFor="fp-companyName">
                Nama Perusahaan
              </label>
              <input
                id="fp-companyName"
                name="companyName"
                type="text"
                className="field-input"
                placeholder="Contoh: PT Aruna Nusantara"
                autoComplete="organization"
                value={companyName}
                onChange={(e) => {
                  setCompanyName(e.target.value)
                  if (error) setError('')
                }}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fp-companyCode">
                Kode Perusahaan
              </label>
              <div className="password-wrapper">
                <input
                  id="fp-companyCode"
                  name="companyCode"
                  type={showCode ? 'text' : 'password'}
                  className="field-input field-input-password field-mono"
                  placeholder="Contoh: ARUNA-1A2B3C4D"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={companyCode}
                  onChange={(e) => {
                    setCompanyCode(e.target.value)
                    if (error) setError('')
                  }}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowCode((prev) => !prev)}
                  aria-label={
                    showCode
                      ? 'Sembunyikan kode perusahaan'
                      : 'Perlihatkan kode perusahaan'
                  }
                  aria-pressed={showCode}
                  disabled={isSubmitting}
                >
                  <EyeIcon visible={showCode} />
                </button>
              </div>
              <span className="field-hint">
                Operator maupun Pengguna wajib menggunakan nama dan kode
                perusahaan aktif yang terkonfirmasi server.
              </span>
            </div>

            <button
              type="submit"
              className="submit-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Memverifikasi...' : 'Verifikasi Perusahaan'}
            </button>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleResetSubmit} noValidate>
            <div className="alert alert-success" role="status" style={{ marginBottom: 0 }}>
              <div className="field-label-row">
                <span>
                  Perusahaan <strong>{verifiedData?.companyName}</strong> valid.
                </span>
                <button
                  type="button"
                  className="text-link-button"
                  onClick={handleChangeCompany}
                  disabled={isSubmitting}
                >
                  Ubah
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fp-email">
                Email Akun
              </label>
              <input
                id="fp-email"
                name="email"
                type="email"
                className="field-input"
                placeholder="nama@perusahaan.com"
                autoComplete="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fp-newPassword">
                Kata Sandi Baru
              </label>
              <div className="password-wrapper">
                <input
                  id="fp-newPassword"
                  name="newPassword"
                  type={showNewPassword ? 'text' : 'password'}
                  className="field-input field-input-password"
                  placeholder="Masukkan kata sandi baru"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    if (error) setError('')
                  }}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={
                    showNewPassword
                      ? 'Sembunyikan kata sandi baru'
                      : 'Perlihatkan kata sandi baru'
                  }
                  aria-pressed={showNewPassword}
                  disabled={isSubmitting}
                >
                  <EyeIcon visible={showNewPassword} />
                </button>
              </div>
              <ul className="password-rules" aria-live="polite">
                {passwordRules.map((rule) => {
                  const passed = rule.test(newPassword)
                  const hasInput = newPassword.length > 0
                  const statusClass = !hasInput
                    ? ''
                    : passed
                      ? 'rule-passed'
                      : 'rule-pending'
                  return (
                    <li
                      key={rule.id}
                      className={`password-rule ${statusClass}`}
                    >
                      {rule.label}
                    </li>
                  )
                })}
              </ul>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="fp-confirmPassword">
                Konfirmasi Kata Sandi Baru
              </label>
              <div className="password-wrapper">
                <input
                  id="fp-confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="field-input field-input-password"
                  placeholder="Ulangi kata sandi baru"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    if (error) setError('')
                  }}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Sembunyikan konfirmasi kata sandi baru'
                      : 'Perlihatkan konfirmasi kata sandi baru'
                  }
                  aria-pressed={showConfirmPassword}
                  disabled={isSubmitting}
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="submit-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Memperbarui...' : 'Perbarui Kata Sandi'}
            </button>
          </form>
        )}
      </section>
    </main>
  )
}
