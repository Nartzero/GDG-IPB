import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  approveJournal,
  createJournalDraft,
  listJournals,
  reverseJournal,
  submitJournal,
} from '../../services/apiService'
import {
  formatAccountOptions,
  formatPeriodOptions,
  useLookupOptions,
} from '../../hooks/useLookupOptions'
import {
  formatDateID,
  formatMinorUnit,
  parseDecimalToMinor,
} from '../../utils/money'
import { getJournalPermissions } from '../../utils/rbac'
import { isValidUuid, pickMatchingOpenPeriod } from '../../utils/uuid'
import QuickMasterModal from '../common/QuickMasterModal'
import SearchableSelect from '../common/SearchableSelect'

const STATUS_BADGE = {
  draft: 'badge-info',
  pending_review: 'badge-warning',
  posted: 'badge-success',
  rejected: 'badge-error',
  reversed: 'badge-info',
}

const EMPTY_LINE = { account_id: '', description: '', debit: '', credit: '' }

export default function JournalsTab({ idToken, session }) {
  const isAdmin = session?.role === 'admin'
  const perms = getJournalPermissions(session)
  const [journals, setJournals] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [quickModal, setQuickModal] = useState('')
  const [periodManualOverride, setPeriodManualOverride] = useState(false)

  const {
    periods,
    accounts,
    loadingLookups,
    reloadLookups,
  } = useLookupOptions(idToken, {
    needPeriods: true,
    periodStatus: 'open',
    needAccounts: true,
  })
  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])
  const accountOptions = useMemo(() => formatAccountOptions(accounts), [accounts])

  const [header, setHeader] = useState(() => ({
    period_id: '',
    journal_number: '',
    entry_date: new Date().toISOString().slice(0, 10),
    description: '',
  }))
  const [lines, setLines] = useState([
    { ...EMPTY_LINE },
    { ...EMPTY_LINE },
  ])

  const loadJournals = useCallback(async () => {
    setLoading(true)
    setError('')
    const res = await listJournals(idToken)
    setLoading(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setJournals(Array.isArray(res.data) ? res.data : [])
  }, [idToken])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadJournals()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadJournals])

  useEffect(() => {
    if (periodManualOverride || periods.length === 0) return
    const matchedId = pickMatchingOpenPeriod(periods, header.entry_date)
    if (matchedId && matchedId !== header.period_id) {
      const timer = window.setTimeout(() => {
        setHeader((prev) => ({ ...prev, period_id: matchedId }))
      }, 0)
      return () => window.clearTimeout(timer)
    }
  }, [periods, header.entry_date, header.period_id, periodManualOverride])

  function updateLine(index, field, value) {
    setLines((prev) =>
      prev.map((line, i) => (i === index ? { ...line, [field]: value } : line)),
    )
  }

  function addLine() {
    setLines((prev) => [...prev, { ...EMPTY_LINE }])
  }

  function removeLine(index) {
    if (lines.length <= 2) return
    setLines((prev) => prev.filter((_, i) => i !== index))
  }

  const lineTotals = lines.reduce(
    (acc, line) => {
      const d = parseDecimalToMinor(line.debit)
      const c = parseDecimalToMinor(line.credit)
      if (d === null || c === null) return { ...acc, invalid: true }
      return { debit: acc.debit + d, credit: acc.credit + c, invalid: acc.invalid }
    },
    { debit: 0, credit: 0, invalid: false },
  )
  const isBalanced =
    !lineTotals.invalid && lineTotals.debit > 0 && lineTotals.debit === lineTotals.credit

  async function handleCreateDraft(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    if (!isValidUuid(header.period_id) || !header.journal_number.trim()) {
      setFieldErrors(
        !isValidUuid(header.period_id) ? { period_id: 'Pilih periode fiskal open yang valid.' } : {},
      )
      setError('Periode Fiskal dan Nomor Jurnal wajib diisi.')
      return
    }
    if (!isBalanced) {
      setError('Baris jurnal wajib valid, lebih dari 0, dan total Debit harus sama dengan Kredit.')
      return
    }

    const mappedLines = lines.map((line) => ({
      account_id: line.account_id.trim(),
      description: line.description.trim(),
      debit: parseDecimalToMinor(line.debit) ?? 0,
      credit: parseDecimalToMinor(line.credit) ?? 0,
    }))
    const invalidLineIdx = mappedLines.findIndex((l) => !isValidUuid(l.account_id))
    if (invalidLineIdx !== -1) {
      setFieldErrors({ [`line_${invalidLineIdx}`]: 'Pilih akun COA yang valid.' })
      setError(`Setiap baris jurnal wajib memiliki Akun COA yang valid (baris ${invalidLineIdx + 1}).`)
      return
    }
    setFieldErrors({})

    setBusyId('create')
    const res = await createJournalDraft({
      idToken,
      payload: {
        period_id: header.period_id.trim(),
        journal_number: header.journal_number.trim(),
        entry_date: `${header.entry_date}T00:00:00Z`,
        description: header.description.trim(),
        lines: mappedLines,
      },
    })
    setBusyId('')

    if (!res.ok) {
      setError(res.error)
      return
    }

    setNotice(`Draft jurnal ${res.data?.journal_number || header.journal_number} berhasil dibuat.`)
    setShowCreate(false)
    setHeader({
      period_id: header.period_id,
      journal_number: '',
      entry_date: new Date().toISOString().slice(0, 10),
      description: '',
    })
    setLines([{ ...EMPTY_LINE }, { ...EMPTY_LINE }])
    await loadJournals()
  }

  async function handleSubmit(journalId) {
    setError('')
    setNotice('')
    setBusyId(journalId)
    const res = await submitJournal({ idToken, journalId })
    setBusyId('')
    if (!res.ok) {
      setError(res.error)
      return
    }
    setNotice('Jurnal diajukan ke status pending_review.')
    await loadJournals()
  }

  async function handleApprove(journalId, decision) {
    let reason = ''
    if (decision === 'rejected') {
      reason = window.prompt('Masukkan alasan penolakan (wajib untuk veto):', '') ?? ''
      if (!reason.trim()) return
    }
    setError('')
    setNotice('')
    setBusyId(journalId)
    const res = await approveJournal({ idToken, journalId, decision, reason })
    setBusyId('')
    if (!res.ok) {
      setError(res.error)
      return
    }
    setNotice(
      `Keputusan ${decision} tercatat. Status terbaru: ${res.data?.status || '-'}.`,
    )
    await loadJournals()
  }

  async function handleReverse(journal) {
    const reversalNumber = window.prompt(
      `Nomor jurnal pembalik untuk ${journal.journal_number}:`,
      `REV-${journal.journal_number}`,
    )
    if (!reversalNumber?.trim()) return
    setError('')
    setNotice('')
    setBusyId(journal.id)
    const res = await reverseJournal({
      idToken,
      journalId: journal.id,
      reversalNumber,
    })
    setBusyId('')
    if (!res.ok) {
      setError(res.error)
      return
    }
    setNotice(`Jurnal pembalik ${reversalNumber.trim()} berhasil dibuat.`)
    await loadJournals()
  }

  return (
    <>
      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Buku Besar & Dual-Approval</h2>
          </div>
          <div className="table-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={loadJournals}
              disabled={loading}
            >
              {loading ? 'Memuat...' : 'Muat Ulang'}
            </button>
            {perms.canCreate && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setShowCreate((prev) => !prev)}
              >
                {showCreate ? 'Tutup Form' : '+ Draft Jurnal'}
              </button>
            )}
          </div>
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

        {showCreate && perms.canCreate && (
          <form className="dash-form" onSubmit={handleCreateDraft}>
            <div className="dash-form-row-4">
              <SearchableSelect
                id="jv-period"
                label="Periode Fiskal"
                value={header.period_id}
                onChange={(val) => {
                  setPeriodManualOverride(true)
                  setHeader((prev) => ({ ...prev, period_id: val }))
                  setFieldErrors((prev) => ({ ...prev, period_id: '' }))
                }}
                options={periodOptions}
                loading={loadingLookups}
                required
                placeholder="Pilih Periode (Open)..."
                error={fieldErrors.period_id}
                emptyText="Belum ada periode fiskal open."
                emptyActionLabel={isAdmin ? '+ Buat Periode' : ''}
                onEmptyAction={isAdmin ? () => setQuickModal('period') : undefined}
                showCopyUuid={isAdmin}
              />
              <div className="field">
                <label className="field-label" htmlFor="jv-num">
                  Nomor Jurnal
                </label>
                <input
                  id="jv-num"
                  className="dash-input field-mono"
                  placeholder="JV-2026-001"
                  value={header.journal_number}
                  onChange={(e) =>
                    setHeader((prev) => ({ ...prev, journal_number: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="jv-date">
                  Tanggal
                </label>
                <input
                  id="jv-date"
                  type="date"
                  className="dash-input"
                  value={header.entry_date}
                  onChange={(e) =>
                    setHeader((prev) => ({ ...prev, entry_date: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="jv-desc">
                  Deskripsi
                </label>
                <input
                  id="jv-desc"
                  className="dash-input"
                  placeholder="Penjualan tunai"
                  value={header.description}
                  onChange={(e) =>
                    setHeader((prev) => ({ ...prev, description: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="journal-lines-box">
              {lines.map((line, idx) => (
                <div key={idx} className="journal-line-row">
                  <SearchableSelect
                    id={`jv-line-acct-${idx}`}
                    value={line.account_id}
                    onChange={(val) => {
                      updateLine(idx, 'account_id', val)
                      setFieldErrors((prev) => ({ ...prev, [`line_${idx}`]: '' }))
                    }}
                    options={accountOptions}
                    loading={loadingLookups}
                    required
                    placeholder="Pilih Akun COA..."
                    error={fieldErrors[`line_${idx}`]}
                    emptyText="Belum ada akun COA."
                    emptyActionLabel={isAdmin ? '+ Buat Akun COA' : ''}
                    onEmptyAction={isAdmin ? () => setQuickModal('account') : undefined}
                    showCopyUuid={isAdmin}
                    ariaLabel={`Akun COA baris ${idx + 1}`}
                  />
                  <input
                    className="dash-input"
                    placeholder="Keterangan baris"
                    value={line.description}
                    onChange={(e) => updateLine(idx, 'description', e.target.value)}
                    aria-label={`Deskripsi baris ${idx + 1}`}
                  />
                  <input
                    className="dash-input field-mono"
                    placeholder="Debit (mis. 1000.00)"
                    value={line.debit}
                    onChange={(e) => updateLine(idx, 'debit', e.target.value)}
                    aria-label={`Debit baris ${idx + 1}`}
                  />
                  <input
                    className="dash-input field-mono"
                    placeholder="Kredit (mis. 1000.00)"
                    value={line.credit}
                    onChange={(e) => updateLine(idx, 'credit', e.target.value)}
                    aria-label={`Kredit baris ${idx + 1}`}
                  />
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => removeLine(idx)}
                    disabled={lines.length <= 2}
                  >
                    Hapus
                  </button>
                </div>
              ))}

              <div className="table-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={addLine}
                >
                  + Tambah Baris
                </button>
              </div>
            </div>

            <div
              className={`balance-bar ${isBalanced ? 'balance-ok' : 'balance-err'}`}
            >
              <span>
                Debit: {formatMinorUnit(lineTotals.debit)} · Kredit:{' '}
                {formatMinorUnit(lineTotals.credit)}
              </span>
              <span>
                {lineTotals.invalid
                  ? 'Format nominal tidak valid (maks. 2 desimal)'
                  : isBalanced
                    ? 'Seimbang — siap disimpan'
                    : 'Belum seimbang'}
              </span>
            </div>

            <div className="table-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busyId === 'create' || !isBalanced}
              >
                {busyId === 'create' ? 'Menyimpan...' : 'Simpan Draft Jurnal'}
              </button>
            </div>
          </form>
        )}

        {journals.length === 0 ? (
          <div className="empty-state">
            {loading
              ? 'Memuat daftar jurnal dari backend...'
              : 'Belum ada jurnal ditampilkan. Pastikan membership berstatus aktif di backend atau buat draft jurnal baru.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Nomor</th>
                  <th>Tanggal</th>
                  <th>Deskripsi</th>
                  <th>Status</th>
                  <th className="num">Total Debit</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {journals.map((j) => {
                  const totalDebit = (j.lines || []).reduce(
                    (sum, line) => sum + Number(line.debit || 0),
                    0,
                  )
                  const badge = STATUS_BADGE[j.status] ?? 'badge-info'
                  const busy = busyId === j.id
                  return (
                    <tr key={j.id}>
                      <td>
                        <code className="mono-chip">{j.journal_number}</code>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>
                          {j.created_by_code || '-'}
                        </div>
                      </td>
                      <td>{formatDateID(j.entry_date)}</td>
                      <td>
                        {j.description || '-'}
                        {j.rejection_reason && (
                          <div style={{ fontSize: 11.5, color: '#991b1b', marginTop: 3 }}>
                            Alasan tolak: {j.rejection_reason}
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${badge}`} style={{ marginTop: 0 }}>
                          {displayLabel(j.status)}
                        </span>
                      </td>
                      <td className="num">{formatMinorUnit(totalDebit)}</td>
                      <td>
                        <div className="table-actions">
                          {perms.canSubmit && (j.status === 'draft' || j.status === 'rejected') && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleSubmit(j.id)}
                              disabled={busy}
                            >
                              Ajukan
                            </button>
                          )}
                          {perms.canApprove && j.status === 'pending_review' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => handleApprove(j.id, 'approved')}
                                disabled={busy}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => handleApprove(j.id, 'rejected')}
                                disabled={busy}
                              >
                                Tolak
                              </button>
                            </>
                          )}
                          {perms.canReverse && j.status === 'posted' && (
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleReverse(j)}
                              disabled={busy}
                            >
                              Reversal
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <QuickMasterModal
        mode={quickModal}
        idToken={idToken}
        onClose={() => setQuickModal('')}
        onCreated={async (type, created) => {
          await reloadLookups()
          if (type === 'period' && created?.id) {
            setPeriodManualOverride(true)
            setHeader((prev) => ({ ...prev, period_id: created.id }))
          }
        }}
      />
    </>
  )
}
