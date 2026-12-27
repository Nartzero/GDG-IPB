import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  createDocument,
  createFixedAsset,
  createParty,
  createPayment,
  listDocuments,
  listFixedAssets,
  listParties,
  listPayments,
  updateDocumentStatus,
} from '../../services/apiService'
import {
  formatAccountOptions,
  formatPartyOptions,
  formatPeriodOptions,
  useLookupOptions,
} from '../../hooks/useLookupOptions'
import { formatDateID, formatMinorUnit, parseDecimalToMinor } from '../../utils/money'
import {
  getAccessibleSubledgerTabs,
  getAllowedDocTypes,
} from '../../utils/rbac'
import { isValidUuid, pickMatchingOpenPeriod } from '../../utils/uuid'
import QuickMasterModal from '../common/QuickMasterModal'
import SearchableSelect from '../common/SearchableSelect'

export default function SubledgerTab({ idToken, session }) {
  const isAdmin = session?.role === 'admin'
  const allowedTabs = useMemo(() => getAccessibleSubledgerTabs(session), [session])
  const allowedDocTypes = useMemo(() => getAllowedDocTypes(session), [session])
  const defaultSubtab = allowedTabs[0]?.id || 'parties'

  const [subtab, setSubtab] = useState(defaultSubtab)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [fieldErrors, setFieldErrors] = useState({})
  const [quickModal, setQuickModal] = useState('')
  const [periodManualOverride, setPeriodManualOverride] = useState(false)

  const {
    periods,
    accounts,
    parties,
    loadingLookups,
    reloadLookups,
  } = useLookupOptions(idToken, {
    needPeriods: true,
    periodStatus: 'open',
    needAccounts: true,
    needParties: true,
  })

  const activeTabMeta = allowedTabs.find((t) => t.id === subtab) ?? allowedTabs[0] ?? null
  const activeSubtab = activeTabMeta?.id ?? defaultSubtab
  const canWrite = Boolean(activeTabMeta?.canWrite)

  const [partyForm, setPartyForm] = useState({
    party_type: 'customer',
    code: '',
    name: '',
    email: '',
    tax_id: '',
  })
  const [docForm, setDocForm] = useState(() => ({
    period_id: '',
    party_id: '',
    doc_type: allowedDocTypes[0]?.value || 'sales_invoice',
    doc_number: '',
    issue_date: new Date().toISOString().slice(0, 10),
    due_date: new Date().toISOString().slice(0, 10),
    currency: 'IDR',
    tax_amount: '0.00',
    account_id: '',
    description: '',
    unit_price: '',
  }))
  const [payForm, setPayForm] = useState(() => ({
    party_id: '',
    direction: 'inbound',
    payment_number: '',
    payment_date: new Date().toISOString().slice(0, 10),
    method: 'bank_transfer',
    amount: '',
    currency: 'IDR',
    reference: '',
  }))
  const [assetForm, setAssetForm] = useState(() => ({
    asset_account_id: '',
    expense_account_id: '',
    accum_depr_account_id: '',
    asset_code: '',
    name: '',
    acquisition_date: new Date().toISOString().slice(0, 10),
    acquisition_cost: '',
    salvage_value: '0.00',
    useful_life_months: '24',
  }))

  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])
  const docAccountOptions = useMemo(
    () =>
      formatAccountOptions(
        accounts,
        docForm.doc_type === 'sales_invoice' || docForm.doc_type === 'credit_note'
          ? ['revenue', 'asset']
          : ['expense', 'asset'],
      ),
    [accounts, docForm.doc_type],
  )
  const assetAccountOptions = useMemo(
    () => formatAccountOptions(accounts, ['asset']),
    [accounts],
  )
  const expenseAccountOptions = useMemo(
    () => formatAccountOptions(accounts, ['expense']),
    [accounts],
  )
  const accumDeprAccountOptions = useMemo(
    () => formatAccountOptions(accounts, ['asset', 'liability']),
    [accounts],
  )
  const docPartyOptions = useMemo(() => {
    const preferred =
      docForm.doc_type === 'sales_invoice' || docForm.doc_type === 'credit_note'
        ? ['customer', 'both']
        : ['vendor', 'both']
    return formatPartyOptions(parties, preferred)
  }, [parties, docForm.doc_type])
  const payPartyOptions = useMemo(() => {
    const preferred =
      payForm.direction === 'inbound' ? ['customer', 'both'] : ['vendor', 'both']
    return formatPartyOptions(parties, preferred)
  }, [parties, payForm.direction])

  // Smart auto-select open fiscal period matching issue_date (never from Parties)
  useEffect(() => {
    if (periodManualOverride || periods.length === 0) return
    const matchedId = pickMatchingOpenPeriod(periods, docForm.issue_date)
    if (matchedId && matchedId !== docForm.period_id) {
      const timer = window.setTimeout(() => {
        setDocForm((prev) => ({ ...prev, period_id: matchedId }))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [periods, docForm.issue_date, docForm.period_id, periodManualOverride])

  const loadSubtab = useCallback(async () => {
    setLoading(true)
    setError('')
    let res
    if (activeSubtab === 'documents') res = await listDocuments({ idToken })
    else if (activeSubtab === 'payments') res = await listPayments(idToken)
    else if (activeSubtab === 'parties') res = await listParties({ idToken })
    else res = await listFixedAssets(idToken)

    setLoading(false)
    if (!res.ok) {
      setRows([])
      setError(res.error)
      return
    }
    setRows(Array.isArray(res.data) ? res.data : [])
  }, [idToken, activeSubtab])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadSubtab()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadSubtab])

  function switchSubtab(next) {
    setSubtab(next)
    setShowForm(false)
    setError('')
    setNotice('')
    setFieldErrors({})
  }

  async function handleCreateParty(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    const res = await createParty({ idToken, payload: partyForm })
    if (!res.ok) return setError(res.error)
    setNotice(`Pihak ${partyForm.name} berhasil ditambahkan.`)
    setPartyForm({ party_type: 'customer', code: '', name: '', email: '', tax_id: '' })
    setShowForm(false)
    await Promise.all([loadSubtab(), reloadLookups()])
  }

  async function handleCreateDocument(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    const nextErrors = {}
    if (!isValidUuid(docForm.period_id)) {
      nextErrors.doc_period_id = 'Pilih periode fiskal yang valid.'
    }
    if (!isValidUuid(docForm.party_id)) {
      nextErrors.doc_party_id = 'Pilih pihak (customer/vendor) yang valid.'
    }
    if (!isValidUuid(docForm.account_id)) {
      nextErrors.doc_account_id = 'Pilih akun COA baris yang valid.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return setError('Lengkapi pilihan referensi (Periode, Pihak, dan Akun) sebelum menyimpan dokumen.')
    }
    setFieldErrors({})

    const taxMinor = parseDecimalToMinor(docForm.tax_amount)
    const priceMinor = parseDecimalToMinor(docForm.unit_price)
    if (taxMinor === null || priceMinor === null || priceMinor <= 0) {
      return setError('Nominal harga dan pajak harus berupa angka desimal valid.')
    }
    const effectiveDocType = allowedDocTypes.some((opt) => opt.value === docForm.doc_type)
      ? docForm.doc_type
      : allowedDocTypes[0]?.value || ''
    if (!effectiveDocType) {
      return setError('Anda tidak memiliki scope untuk membuat dokumen ini.')
    }
    const res = await createDocument({
      idToken,
      payload: {
        period_id: docForm.period_id.trim(),
        party_id: docForm.party_id.trim(),
        doc_type: effectiveDocType,
        doc_number: docForm.doc_number.trim(),
        issue_date: docForm.issue_date,
        due_date: docForm.due_date,
        currency: docForm.currency,
        tax_amount: taxMinor,
        lines: [
          {
            account_id: docForm.account_id.trim(),
            description: docForm.description.trim() || docForm.doc_number.trim(),
            quantity: '1',
            unit_price: priceMinor,
            line_total: priceMinor,
          },
        ],
      },
    })
    if (!res.ok) return setError(res.error)
    setNotice(`Dokumen ${docForm.doc_number} berhasil dibuat.`)
    setShowForm(false)
    await loadSubtab()
  }

  async function handleIssueDocument(documentId) {
    setError('')
    setNotice('')
    const res = await updateDocumentStatus({ idToken, documentId, status: 'issued' })
    if (!res.ok) return setError(res.error)
    setNotice('Status dokumen diubah menjadi issued.')
    await loadSubtab()
  }

  async function handleCreatePayment(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    if (!isValidUuid(payForm.party_id)) {
      setFieldErrors({ pay_party_id: 'Pilih pihak (customer/vendor) yang valid.' })
      return setError('Pilih pihak yang valid sebelum mencatat pembayaran.')
    }
    setFieldErrors({})
    const amountMinor = parseDecimalToMinor(payForm.amount)
    if (amountMinor === null || amountMinor <= 0) {
      return setError('Nominal pembayaran harus berupa angka desimal valid > 0.')
    }
    const res = await createPayment({
      idToken,
      payload: {
        party_id: payForm.party_id.trim(),
        direction: payForm.direction,
        payment_number: payForm.payment_number.trim(),
        payment_date: payForm.payment_date,
        method: payForm.method,
        amount: amountMinor,
        currency: payForm.currency,
        reference: payForm.reference.trim(),
      },
    })
    if (!res.ok) return setError(res.error)
    setNotice(`Pembayaran ${payForm.payment_number} berhasil dicatat.`)
    setShowForm(false)
    await loadSubtab()
  }

  async function handleCreateAsset(e) {
    e.preventDefault()
    setError('')
    setNotice('')
    const nextErrors = {}
    if (!isValidUuid(assetForm.asset_account_id)) {
      nextErrors.asset_account_id = 'Pilih Akun Aset yang valid.'
    }
    if (!isValidUuid(assetForm.expense_account_id)) {
      nextErrors.expense_account_id = 'Pilih Akun Beban Penyusutan yang valid.'
    }
    if (!isValidUuid(assetForm.accum_depr_account_id)) {
      nextErrors.accum_depr_account_id = 'Pilih Akun Akumulasi Penyusutan yang valid.'
    }
    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors)
      return setError('Semua akun COA aset tetap wajib dipilih.')
    }
    setFieldErrors({})
    const costMinor = parseDecimalToMinor(assetForm.acquisition_cost)
    const salvageMinor = parseDecimalToMinor(assetForm.salvage_value)
    if (costMinor === null || salvageMinor === null || costMinor <= 0) {
      return setError('Biaya perolehan & nilai sisa harus angka desimal valid.')
    }
    const res = await createFixedAsset({
      idToken,
      payload: {
        asset_account_id: assetForm.asset_account_id.trim(),
        expense_account_id: assetForm.expense_account_id.trim(),
        accum_depr_account_id: assetForm.accum_depr_account_id.trim(),
        asset_code: assetForm.asset_code.trim(),
        name: assetForm.name.trim(),
        acquisition_date: assetForm.acquisition_date,
        acquisition_cost: costMinor,
        salvage_value: salvageMinor,
        useful_life_months: Number(assetForm.useful_life_months) || 24,
      },
    })
    if (!res.ok) return setError(res.error)
    setNotice(`Aset tetap ${assetForm.asset_code} berhasil ditambahkan.`)
    setShowForm(false)
    await loadSubtab()
  }

  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <div>
          <h2 className="dash-card-title">Sub-Ledger AR/AP & Aset</h2>
        </div>
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadSubtab}
            disabled={loading}
          >
            {loading ? 'Memuat...' : 'Muat Ulang'}
          </button>
          {canWrite && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm((prev) => !prev)}
            >
              {showForm ? 'Tutup Form' : '+ Tambah Baru'}
            </button>
          )}
        </div>
      </div>

      <div className="subtabs" role="tablist">
        {allowedTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={activeSubtab === t.id}
            className={`subtab ${activeSubtab === t.id ? 'active' : ''}`}
            onClick={() => switchSubtab(t.id)}
          >
            {t.label}
            {!t.canWrite && (
              <span className="subtab-ro-tag">RO</span>
            )}
          </button>
        ))}
      </div>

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

      {showForm && canWrite && activeSubtab === 'parties' && (
        <form className="dash-form" onSubmit={handleCreateParty}>
          <div className="dash-form-row-3">
            <select
              className="dash-select"
              value={partyForm.party_type}
              onChange={(e) => setPartyForm((p) => ({ ...p, party_type: e.target.value }))}
            >
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
              <option value="both">Both</option>
              <option value="employee">Employee</option>
            </select>
            <input
              className="dash-input field-mono"
              placeholder="Kode (CUST-001)"
              value={partyForm.code}
              onChange={(e) => setPartyForm((p) => ({ ...p, code: e.target.value }))}
              required
            />
            <input
              className="dash-input"
              placeholder="Nama pihak"
              value={partyForm.name}
              onChange={(e) => setPartyForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>
          <div className="dash-form-row">
            <input
              className="dash-input"
              placeholder="Email"
              value={partyForm.email}
              onChange={(e) => setPartyForm((p) => ({ ...p, email: e.target.value }))}
            />
            <input
              className="dash-input"
              placeholder="NPWP / Tax ID"
              value={partyForm.tax_id}
              onChange={(e) => setPartyForm((p) => ({ ...p, tax_id: e.target.value }))}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              Simpan Pihak
            </button>
          </div>
        </form>
      )}

      {showForm && canWrite && activeSubtab === 'documents' && (
        <form className="dash-form" onSubmit={handleCreateDocument}>
          <div className="dash-form-row-4">
            <select
              className="dash-select"
              value={
                allowedDocTypes.some((opt) => opt.value === docForm.doc_type)
                  ? docForm.doc_type
                  : allowedDocTypes[0]?.value || ''
              }
              onChange={(e) => setDocForm((p) => ({ ...p, doc_type: e.target.value }))}
            >
              {allowedDocTypes.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              className="dash-input field-mono"
              placeholder="Nomor (INV-001)"
              value={docForm.doc_number}
              onChange={(e) => setDocForm((p) => ({ ...p, doc_number: e.target.value }))}
              required
            />
            <SearchableSelect
              id="doc-period-id"
              value={docForm.period_id}
              onChange={(val) => {
                setPeriodManualOverride(true)
                setDocForm((p) => ({ ...p, period_id: val }))
                setFieldErrors((prev) => ({ ...prev, doc_period_id: '' }))
              }}
              options={periodOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Periode Fiskal (Open)..."
              error={fieldErrors.doc_period_id}
              emptyText="Belum ada periode fiskal open."
              emptyActionLabel={isAdmin ? '+ Buat Periode' : ''}
              onEmptyAction={isAdmin ? () => setQuickModal('period') : undefined}
              showCopyUuid={isAdmin}
              ariaLabel="Periode Fiskal Dokumen"
            />
            <SearchableSelect
              id="doc-party-id"
              value={docForm.party_id}
              onChange={(val) => {
                setDocForm((p) => ({ ...p, party_id: val }))
                setFieldErrors((prev) => ({ ...prev, doc_party_id: '' }))
              }}
              options={docPartyOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Pihak (Customer/Vendor)..."
              error={fieldErrors.doc_party_id}
              emptyText="Belum ada data pihak."
              emptyActionLabel="Buka Tab Parties"
              onEmptyAction={() => switchSubtab('parties')}
              showCopyUuid={isAdmin}
              ariaLabel="Pihak Dokumen"
            />
          </div>
          <div className="dash-form-row-4">
            <SearchableSelect
              id="doc-account-id"
              value={docForm.account_id}
              onChange={(val) => {
                setDocForm((p) => ({ ...p, account_id: val }))
                setFieldErrors((prev) => ({ ...prev, doc_account_id: '' }))
              }}
              options={docAccountOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Akun COA (Line)..."
              error={fieldErrors.doc_account_id}
              emptyText="Belum ada akun COA."
              emptyActionLabel={isAdmin ? '+ Buat Akun COA' : ''}
              onEmptyAction={isAdmin ? () => setQuickModal('account') : undefined}
              showCopyUuid={isAdmin}
              ariaLabel="Akun COA Dokumen"
            />
            <input
              className="dash-input"
              placeholder="Deskripsi item"
              value={docForm.description}
              onChange={(e) => setDocForm((p) => ({ ...p, description: e.target.value }))}
            />
            <input
              className="dash-input field-mono"
              placeholder="Harga (mis. 1000.00)"
              value={docForm.unit_price}
              onChange={(e) => setDocForm((p) => ({ ...p, unit_price: e.target.value }))}
              required
            />
            <input
              className="dash-input field-mono"
              placeholder="Pajak (mis. 110.00)"
              value={docForm.tax_amount}
              onChange={(e) => setDocForm((p) => ({ ...p, tax_amount: e.target.value }))}
            />
          </div>
          <div className="dash-form-row">
            <div className="field">
              <label className="field-label" htmlFor="doc-issue-date">Tanggal Terbit</label>
              <input
                id="doc-issue-date"
                type="date"
                className="dash-input"
                value={docForm.issue_date}
                onChange={(e) => setDocForm((p) => ({ ...p, issue_date: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="doc-due-date">Jatuh Tempo</label>
              <input
                id="doc-due-date"
                type="date"
                className="dash-input"
                value={docForm.due_date}
                onChange={(e) => setDocForm((p) => ({ ...p, due_date: e.target.value }))}
                required
              />
            </div>
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              Simpan Dokumen
            </button>
          </div>
        </form>
      )}

      {showForm && canWrite && activeSubtab === 'payments' && (
        <form className="dash-form" onSubmit={handleCreatePayment}>
          <div className="dash-form-row-4">
            <select
              className="dash-select"
              value={payForm.direction}
              onChange={(e) => setPayForm((p) => ({ ...p, direction: e.target.value }))}
            >
              <option value="inbound">Inbound (Masuk)</option>
              <option value="outbound">Outbound (Keluar)</option>
            </select>
            <input
              className="dash-input field-mono"
              placeholder="Nomor (PAY-001)"
              value={payForm.payment_number}
              onChange={(e) => setPayForm((p) => ({ ...p, payment_number: e.target.value }))}
              required
            />
            <SearchableSelect
              id="pay-party-id"
              value={payForm.party_id}
              onChange={(val) => {
                setPayForm((p) => ({ ...p, party_id: val }))
                setFieldErrors((prev) => ({ ...prev, pay_party_id: '' }))
              }}
              options={payPartyOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Pihak..."
              error={fieldErrors.pay_party_id}
              emptyText="Belum ada data pihak."
              emptyActionLabel="Buka Tab Parties"
              onEmptyAction={() => switchSubtab('parties')}
              showCopyUuid={isAdmin}
              ariaLabel="Pihak Pembayaran"
            />
            <input
              className="dash-input field-mono"
              placeholder="Nominal (mis. 1110.00)"
              value={payForm.amount}
              onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
              required
            />
          </div>
          <div className="dash-form-row-3">
            <input
              type="date"
              className="dash-input"
              value={payForm.payment_date}
              onChange={(e) => setPayForm((p) => ({ ...p, payment_date: e.target.value }))}
            />
            <select
              className="dash-select"
              value={payForm.method}
              onChange={(e) => setPayForm((p) => ({ ...p, method: e.target.value }))}
            >
              <option value="bank_transfer">Bank Transfer</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="other">Other</option>
            </select>
            <input
              className="dash-input"
              placeholder="Referensi transfer"
              value={payForm.reference}
              onChange={(e) => setPayForm((p) => ({ ...p, reference: e.target.value }))}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              Simpan Pembayaran
            </button>
          </div>
        </form>
      )}

      {showForm && canWrite && activeSubtab === 'assets' && (
        <form className="dash-form" onSubmit={handleCreateAsset}>
          <div className="dash-form-row-3">
            <input
              className="dash-input field-mono"
              placeholder="Kode aset (FA-001)"
              value={assetForm.asset_code}
              onChange={(e) => setAssetForm((p) => ({ ...p, asset_code: e.target.value }))}
              required
            />
            <input
              className="dash-input"
              placeholder="Nama aset"
              value={assetForm.name}
              onChange={(e) => setAssetForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
            <input
              type="date"
              className="dash-input"
              value={assetForm.acquisition_date}
              onChange={(e) => setAssetForm((p) => ({ ...p, acquisition_date: e.target.value }))}
            />
          </div>
          <div className="dash-form-row-3">
            <SearchableSelect
              id="asset-acct-id"
              label="Akun Aset Tetap"
              value={assetForm.asset_account_id}
              onChange={(val) => {
                setAssetForm((p) => ({ ...p, asset_account_id: val }))
                setFieldErrors((prev) => ({ ...prev, asset_account_id: '' }))
              }}
              options={assetAccountOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Akun Aset..."
              error={fieldErrors.asset_account_id}
              emptyText="Belum ada akun COA."
              emptyActionLabel={isAdmin ? '+ Buat Akun COA' : ''}
              onEmptyAction={isAdmin ? () => setQuickModal('account') : undefined}
              showCopyUuid={isAdmin}
            />
            <SearchableSelect
              id="asset-exp-id"
              label="Akun Beban Penyusutan"
              value={assetForm.expense_account_id}
              onChange={(val) => {
                setAssetForm((p) => ({ ...p, expense_account_id: val }))
                setFieldErrors((prev) => ({ ...prev, expense_account_id: '' }))
              }}
              options={expenseAccountOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Akun Beban..."
              error={fieldErrors.expense_account_id}
              emptyText="Belum ada akun COA."
              emptyActionLabel={isAdmin ? '+ Buat Akun COA' : ''}
              onEmptyAction={isAdmin ? () => setQuickModal('account') : undefined}
              showCopyUuid={isAdmin}
            />
            <SearchableSelect
              id="asset-accum-id"
              label="Akun Akumulasi Penyusutan"
              value={assetForm.accum_depr_account_id}
              onChange={(val) => {
                setAssetForm((p) => ({ ...p, accum_depr_account_id: val }))
                setFieldErrors((prev) => ({ ...prev, accum_depr_account_id: '' }))
              }}
              options={accumDeprAccountOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Akun Akumulasi..."
              error={fieldErrors.accum_depr_account_id}
              emptyText="Belum ada akun COA."
              emptyActionLabel={isAdmin ? '+ Buat Akun COA' : ''}
              onEmptyAction={isAdmin ? () => setQuickModal('account') : undefined}
              showCopyUuid={isAdmin}
            />
          </div>
          <div className="dash-form-row-3">
            <input
              className="dash-input field-mono"
              placeholder="Biaya perolehan (mis. 240000.00)"
              value={assetForm.acquisition_cost}
              onChange={(e) => setAssetForm((p) => ({ ...p, acquisition_cost: e.target.value }))}
              required
            />
            <input
              className="dash-input field-mono"
              placeholder="Nilai sisa (0.00)"
              value={assetForm.salvage_value}
              onChange={(e) => setAssetForm((p) => ({ ...p, salvage_value: e.target.value }))}
            />
            <input
              type="number"
              min="1"
              className="dash-input"
              placeholder="Masa manfaat (bulan)"
              value={assetForm.useful_life_months}
              onChange={(e) => setAssetForm((p) => ({ ...p, useful_life_months: e.target.value }))}
            />
          </div>
          <div>
            <button type="submit" className="btn btn-primary">
              Simpan Aset Tetap
            </button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <div className="empty-state">
          {loading ? 'Memuat data sub-ledger...' : 'Belum ada data pada tab ini.'}
        </div>
      ) : (
        <div className="table-wrap">
          {activeSubtab === 'documents' && (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Nomor</th>
                  <th>Tipe</th>
                  <th>Jatuh Tempo</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                  {canWrite && <th>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((d) => (
                  <tr key={d.id}>
                    <td>
                      <code className="mono-chip">{d.doc_number}</code>
                    </td>
                    <td>{d.doc_type}</td>
                    <td>{formatDateID(d.due_date)}</td>
                    <td>
                      <span className="status-badge badge-info" style={{ marginTop: 0 }}>
                        {displayLabel(d.status)}
                      </span>
                    </td>
                    <td className="num">{formatMinorUnit(d.total_amount, d.currency)}</td>
                    {canWrite && (
                      <td>
                        {d.status === 'draft' && (
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => handleIssueDocument(d.id)}
                          >
                            Terbitkan
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSubtab === 'payments' && (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Nomor</th>
                  <th>Arah</th>
                  <th>Tanggal</th>
                  <th>Metode</th>
                  <th className="num">Nominal</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code className="mono-chip">{p.payment_number}</code>
                    </td>
                    <td>{p.direction}</td>
                    <td>{formatDateID(p.payment_date)}</td>
                    <td>{p.method}</td>
                    <td className="num">{formatMinorUnit(p.amount, p.currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSubtab === 'parties' && (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama</th>
                  <th>Tipe</th>
                  <th>Email</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <code className="mono-chip">{p.code}</code>
                    </td>
                    <td>{p.name}</td>
                    <td>{p.party_type}</td>
                    <td>{p.email || '-'}</td>
                    <td>
                      <span
                        className={`status-badge ${p.is_active ? 'badge-success' : 'badge-error'}`}
                        style={{ marginTop: 0 }}
                      >
                        {p.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeSubtab === 'assets' && (
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama Aset</th>
                  <th>Tanggal Perolehan</th>
                  <th>Umur (Bulan)</th>
                  <th className="num">Nilai Perolehan</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <code className="mono-chip">{a.asset_code}</code>
                    </td>
                    <td>{a.name}</td>
                    <td>{formatDateID(a.acquisition_date)}</td>
                    <td>{a.useful_life_months}</td>
                    <td className="num">{formatMinorUnit(a.acquisition_cost)}</td>
                    <td>
                      <span className="status-badge badge-success" style={{ marginTop: 0 }}>
                        {displayLabel(a.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <QuickMasterModal
        mode={quickModal}
        idToken={idToken}
        onClose={() => setQuickModal('')}
        onCreated={async (type, created) => {
          await reloadLookups()
          if (type === 'period' && created?.id) {
            setPeriodManualOverride(true)
            setDocForm((prev) => ({ ...prev, period_id: created.id }))
          } else if (type === 'account' && created?.id) {
            if (activeSubtab === 'documents') {
              setDocForm((prev) => ({ ...prev, account_id: created.id }))
            }
          }
        }}
      />
    </section>
  )
}
