import { useEffect, useState } from 'react'
import {
  loginAccount,
  mapAuthError,
  registerAccount,
} from '../services/authService'
import '../App.css'

const INITIAL_FORM = {
  fullName: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'user',
  inviteCode: '',
}

const PASSWORD_RULES = [
  { id: 'length', label: 'Minimal 6 karakter', test: (value) => value.length >= 6 },
  { id: 'upper', label: 'Harus ada huruf besar', test: (value) => /[A-Z]/.test(value) },
  { id: 'number', label: 'Harus ada nomor', test: (value) => /[0-9]/.test(value) },
  {
    id: 'symbol',
    label: 'Harus ada simbol',
    test: (value) => /[^A-Za-z0-9]/.test(value),
  },
]

function validateForm(mode, form) {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

  if (mode === 'register' && form.fullName.trim().length < 2) {
    return 'Nama lengkap wajib diisi minimal 2 karakter.'
  }

  if (!emailRegex.test(form.email.trim())) {
    return 'Masukkan alamat email yang valid.'
  }

  if (mode === 'login') {
    if (form.password.length < 6) {
      return 'Kata sandi minimal 6 karakter.'
    }
    return ''
  }

  const failedRule = PASSWORD_RULES.find((rule) => !rule.test(form.password))
  if (failedRule) {
    return `Kata sandi belum memenuhi syarat: ${failedRule.label.toLowerCase()}.`
  }

  if (form.role !== 'user' && form.role !== 'super_admin') {
    return 'Pilih jenis akun yang valid.'
  }

  if (form.role === 'super_admin' && form.inviteCode.trim().length === 0) {
    return 'Kode undangan wajib diisi untuk akun Super Admin.'
  }

  if (form.password !== form.confirmPassword) {
    return 'Konfirmasi kata sandi tidak cocok.'
  }

  return ''
}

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

export default function AuthPage({
  initialNotice = '',
  onAuthenticated,
  onRegisterStateChange,
}) {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState(INITIAL_FORM)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(initialNotice)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  useEffect(() => {
    document.title = mode === 'login' ? 'Masuk' : 'Daftar'
  }, [mode])

  function handleChange(event) {
    const { name, value } = event.target
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'role' && value !== 'super_admin' ? { inviteCode: '' } : {}),
    }))
    if (error) setError('')
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
    setNotice('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setForm((prev) => ({
      ...INITIAL_FORM,
      email: prev.email,
    }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const validationError = validateForm(mode, form)
    if (validationError) {
      setError(validationError)
      return
    }

    setIsSubmitting(true)

    try {
      if (mode === 'register') {
        onRegisterStateChange?.(true)
        await registerAccount({
          fullName: form.fullName,
          email: form.email,
          password: form.password,
          role: form.role,
          inviteCode: form.inviteCode,
        })
        setMode('login')
        setForm({
          ...INITIAL_FORM,
          email: form.email.trim().toLowerCase(),
        })
        setShowPassword(false)
        setShowConfirmPassword(false)
        setNotice('Akun berhasil dibuat. Silakan masuk kembali.')
      } else {
        const result = await loginAccount({
          email: form.email,
          password: form.password,
        })
        onAuthenticated?.({
          user: result.user,
          profile: result.profile,
          idToken: result.idToken,
        })
        setForm(INITIAL_FORM)
      }
    } catch (err) {
      setError(mapAuthError(err, { role: form.role }))
    } finally {
      onRegisterStateChange?.(false)
      setIsSubmitting(false)
    }
  }

  const isLogin = mode === 'login'

  return (
    <main className="page">
      <section className="auth-card" aria-labelledby="auth-title">
        <h1 id="auth-title" className="auth-title">
          {isLogin ? 'Masuk' : 'Daftar'}
        </h1>

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        {notice && (
          <p className="alert alert-success" role="status">
            {notice}
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          {!isLogin && (
            <div className="field">
              <label className="sr-only" htmlFor="fullName">
                Nama lengkap
              </label>
              <input
                id="fullName"
                name="fullName"
                type="text"
                className="field-input"
                placeholder="Nama lengkap"
                autoComplete="name"
                value={form.fullName}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
            </div>
          )}

          <div className="field">
            <label className="sr-only" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              className="field-input"
              placeholder="Email"
              autoComplete="email"
              value={form.email}
              onChange={handleChange}
              disabled={isSubmitting}
              required
            />
          </div>

          {!isLogin && (
            <div className="field">
              <label className="sr-only" htmlFor="role">
                Jenis akun
              </label>
              <select
                id="role"
                name="role"
                className="field-select"
                value={form.role}
                onChange={handleChange}
                disabled={isSubmitting}
                aria-label="Jenis akun"
              >
                <option value="user">User</option>
                <option value="super_admin">Super Admin</option>
              </select>
            </div>
          )}

          {!isLogin && form.role === 'super_admin' && (
            <div className="field">
              <label className="sr-only" htmlFor="inviteCode">
                Kode undangan
              </label>
              <input
                id="inviteCode"
                name="inviteCode"
                type="text"
                className="field-input"
                placeholder="Kode undangan Super Admin"
                autoComplete="off"
                value={form.inviteCode}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
            </div>
          )}

          <div className="field">
            <label className="sr-only" htmlFor="password">
              Kata sandi
            </label>
            <div className="password-wrapper">
              <input
                id="password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="field-input field-input-password"
                placeholder="Kata sandi"
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={form.password}
                onChange={handleChange}
                disabled={isSubmitting}
                required
              />
              <button
                type="button"
                className="password-toggle"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={
                  showPassword ? 'Sembunyikan kata sandi' : 'Perlihatkan kata sandi'
                }
                aria-pressed={showPassword}
                disabled={isSubmitting}
              >
                <EyeIcon visible={showPassword} />
              </button>
            </div>
            {!isLogin && (
              <ul className="password-rules" aria-live="polite">
                {PASSWORD_RULES.map((rule) => {
                  const passed = rule.test(form.password)
                  const hasInput = form.password.length > 0
                  const statusClass = !hasInput
                    ? ''
                    : passed
                      ? 'rule-passed'
                      : 'rule-pending'

                  return (
                    <li key={rule.id} className={`password-rule ${statusClass}`}>
                      {rule.label}
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {!isLogin && (
            <div className="field">
              <label className="sr-only" htmlFor="confirmPassword">
                Konfirmasi kata sandi
              </label>
              <div className="password-wrapper">
                <input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  className="field-input field-input-password"
                  placeholder="Konfirmasi kata sandi"
                  autoComplete="new-password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={
                    showConfirmPassword
                      ? 'Sembunyikan konfirmasi kata sandi'
                      : 'Perlihatkan konfirmasi kata sandi'
                  }
                  aria-pressed={showConfirmPassword}
                  disabled={isSubmitting}
                >
                  <EyeIcon visible={showConfirmPassword} />
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            className="submit-button"
            disabled={isSubmitting}
          >
            {isSubmitting
              ? 'Memproses...'
              : isLogin
                ? 'Masuk'
                : 'Daftar'}
          </button>
        </form>

        <p className="auth-switch">
          {isLogin ? 'Belum punya akun?' : 'Sudah punya akun?'}
          <button
            type="button"
            className="switch-button"
            onClick={() => switchMode(isLogin ? 'register' : 'login')}
            disabled={isSubmitting}
          >
            {isLogin ? 'Daftar' : 'Masuk'}
          </button>
        </p>
      </section>
    </main>
  )
}
