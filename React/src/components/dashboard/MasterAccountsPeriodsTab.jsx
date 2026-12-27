import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createAccount,
  createPeriod,
  listAccounts,
  listPeriods,
} from '../../services/apiService'
import { formatDateID } from '../../utils/money'
import { getEffectiveRole } from '../../utils/rbac'

const ACCOUNT_TYPES = [
  { value: 'asset', label: 'Asset (Harta)' },
  { value: 'liability', label: 'Liability (Utang)' },
  { value: 'equity', label: 'Equity (Modal)' },
  { value: 'revenue', label: 'Revenue (Pendapatan)' },
  { value: 'expense', label: 'Expense (Beban)' },
]

const STANDARD_COA = [
  { code: '1001', name: 'Kas Utama', account_type: 'asset', is_cash_account: true },
  { code: '1002', name: 'Bank Operasional', account_type: 'asset', is_cash_account: true },
  { code: '1101', name: 'Piutang Usaha', account_type: 'asset', is_cash_account: false },
  { code: '1201', name: 'Aset Tetap', account_type: 'asset', is_cash_account: false },
  { code: '1202', name: 'Akumulasi Penyusutan Aset Tetap', account_type: 'asset', is_cash_account: false },
  { code: '2001', name: 'Utang Usaha', account_type: 'liability', is_cash_account: false },
  { code: '2101', name: 'Utang Pajak', account_type: 'liability', is_cash_account: false },
  { code: '3001', name: 'Modal Disetor', account_type: 'equity', is_cash_account: false },
  { code: '4001', name: 'Pendapatan Usaha', account_type: 'revenue', is_cash_account: false },
  { code: '5001', name: 'Beban Operasional', account_type: 'expense', is_cash_account: false },
  { code: '5101', name: 'Beban Penyusutan', account_type: 'expense', is_cash_account: false },
]

export default function MasterAccountsPeriodsTab({ idToken, session }) {
  const isAdmin = getEffectiveRole(session) === 'admin'
  const [subtab, setSubtab] = useState('accounts')

  const [accounts, setAccounts] = useState([])
  const [periods, setPeriods] = useState([])
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [showForm, setShowForm] = useState(false)

  const [accountForm, setAccountForm] = useState({
    code: '',
    name: '',
    account_type: 'asset',
    is_cash_account: false,
  })

  const [periodForm, setPeriodForm] = useState(() => {
    const year = new Date().getFullYear()
    return {
      name: `FY ${year}`,
      start_date: `${year}-01-01`,
      end_date: `${year}-12-31`,
      status: 'open',
    }
  })

  const loadData = useCallback(async () => {
    if (!idToken) return
    setLoading(true)
    setError('')
    const [acctRes, periodRes] = await Promise.all([
      listAccounts({ idToken, isActive: false }),
      listPeriods({ idToken }),
    ])
    setLoading(false)
    if (!acctRes.ok) setError(acctRes.error)
    else setAccounts(Array.isArray(acctRes.data) ? acctRes.data : [])

    if (!periodRes.ok && acctRes.ok) setError(periodRes.error)
    else if (periodRes.ok) setPeriods(Array.isArray(periodRes.data) ? periodRes.data : [])
  }, [idToken])

  useEffect(() => {
    const tid = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(tid)
  }, [loadData])

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return accounts.filter((a) => {
      if (typeFilter && a.account_type !== typeFilter) return false
      if (!q) return true
      return (
        String(a.code).toLowerCase().includes(q) ||
        String(a.name).toLowerCase().includes(q)
      )
    })
  }, [accounts, searchQuery, typeFilter])

  async function handleCreateAccount(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    const res = await createAccount({
      idToken,
      payload: {
        code: accountForm.code.trim(),
        name: accountForm.name.trim(),
        account_type: accountForm.account_type,
        is_cash_account: accountForm.is_cash_account,
      },
    })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    setNotice(`Akun COA ${accountForm.code.trim()} - ${accountForm.name.trim()} berhasil ditambahkan.`)
    setAccountForm({ code: '', name: '', account_type: 'asset', is_cash_account: false })
    setShowForm(false)
    await loadData()
  }

  async function handleSeedStandardCOA() {
    setError('')
    setNotice('')
    const existingCodes = new Set(accounts.map((a) => String(a.code).trim()))
    const missing = STANDARD_COA.filter((item) => !existingCodes.has(item.code))
    if (missing.length === 0) {
      setNotice('Semua akun COA standar sudah tersedia.')
      return
    }
    setBusy(true)
    let createdCount = 0
    for (const item of missing) {
      const res = await createAccount({ idToken, payload: item })
      if (res.ok) createdCount += 1
    }
    setBusy(false)
    setNotice(`${createdCount} akun COA standar berhasil ditambahkan.`)
    await loadData()
  }

  async function handleCreatePeriod(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    setBusy(true)
    const res = await createPeriod({
      idToken,
      payload: {
        name: periodForm.name.trim(),
        start_date: periodForm.start_date,
        end_date: periodForm.end_date,
        status: periodForm.status,
      },
    })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    setNotice(`Periode fiskal ${periodForm.name.trim()} berhasil dibuat.`)
    setShowForm(false)
    await loadData()
  }

  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <div>
          <h2 className="dash-card-title">Bagan Akun (COA) &amp; Periode Fiskal</h2>
          <p className="dash-card-desc">
            Kelola akun buku besar dan periode fiskal yang digunakan pada Jurnal &amp; Sub-Ledger.
          </p>
        </div>
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadData}
            disabled={loading || busy}
          >
            {loading ? 'Memuat...' : 'Muat Ulang'}
          </button>
          {isAdmin && subtab === 'accounts' && (
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleSeedStandardCOA}
              disabled={busy}
            >
              Seed COA Standar
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm((prev) => !prev)}
            >
              {showForm
                ? 'Tutup Form'
                : subtab === 'accounts'
                  ? '+ Tambah Akun COA'
                  : '+ Buat Periode'}
            </button>
          )}
        </div>
      </div>

      <div className="subtabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={subtab === 'accounts'}
          className={`subtab ${subtab === 'accounts' ? 'active' : ''}`}
          onClick={() => {
            setSubtab('accounts')
            setShowForm(false)
            setError('')
            setNotice('')
          }}
        >
          Bagan Akun (COA) ({accounts.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subtab === 'periods'}
          className={`subtab ${subtab === 'periods' ? 'active' : ''}`}
          onClick={() => {
            setSubtab('periods')
            setShowForm(false)
            setError('')
            setNotice('')
          }}
        >
          Periode Fiskal ({periods.length})
        </button>
      </div>

      {!isAdmin && (
        <div className="rbac-banner rbac-banner-subtle">
          Mode baca: hanya <strong>Admin</strong> yang dapat menambah akun COA atau membuat periode fiskal baru.
        </div>
      )}

      {error && (
        <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success" role="status" style={{ marginBottom: 0 }}>
          {notice}
        </div>
      )}

      {showForm && isAdmin && subtab === 'accounts' && (
        <form className="dash-form" onSubmit={handleCreateAccount}>
          <div className="dash-form-row-3">
            <div className="field">
              <label className="field-label" htmlFor="coa-code">Kode Akun</label>
              <input
                id="coa-code"
                className="dash-input field-mono"
                placeholder="Mis. 1001"
                value={accountForm.code}
                onChange={(e) => setAccountForm((p) => ({ ...p, code: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="coa-name">Nama Akun</label>
              <input
                id="coa-name"
                className="dash-input"
                placeholder="Mis. Kas Utama"
                value={accountForm.name}
                onChange={(e) => setAccountForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="coa-type">Tipe Akun</label>
              <select
                id="coa-type"
                className="dash-select"
                value={accountForm.account_type}
                onChange={(e) => setAccountForm((p) => ({ ...p, account_type: e.target.value }))}
              >
                {ACCOUNT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input
                type="checkbox"
                checked={accountForm.is_cash_account}
                onChange={(e) => setAccountForm((p) => ({ ...p, is_cash_account: e.target.checked }))}
              />
              Akun Kas / Bank (termasuk dalam laporan arus kas)
            </label>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Akun COA'}
            </button>
          </div>
        </form>
      )}

      {showForm && isAdmin && subtab === 'periods' && (
        <form className="dash-form" onSubmit={handleCreatePeriod}>
          <div className="dash-form-row-4">
            <div className="field">
              <label className="field-label" htmlFor="per-name">Nama Periode</label>
              <input
                id="per-name"
                className="dash-input"
                placeholder="Mis. FY 2026 atau 2026-Q4"
                value={periodForm.name}
                onChange={(e) => setPeriodForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="per-start">Tanggal Mulai</label>
              <input
                id="per-start"
                type="date"
                className="dash-input"
                value={periodForm.start_date}
                onChange={(e) => setPeriodForm((p) => ({ ...p, start_date: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="per-end">Tanggal Selesai</label>
              <input
                id="per-end"
                type="date"
                className="dash-input"
                value={periodForm.end_date}
                onChange={(e) => setPeriodForm((p) => ({ ...p, end_date: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="per-status">Status</label>
              <select
                id="per-status"
                className="dash-select"
                value={periodForm.status}
                onChange={(e) => setPeriodForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="open">Open</option>
                <option value="locked">Locked</option>
              </select>
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Menyimpan...' : 'Simpan Periode Fiskal'}
            </button>
          </div>
        </form>
      )}

      {subtab === 'accounts' && (
        <>
          <div className="dash-form-row" style={{ marginBottom: 4 }}>
            <input
              className="dash-input"
              placeholder="Cari kode atau nama akun COA..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <select
              className="dash-select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="">Semua Tipe Akun</option>
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {filteredAccounts.length === 0 ? (
            <div className="empty-state">
              {loading
                ? 'Memuat daftar COA...'
                : 'Belum ada akun COA. Klik "Seed COA Standar" atau "+ Tambah Akun COA".'}
            </div>
          ) : (
            <div className="table-wrap">
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Akun</th>
                    <th>Tipe</th>
                    <th>Kas / Bank</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAccounts.map((a) => (
                    <tr key={a.id}>
                      <td>
                        <code className="mono-chip">{a.code}</code>
                      </td>
                      <td>{a.name}</td>
                      <td>
                        <span className="status-badge badge-info" style={{ marginTop: 0 }}>
                          {displayLabel(a.account_type)}
                        </span>
                      </td>
                      <td>{a.is_cash_account ? 'Ya' : '-'}</td>
                      <td>
                        <span
                          className={`status-badge ${a.is_active ? 'badge-success' : 'badge-error'}`}
                          style={{ marginTop: 0 }}
                        >
                          {a.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {subtab === 'periods' && (
        periods.length === 0 ? (
          <div className="empty-state">
            {loading
              ? 'Memuat daftar periode fiskal...'
              : 'Belum ada periode fiskal. Klik "+ Buat Periode" untuk memulai.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Nama Periode</th>
                  <th>Tanggal Mulai</th>
                  <th>Tanggal Selesai</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {periods.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <strong>{p.name}</strong>
                    </td>
                    <td>{formatDateID(p.start_date)}</td>
                    <td>{formatDateID(p.end_date)}</td>
                    <td>
                      <span
                        className={`status-badge ${p.status === 'open' ? 'badge-success' : 'badge-warning'}`}
                        style={{ marginTop: 0 }}
                      >
                        {displayLabel(p.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}
    </section>
  )
}
