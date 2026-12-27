import { useEffect, useRef, useState } from 'react'
import { createAccount, createPeriod } from '../../services/apiService'

/**
 * Lightweight modal for Admins to create a Fiscal Period or COA Account
 * directly when a reference picker is empty or missing an entry.
 */
export default function QuickMasterModal({ mode, idToken, onClose, onCreated }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialogRef = useRef(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!mode) return undefined
    window.dispatchEvent(new Event('aruna:layer-open'))
    const previousFocus = document.activeElement
    const dialog = dialogRef.current
    const focusable = () => Array.from(dialog?.querySelectorAll(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
    ) || [])
    focusable()[0]?.focus()
    function handleKey(event) {
      if (event.key === 'Escape') closeRef.current?.()
      if (event.key !== 'Tab') return
      const items = focusable()
      if (!items.length) return
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault()
        items.at(-1)?.focus()
      } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
        event.preventDefault()
        items[0]?.focus()
      }
    }
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('keydown', handleKey)
      previousFocus?.focus?.()
    }
  }, [mode])

  const [today] = useState(() => new Date().toISOString().slice(0, 10))
  const yearEnd = `${today.slice(0, 4)}-12-31`

  const [periodForm, setPeriodForm] = useState({
    name: `FY ${today.slice(0, 4)}`,
    start_date: `${today.slice(0, 4)}-01-01`,
    end_date: yearEnd,
    status: 'open',
  })

  const [accountForm, setAccountForm] = useState({
    code: '',
    name: '',
    account_type: 'asset',
    is_cash_account: false,
  })

  if (!mode) return null

  async function handleSubmitPeriod(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const res = await createPeriod({ idToken, payload: periodForm })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    onCreated?.('period', res.data)
    onClose?.()
  }

  async function handleSubmitAccount(e) {
    e.preventDefault()
    setError('')
    setBusy(true)
    const res = await createAccount({ idToken, payload: accountForm })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    onCreated?.('account', res.data)
    onClose?.()
  }

  return (
    <div ref={dialogRef} className="quick-modal-backdrop" role="dialog" aria-modal="true" aria-label={mode === 'period' ? 'Buat Periode Fiskal Baru' : 'Tambah Akun COA Baru'}>
      <div className="quick-modal-card">
        <div className="dash-card-head" style={{ marginBottom: 12 }}>
          <h3 className="dash-card-title" style={{ fontSize: 16 }}>
            {mode === 'period' ? 'Buat Periode Fiskal Baru' : 'Tambah Akun COA Baru'}
          </h3>
          <button type="button" className="btn btn-outline btn-sm" onClick={onClose}>
            Tutup
          </button>
        </div>

        {error && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 12 }}>
            {error}
          </div>
        )}

        {mode === 'period' ? (
          <form className="dash-form" onSubmit={handleSubmitPeriod}>
            <div className="field">
              <label className="field-label" htmlFor="qm-p-name">Nama Periode</label>
              <input
                id="qm-p-name"
                className="dash-input"
                placeholder="Mis. 2026-Q4 atau FY 2026"
                value={periodForm.name}
                onChange={(e) => setPeriodForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="dash-form-row">
              <div className="field">
                <label className="field-label" htmlFor="qm-p-start">Tanggal Mulai</label>
                <input
                  id="qm-p-start"
                  type="date"
                  className="dash-input"
                  value={periodForm.start_date}
                  onChange={(e) => setPeriodForm((p) => ({ ...p, start_date: e.target.value }))}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="qm-p-end">Tanggal Selesai</label>
                <input
                  id="qm-p-end"
                  type="date"
                  className="dash-input"
                  value={periodForm.end_date}
                  onChange={(e) => setPeriodForm((p) => ({ ...p, end_date: e.target.value }))}
                  required
                />
              </div>
            </div>
            <div className="table-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan Periode'}
              </button>
            </div>
          </form>
        ) : (
          <form className="dash-form" onSubmit={handleSubmitAccount}>
            <div className="dash-form-row">
              <div className="field">
                <label className="field-label" htmlFor="qm-a-code">Kode Akun</label>
                <input
                  id="qm-a-code"
                  className="dash-input field-mono"
                  placeholder="Mis. 1001"
                  value={accountForm.code}
                  onChange={(e) => setAccountForm((a) => ({ ...a, code: e.target.value }))}
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="qm-a-type">Tipe Akun</label>
                <select
                  id="qm-a-type"
                  className="dash-select"
                  value={accountForm.account_type}
                  onChange={(e) => setAccountForm((a) => ({ ...a, account_type: e.target.value }))}
                >
                  <option value="asset">Asset</option>
                  <option value="liability">Liability</option>
                  <option value="equity">Equity</option>
                  <option value="revenue">Revenue</option>
                  <option value="expense">Expense</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="qm-a-name">Nama Akun</label>
              <input
                id="qm-a-name"
                className="dash-input"
                placeholder="Mis. Kas Utama / Pendapatan Jasa"
                value={accountForm.name}
                onChange={(e) => setAccountForm((a) => ({ ...a, name: e.target.value }))}
                required
              />
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={accountForm.is_cash_account}
                onChange={(e) => setAccountForm((a) => ({ ...a, is_cash_account: e.target.checked }))}
              />
              Akun Kas / Bank
            </label>
            <div className="table-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Menyimpan...' : 'Simpan Akun'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
