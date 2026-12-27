import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  askAIChat,
  listAuditFindings,
  listAuditRuns,
  runAudit,
  updateAuditFinding,
} from '../../services/apiService'
import { formatPeriodOptions, useLookupOptions } from '../../hooks/useLookupOptions'
import { formatDateID, shortHash } from '../../utils/money'
import SearchableSelect from '../common/SearchableSelect'

const FINDING_BADGE = {
  open: 'badge-error',
  acknowledged: 'badge-warning',
  resolved: 'badge-success',
  false_positive: 'badge-info',
}

export default function AuditAITab({ idToken }) {
  const { periods, loadingLookups } = useLookupOptions(idToken, { needPeriods: true })
  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])

  const [periodId, setPeriodId] = useState('')
  const [runs, setRuns] = useState([])
  const [findings, setFindings] = useState([])
  const [severityFilter, setSeverityFilter] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [selectedRunId, setSelectedRunId] = useState('')
  const [loading, setLoading] = useState(false)
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [chatInput, setChatInput] = useState('')
  const [chatBusy, setChatBusy] = useState(false)
  const [messages, setMessages] = useState([])

  const loadData = useCallback(async () => {
    setLoading(true)
    setError('')
    const [runsRes, findingsRes] = await Promise.all([
      listAuditRuns({ idToken, periodId }),
      listAuditFindings({
        idToken,
        runId: selectedRunId,
        severity: severityFilter,
        status: statusFilter,
      }),
    ])
    setLoading(false)
    if (!runsRes.ok) {
      setError(runsRes.error)
      return
    }
    if (!findingsRes.ok) {
      setError(findingsRes.error)
      return
    }
    setRuns(Array.isArray(runsRes.data) ? runsRes.data : [])
    setFindings(Array.isArray(findingsRes.data) ? findingsRes.data : [])
  }, [idToken, periodId, selectedRunId, severityFilter, statusFilter])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadData()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadData])

  async function handleRunAudit(event) {
    event.preventDefault()
    if (!periodId.trim()) {
      setError('Period ID wajib diisi untuk menjalankan audit AI.')
      return
    }
    setError('')
    setNotice('')
    setRunning(true)
    const res = await runAudit({ idToken, periodId: periodId.trim() })
    setRunning(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    const newRunId = res.data?.run?.id || ''
    setSelectedRunId(newRunId)
    setNotice(
      `Audit AI selesai & lolos verifier. Ditemukan ${(res.data?.findings || []).length} temuan.`,
    )
    await loadData()
  }

  async function handleUpdateFinding(findingId, nextStatus) {
    const note = window.prompt(`Catatan reviewer untuk status "${nextStatus}":`, '') ?? ''
    setError('')
    setNotice('')
    const res = await updateAuditFinding({
      idToken,
      findingId,
      status: nextStatus,
      reviewerNote: note,
    })
    if (!res.ok) {
      setError(res.error)
      return
    }
    setNotice(`Status temuan diperbarui menjadi ${nextStatus}.`)
    await loadData()
  }

  async function handleSendChat(event) {
    event.preventDefault()
    const question = chatInput.trim()
    if (!question) return
    setError('')
    setMessages((prev) => [...prev, { role: 'user', text: question }])
    setChatInput('')
    setChatBusy(true)
    const res = await askAIChat({
      idToken,
      runId: selectedRunId,
      periodId: periodId.trim(),
      question,
    })
    setChatBusy(false)
    if (!res.ok) {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: `Gagal memproses pertanyaan: ${res.error}` },
      ])
      return
    }
    setMessages((prev) => [
      ...prev,
      {
        role: 'ai',
        text: `${res.data?.answer || '-'}\n\n[rules: ${res.data?.rules_version || '-'}]`,
      },
    ])
  }

  return (
    <>
      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">AI Auditor</h2>
            <p className="dash-card-desc">
              Analisis anomali transaksi dan temuan audit berbasis AI.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadData}
            disabled={loading}
          >
            {loading ? 'Memuat...' : 'Muat Ulang'}
          </button>
        </div>

        <form className="dash-inline-form" onSubmit={handleRunAudit}>
          <div className="field" style={{ minWidth: 260 }}>
            <SearchableSelect
              id="audit-period"
              label="Periode Fiskal"
              value={periodId}
              onChange={(val) => setPeriodId(val)}
              options={periodOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Periode Fiskal..."
              emptyText="Belum ada periode fiskal."
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={running}
          >
            {running ? 'Menjalankan Audit...' : 'Jalankan Audit AI'}
          </button>
        </form>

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

        {runs.length === 0 ? (
          <div className="empty-state">
            Belum ada riwayat audit AI yang dimuat.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Run ID</th>
                  <th>Period ID</th>
                  <th>Rules / Model</th>
                  <th>data_sha256</th>
                  <th>Waktu</th>
                  <th>Filter</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <code className="mono-chip">{shortHash(r.id, 10)}</code>
                    </td>
                    <td>
                      <code className="mono-chip">{shortHash(r.period_id, 10)}</code>
                    </td>
                    <td>
                      {r.rule_version} · {r.model_name}
                    </td>
                    <td>
                      <code className="mono-chip">{shortHash(r.data_sha256, 14)}</code>
                    </td>
                    <td>{formatDateID(r.created_at, { withTime: true })}</td>
                    <td>
                      <button
                        type="button"
                        className={`btn btn-sm ${
                          selectedRunId === r.id ? 'btn-primary' : 'btn-outline'
                        }`}
                        onClick={() =>
                          setSelectedRunId((prev) => (prev === r.id ? '' : r.id))
                        }
                      >
                        {selectedRunId === r.id ? 'Aktif' : 'Pilih'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Temuan Audit AI</h2>
            <p className="dash-card-desc">
              Filter berdasarkan severity atau status, lalu perbarui tindak lanjut reviewer.
            </p>
          </div>
          <div className="table-actions">
            <select
              className="dash-select"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              aria-label="Filter severity"
            >
              <option value="">Semua Severity</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              className="dash-select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter status temuan"
            >
              <option value="">Semua Status</option>
              <option value="open">Open</option>
              <option value="acknowledged">Acknowledged</option>
              <option value="resolved">Resolved</option>
              <option value="false_positive">False Positive</option>
            </select>
          </div>
        </div>

        {findings.length === 0 ? (
          <div className="empty-state">Tidak ada temuan sesuai filter saat ini.</div>
        ) : (
          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Temuan</th>
                  <th>Severity</th>
                  <th>Kategori</th>
                  <th>Status</th>
                  <th>Tindak Lanjut</th>
                </tr>
              </thead>
              <tbody>
                {findings.map((f) => (
                  <tr key={f.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{f.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                        {f.description}
                      </div>
                      {f.reviewer_note && (
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                          Catatan: {f.reviewer_note}
                        </div>
                      )}
                    </td>
                    <td>{f.severity}</td>
                    <td>{displayLabel(f.category)}</td>
                    <td>
                      <span
                        className={`status-badge ${FINDING_BADGE[f.status] ?? 'badge-info'}`}
                        style={{ marginTop: 0 }}
                      >
                        {displayLabel(f.status)}
                      </span>
                    </td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleUpdateFinding(f.id, 'acknowledged')}
                        >
                          Ack
                        </button>
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => handleUpdateFinding(f.id, 'resolved')}
                        >
                          Resolve
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          onClick={() => handleUpdateFinding(f.id, 'false_positive')}
                        >
                          False+
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="dash-card">
        <div>
          <h2 className="dash-card-title">AI Chat Read-Only</h2>
          <p className="dash-card-desc">
            Tanya-jawab berbasis snapshot{' '}
            {selectedRunId
              ? `run_id: ${shortHash(selectedRunId, 12)}`
              : periodId
                ? `period_id: ${shortHash(periodId, 12)}`
                : '(opsional: pilih Run ID atau isi Period ID di atas)'}.
          </p>
        </div>

        <div className="chat-messages">
          {messages.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)', textAlign: 'center' }}>
              Ajukan pertanyaan, misalnya: &ldquo;Ringkas temuan utama periode ini.&rdquo;
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`chat-bubble ${m.role === 'user' ? 'chat-user' : 'chat-ai'}`}
              >
                {m.text}
              </div>
            ))
          )}
        </div>

        <form className="dash-inline-form" onSubmit={handleSendChat}>
          <div className="field">
            <input
              className="dash-input"
              placeholder="Tulis pertanyaan untuk AI Auditor..."
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={chatBusy}
            />
          </div>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={chatBusy || !chatInput.trim()}
          >
            {chatBusy ? 'Mengirim...' : 'Kirim'}
          </button>
        </form>
      </section>
    </>
  )
}
