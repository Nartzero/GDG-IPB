import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  approveRBACRequest,
  getAITraceRules,
  getExecutiveDashboard,
  listAIFindings,
  listPeriodChecklists,
  listRBACRequests,
  rejectRBACRequest,
  reviewAIFinding,
  rollForwardPeriod,
  runAITrace,
  submitRBACRequest,
  switchOperatingMode,
  updateAITraceRules,
  updatePeriodChecklist,
} from '../../services/apiService'
import { formatPeriodOptions, useLookupOptions } from '../../hooks/useLookupOptions'
import {
  formatDateID,
  formatDecimalString,
  shortHash,
} from '../../utils/money'
import {
  ENTERPRISE_DIVISIONS,
  OPERATING_MODES,
  getEffectiveRole,
} from '../../utils/rbac'
import SearchableSelect from '../common/SearchableSelect'

const CHECKLIST_STATUSES = ['PENDING', 'IN_PROGRESS', 'READY', 'VERIFIED', 'BLOCKED']

const RBAC_STATUS_BADGE = {
  PENDING_APPROVAL: 'badge-warning',
  APPROVED: 'badge-success',
  REJECTED: 'badge-error',
  EXPIRED: 'badge-info',
}

const FINDING_STATUS_BADGE = {
  AI_SUGGESTED: 'badge-info',
  APPROVED: 'badge-success',
  NEEDS_REVISION: 'badge-warning',
  REJECTED: 'badge-error',
  STALE: 'badge-warning',
}

const CHECKLIST_STATUS_BADGE = {
  PENDING: 'badge-info',
  IN_PROGRESS: 'badge-warning',
  READY: 'badge-success',
  VERIFIED: 'badge-success',
  BLOCKED: 'badge-error',
}

function bpsToPercent(bps) {
  if (bps === null || bps === undefined) return 'N/A'
  return `${(Number(bps) / 100).toFixed(2)}%`
}

function bpsToRatio(bps) {
  if (bps === null || bps === undefined) return 'N/A'
  return `${(Number(bps) / 10000).toFixed(2)}x`
}

function formatApiError(res) {
  if (res.code === 'MEMBERSHIP_UPDATED') {
    return 'Hak akses Anda baru saja diperbarui oleh Admin. Silakan muat ulang sesi.'
  }
  if (res.code === 'FEATURE_NOT_AVAILABLE_IN_MODE') {
    return 'Aturan AI kustom dinonaktifkan pada mode Lean (UMKM). Ubah ke Growth atau Enterprise terlebih dahulu.'
  }
  return res.error
}

export default function EnterpriseTab({
  idToken,
  session,
  initialSubTab = '',
  operatingMode = '',
  onModeChanged,
}) {
  const role = getEffectiveRole(session)
  const isAdmin = role === 'admin'
  const isExecutive = role === 'executive'
  const companyId = session?.companyId || session?.member?.company_id || ''

  const { periods, loadingLookups } = useLookupOptions(idToken, { needPeriods: true })
  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])
  const openPeriodOptions = useMemo(
    () => formatPeriodOptions(periods.filter((p) => p.status === 'open')),
    [periods],
  )
  const lockedPeriodOptions = useMemo(() => {
    const locked = periods.filter((p) => p.status === 'locked')
    return formatPeriodOptions(locked.length > 0 ? locked : periods)
  }, [periods])

  const [subTab, setSubTab] = useState(
    initialSubTab || (isExecutive ? 'executive' : 'mode'),
  )
  const [notice, setNotice] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    if (initialSubTab) {
      const id = window.setTimeout(() => {
        setSubTab(initialSubTab)
      }, 0)
      return () => window.clearTimeout(id)
    }
    return undefined
  }, [initialSubTab])

  // Operating Mode state
  const [selectedMode, setSelectedMode] = useState(
    operatingMode || session?.member?.operating_mode || 'lean',
  )
  const [modeReason, setModeReason] = useState('')
  const [activeDivisions, setActiveDivisions] = useState([])
  const [savingMode, setSavingMode] = useState(false)

  // RBAC Requests state
  const [rbacRequests, setRbacRequests] = useState([])
  const [rbacFilterDiv, setRbacFilterDiv] = useState('')
  const [reqDivision, setReqDivision] = useState('ar_billing')
  const [reqTargetUid, setReqTargetUid] = useState('')
  const [reqOldRoleScope, setReqOldRoleScope] = useState('viewer')
  const [reqRoleScope, setReqRoleScope] = useState('maker')
  const [reqPermissions, setReqPermissions] = useState(
    'ar_billing:view,ar_billing:create',
  )
  const [reqReason, setReqReason] = useState('')
  const [loadingRbac, setLoadingRbac] = useState(false)

  // AI Tracer, Rules & Findings state
  const [tracePeriodId, setTracePeriodId] = useState('')
  const [traceSummary, setTraceSummary] = useState('')
  const [traceItemsText, setTraceItemsText] = useState('')
  const [lastTrace, setLastTrace] = useState(null)
  const [findingsTraceId, setFindingsTraceId] = useState('')
  const [aiFindings, setAiFindings] = useState([])
  const [rulesMeta, setRulesMeta] = useState(null)
  const [ruleDivision, setRuleDivision] = useState('ar_billing')
  const [ruleThreshold, setRuleThreshold] = useState('2')
  const [runningTrace, setRunningTrace] = useState(false)

  // Checklists & Roll-Forward
  const [checklistPeriodId, setChecklistPeriodId] = useState('')
  const [targetPeriodId, setTargetPeriodId] = useState('')
  const [checklists, setChecklists] = useState([])
  const [chkDivision, setChkDivision] = useState('accounting_gl')
  const [chkModule, setChkModule] = useState('general_ledger')
  const [chkStatus, setChkStatus] = useState('READY')
  const [chkNotes, setChkNotes] = useState('')

  // Executive Dashboard
  const [execPeriodId, setExecPeriodId] = useState('')
  const [execSnapshot, setExecSnapshot] = useState(null)
  const [loadingExec, setLoadingExec] = useState(false)

  const clearFeedback = () => {
    setNotice('')
    setErrorMsg('')
  }

  const loadRules = useCallback(async () => {
    if (!idToken || isExecutive) return
    const res = await getAITraceRules(idToken)
    if (res.ok && res.data) {
      setRulesMeta(res.data)
      if (res.data.operating_mode) {
        setSelectedMode(res.data.operating_mode)
      }
    }
  }, [idToken, isExecutive])

  const loadRbacRequests = useCallback(
    async (division = '') => {
      if (!idToken || isExecutive) return
      setLoadingRbac(true)
      const res = await listRBACRequests({ idToken, division })
      setLoadingRbac(false)
      if (res.ok) {
        setRbacRequests(Array.isArray(res.data) ? res.data : [])
      }
    },
    [idToken, isExecutive],
  )

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadRules()
      void loadRbacRequests(rbacFilterDiv)
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadRules, loadRbacRequests, rbacFilterDiv])

  async function handleSwitchMode(e) {
    e.preventDefault()
    clearFeedback()
    if (!companyId) {
      setErrorMsg('company_id belum tersedia pada sesi.')
      return
    }
    setSavingMode(true)
    const res = await switchOperatingMode({
      idToken,
      companyId,
      operatingMode: selectedMode,
      reason: modeReason,
    })
    setSavingMode(false)
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    const nextMode = res.data?.operating_mode || selectedMode
    setActiveDivisions(res.data?.active_divisions || [])
    setNotice(
      `Mode diubah ke ${String(nextMode).toUpperCase()}. ${
        res.data?.rules_auto_seeded
          ? 'Aturan AI default otomatis dibuat.'
          : 'Periode LOCKED tetap tidak berubah.'
      }`,
    )
    setModeReason('')
    if (typeof onModeChanged === 'function') {
      onModeChanged(nextMode)
    }
    void loadRules()
  }

  async function handleSubmitRbac(e) {
    e.preventDefault()
    clearFeedback()
    const perms = reqPermissions
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    const res = await submitRBACRequest({
      idToken,
      payload: {
        division: reqDivision,
        target_uid: reqTargetUid.trim(),
        old_role_scope: reqOldRoleScope,
        new_role_scope: reqRoleScope,
        new_permissions: perms,
        reason: reqReason.trim(),
      },
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(`Permintaan perubahan role dibuat (${res.data?.status}).`)
    setReqTargetUid('')
    setReqReason('')
    void loadRbacRequests(rbacFilterDiv)
  }

  async function handleReviewRbac(id, approve) {
    clearFeedback()
    const note =
      window.prompt(
        approve
          ? 'Catatan persetujuan (opsional):'
          : 'Alasan penolakan (opsional):',
        approve ? 'Disetujui Admin' : 'Ditolak Admin',
      ) ?? ''
    const res = approve
      ? await approveRBACRequest({ idToken, id, note })
      : await rejectRBACRequest({ idToken, id, note })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(
      approve
        ? `Disetujui. member_version baru: ${res.data?.member_version ?? '-'}`
        : 'Permintaan perubahan role ditolak.',
    )
    void loadRbacRequests(rbacFilterDiv)
  }

  async function handleLoadFindings(traceIdValue) {
    const tid = String(traceIdValue ?? findingsTraceId).trim()
    if (!tid) return
    const res = await listAIFindings({ idToken, traceId: tid })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setAiFindings(Array.isArray(res.data) ? res.data : [])
  }

  async function handleRunTrace(e) {
    e.preventDefault()
    clearFeedback()
    if (!tracePeriodId.trim()) {
      setErrorMsg('period_id wajib diisi.')
      return
    }
    const items = traceItemsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    setRunningTrace(true)
    const res = await runAITrace({
      idToken,
      periodId: tracePeriodId,
      items: items.length > 0 ? items : [`period:${tracePeriodId.trim()}`],
      summary: traceSummary || 'Manual AI trace run',
    })
    setRunningTrace(false)
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    const trace = res.data?.trace || null
    setLastTrace(trace)
    setAiFindings(Array.isArray(res.data?.findings) ? res.data.findings : [])
    if (trace?.id) {
      setFindingsTraceId(trace.id)
    }
    setNotice(`AI Trace selesai (depth: ${trace?.trace_depth || '-'}).`)
  }

  async function handleReviewFinding(findingId, decision) {
    clearFeedback()
    const note =
      window.prompt(`Catatan review untuk keputusan ${decision}:`, '') ?? ''
    const res = await reviewAIFinding({
      idToken,
      findingId,
      decision,
      note,
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(`Temuan AI diperbarui ke status ${decision}.`)
    await handleLoadFindings(findingsTraceId)
  }

  async function handleSaveRule(e) {
    e.preventDefault()
    clearFeedback()
    const res = await updateAITraceRules({
      idToken,
      division: ruleDivision,
      rulesJson: { cutoff_day_threshold: Number(ruleThreshold) || 2 },
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(`Aturan AI divisi ${ruleDivision} disimpan.`)
    void loadRules()
  }

  async function handleLoadChecklists() {
    clearFeedback()
    if (!checklistPeriodId.trim()) {
      setErrorMsg('period_id wajib diisi untuk memuat checklist.')
      return
    }
    const res = await listPeriodChecklists({
      idToken,
      periodId: checklistPeriodId.trim(),
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setChecklists(Array.isArray(res.data) ? res.data : [])
  }

  async function handleUpdateChecklist(e) {
    e.preventDefault()
    clearFeedback()
    if (!checklistPeriodId.trim()) {
      setErrorMsg('period_id wajib diisi.')
      return
    }
    const res = await updatePeriodChecklist({
      idToken,
      periodId: checklistPeriodId.trim(),
      payload: {
        division: chkDivision,
        module_key: chkModule,
        status: chkStatus,
        notes: chkNotes.trim(),
      },
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(`Checklist ${chkDivision}/${chkModule} → ${chkStatus}.`)
    setChkNotes('')
    void handleLoadChecklists()
  }

  async function handleRollForward() {
    clearFeedback()
    if (!checklistPeriodId.trim() || !targetPeriodId.trim()) {
      setErrorMsg('period_id sumber dan target wajib diisi.')
      return
    }
    const res = await rollForwardPeriod({
      idToken,
      periodId: checklistPeriodId.trim(),
      targetPeriodId: targetPeriodId.trim(),
    })
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      return
    }
    setNotice(`Roll-forward berhasil ke periode ${targetPeriodId.trim()}.`)
  }

  async function handleLoadExecutive(e) {
    e.preventDefault()
    clearFeedback()
    if (!execPeriodId.trim()) {
      setErrorMsg('period_id wajib diisi.')
      return
    }
    setLoadingExec(true)
    const res = await getExecutiveDashboard({
      idToken,
      periodId: execPeriodId.trim(),
    })
    setLoadingExec(false)
    if (!res.ok) {
      setErrorMsg(formatApiError(res))
      setExecSnapshot(null)
      return
    }
    setExecSnapshot(res.data)
    setNotice('Snapshot Executive LOCKED berhasil dimuat.')
  }

  const activeOperatingMode = operatingMode || rulesMeta?.operating_mode || selectedMode
  const isLeanMode = activeOperatingMode === 'lean'
  const isEnterpriseMode = activeOperatingMode === 'enterprise'
  const metrics = execSnapshot?.metrics_json || null
  const activeRules = Array.isArray(rulesMeta?.rules) ? rulesMeta.rules : []

  return (
    <>
      <div className="subtabs" role="tablist" aria-label="Modul Enterprise">
        {!isExecutive && (
          <>
            {isAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={subTab === 'mode'}
                className={`subtab ${subTab === 'mode' ? 'active' : ''}`}
                onClick={() => setSubTab('mode')}
              >
                Mode Operasi
              </button>
            )}
            {!isLeanMode && (
              <>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'rbac'}
                  className={`subtab ${subTab === 'rbac' ? 'active' : ''}`}
                  onClick={() => setSubTab('rbac')}
                >
                  Delegasi RBAC
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'tracer'}
                  className={`subtab ${subTab === 'tracer' ? 'active' : ''}`}
                  onClick={() => setSubTab('tracer')}
                >
                  AI Tracer &amp; Rules
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={subTab === 'close'}
                  className={`subtab ${subTab === 'close' ? 'active' : ''}`}
                  onClick={() => setSubTab('close')}
                >
                  Checklist &amp; Roll-Forward
                </button>
              </>
            )}
          </>
        )}
        {(isEnterpriseMode || isExecutive) && (
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'executive'}
            className={`subtab ${subTab === 'executive' ? 'active' : ''}`}
            onClick={() => setSubTab('executive')}
          >
            Executive Dashboard
            {isExecutive && <span className="subtab-ro-tag">RO</span>}
          </button>
        )}
      </div>

      {notice && (
        <div className="alert alert-success" role="status">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="alert alert-error" role="alert">
          {errorMsg}
        </div>
      )}

      {subTab === 'mode' && !isExecutive && (
        <section className="dash-card">
          <div className="dash-card-head">
            <div>
              <h2 className="dash-card-title">
                Mode Operasi Perusahaan ({selectedMode.toUpperCase()})
              </h2>
              <p className="dash-card-desc">
                Soft-switch hanya berlaku untuk periode OPEN. Periode LOCKED tetap immutable.
              </p>
            </div>
            <span className="status-badge badge-info" style={{ marginTop: 0 }}>
              {selectedMode.toUpperCase()}
            </span>
          </div>

          <form onSubmit={handleSwitchMode} className="dash-form">
            <div className="dash-form-row">
              <div className="field-group">
                <label htmlFor="ent-mode">Pilih Mode</label>
                <select
                  id="ent-mode"
                  className="dash-select"
                  value={selectedMode}
                  onChange={(e) => setSelectedMode(e.target.value)}
                  disabled={!isAdmin}
                >
                  {OPERATING_MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label} — {m.desc}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="ent-mode-reason">Alasan Perubahan</label>
                <input
                  id="ent-mode-reason"
                  type="text"
                  className="dash-input"
                  value={modeReason}
                  onChange={(e) => setModeReason(e.target.value)}
                  placeholder="Contoh: Naik ke Enterprise untuk 12 divisi"
                  disabled={!isAdmin}
                />
              </div>
            </div>

            {isAdmin && (
              <div className="table-actions">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={savingMode}
                >
                  {savingMode ? 'Menyimpan...' : 'Simpan Mode Operasi'}
                </button>
              </div>
            )}
          </form>

          {activeDivisions.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div className="kpi-label" style={{ marginBottom: 6 }}>
                Divisi Aktif ({activeDivisions.length})
              </div>
              <div className="scope-grid">
                {activeDivisions.map((d) => (
                  <span key={d} className="mono-chip">
                    {displayLabel(d)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {subTab === 'rbac' && !isExecutive && (
        <>
          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2 className="dash-card-title">Ajukan Perubahan Role Divisi</h2>
                <p className="dash-card-desc">
                  Antrean delegasi RBAC dengan TTL 7 hari dan invalidasi sesi (member_version) saat disetujui.
                </p>
              </div>
            </div>
            <form onSubmit={handleSubmitRbac} className="dash-form">
              <div className="dash-form-row-3">
                <div className="field-group">
                  <label htmlFor="rbac-div">Divisi</label>
                  <select
                    id="rbac-div"
                    className="dash-select"
                    value={reqDivision}
                    onChange={(e) => setReqDivision(e.target.value)}
                  >
                    {ENTERPRISE_DIVISIONS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="rbac-target">Target UID</label>
                  <input
                    id="rbac-target"
                    type="text"
                    className="dash-input"
                    value={reqTargetUid}
                    onChange={(e) => setReqTargetUid(e.target.value)}
                    placeholder="firebase_uid target"
                    required
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="rbac-old-scope">Scope Saat Ini</label>
                  <select
                    id="rbac-old-scope"
                    className="dash-select"
                    value={reqOldRoleScope}
                    onChange={(e) => setReqOldRoleScope(e.target.value)}
                  >
                    <option value="viewer">viewer</option>
                    <option value="maker">maker</option>
                    <option value="checker">checker</option>
                  </select>
                </div>
              </div>

              <div className="dash-form-row-3">
                <div className="field-group">
                  <label htmlFor="rbac-new-scope">Role Scope Baru</label>
                  <select
                    id="rbac-new-scope"
                    className="dash-select"
                    value={reqRoleScope}
                    onChange={(e) => setReqRoleScope(e.target.value)}
                  >
                    <option value="maker">maker</option>
                    <option value="checker">checker</option>
                    <option value="viewer">viewer</option>
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="rbac-perms">Permissions (pisahkan koma)</label>
                  <input
                    id="rbac-perms"
                    type="text"
                    className="dash-input"
                    value={reqPermissions}
                    onChange={(e) => setReqPermissions(e.target.value)}
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="rbac-reason">Alasan</label>
                  <input
                    id="rbac-reason"
                    type="text"
                    className="dash-input"
                    value={reqReason}
                    onChange={(e) => setReqReason(e.target.value)}
                    placeholder="Alasan perubahan akses"
                  />
                </div>
              </div>

              <div className="table-actions">
                <button type="submit" className="btn btn-primary btn-sm">
                  Ajukan Perubahan Role
                </button>
              </div>
            </form>
          </section>

          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2 className="dash-card-title">Daftar Permintaan Perubahan Role</h2>
              </div>
              <div className="table-actions">
                <select
                  className="dash-select"
                  style={{ width: 'auto', minWidth: 160 }}
                  value={rbacFilterDiv}
                  onChange={(e) => setRbacFilterDiv(e.target.value)}
                  aria-label="Filter divisi RBAC"
                >
                  <option value="">Semua Divisi</option>
                  {ENTERPRISE_DIVISIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => void loadRbacRequests(rbacFilterDiv)}
                  disabled={loadingRbac}
                >
                  {loadingRbac ? 'Memuat...' : 'Segarkan'}
                </button>
              </div>
            </div>

            {rbacRequests.length === 0 ? (
              <div className="empty-state">
                Belum ada pengajuan perubahan role.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Divisi &amp; Target</th>
                      <th>Perubahan Scope</th>
                      <th>Permissions Baru</th>
                      <th>Status &amp; TTL</th>
                      <th>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rbacRequests.map((r) => (
                      <tr key={r.id}>
                        <td>
                          <strong>{displayLabel(r.division)}</strong>
                          <div>
                            <code className="mono-chip">{shortHash(r.target_uid, 14)}</code>
                          </div>
                          {r.reason && (
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {r.reason}
                            </div>
                          )}
                        </td>
                        <td>
                          {r.old_role_scope || '-'} &rarr; <strong>{r.new_role_scope}</strong>
                        </td>
                        <td style={{ fontSize: 12 }}>
                          {(r.new_permissions || []).join(', ') || '-'}
                        </td>
                        <td>
                          <span
                            className={`status-badge ${RBAC_STATUS_BADGE[r.status] || 'badge-info'}`}
                            style={{ marginTop: 0 }}
                          >
                            {displayLabel(r.status)}
                          </span>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', marginTop: 4 }}>
                            TTL: {formatDateID(r.expires_at)}
                          </div>
                          {r.review_note && (
                            <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                              Catatan: {r.review_note}
                            </div>
                          )}
                        </td>
                        <td>
                          {isAdmin && r.status === 'PENDING_APPROVAL' ? (
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => void handleReviewRbac(r.id, true)}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => void handleReviewRbac(r.id, false)}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                              -
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {subTab === 'tracer' && !isExecutive && (
        <>
          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2 className="dash-card-title">AI Financial Tracer</h2>
                <p className="dash-card-desc">
                  Mode aktif: <strong>{rulesMeta?.operating_mode || selectedMode}</strong> ·
                  Aturan kustom:{' '}
                  <strong>
                    {rulesMeta?.custom_rules_enabled ? 'Aktif' : 'Nonaktif (Mode Lean)'}
                  </strong>
                </p>
              </div>
            </div>

            <form onSubmit={handleRunTrace} className="dash-form">
              <div className="dash-form-row-3">
                <SearchableSelect
                  id="trace-period"
                  label="Periode Fiskal"
                  value={tracePeriodId}
                  onChange={(val) => setTracePeriodId(val)}
                  options={periodOptions}
                  loading={loadingLookups}
                  required
                  placeholder="Pilih Periode Fiskal..."
                  emptyText="Belum ada periode fiskal."
                  showCopyUuid={isAdmin}
                />
                <div className="field-group">
                  <label htmlFor="trace-summary">Ringkasan Trace</label>
                  <input
                    id="trace-summary"
                    type="text"
                    className="dash-input"
                    value={traceSummary}
                    onChange={(e) => setTraceSummary(e.target.value)}
                    placeholder="Contoh: Trace Q4 sebelum close"
                  />
                </div>
                <div className="field-group">
                  <label htmlFor="trace-items">Item Hash (opsional, koma)</label>
                  <input
                    id="trace-items"
                    type="text"
                    className="dash-input"
                    value={traceItemsText}
                    onChange={(e) => setTraceItemsText(e.target.value)}
                    placeholder="jurnal:1,jurnal:2"
                  />
                </div>
              </div>
              <div className="table-actions">
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={runningTrace}
                >
                  {runningTrace ? 'Menjalankan...' : 'Jalankan AI Trace'}
                </button>
              </div>
            </form>

            {lastTrace && (
              <div className="session-info" style={{ marginTop: 14, marginBottom: 0 }}>
                <div className="session-row">
                  <span className="session-label">Trace ID</span>
                  <span className="session-value">
                    <code className="mono-chip">{lastTrace.id}</code>
                  </span>
                </div>
                <div className="session-row">
                  <span className="session-label">Depth / Status</span>
                  <span className="session-value">
                    <strong>{lastTrace.trace_depth}</strong> ·{' '}
                    <span className="status-badge badge-success" style={{ marginTop: 0 }}>
                      {displayLabel(lastTrace.status)}
                    </span>
                  </span>
                </div>
                <div className="session-row">
                  <span className="session-label">State Hash</span>
                  <span className="session-value">
                    <code className="mono-chip">{shortHash(lastTrace.state_hash, 18)}</code>
                  </span>
                </div>
              </div>
            )}
          </section>

          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2 className="dash-card-title">Temuan AI Tracer</h2>
                <p className="dash-card-desc">
                  Review hasil trace sesuai kebijakan Segregation of Duties (SoD).
                </p>
              </div>
              <div className="dash-inline-form">
                <input
                  type="text"
                  className="dash-input"
                  value={findingsTraceId}
                  onChange={(e) => setFindingsTraceId(e.target.value)}
                  placeholder="Trace ID..."
                  style={{ minWidth: 220 }}
                />
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => void handleLoadFindings(findingsTraceId)}
                >
                  Muat Temuan
                </button>
              </div>
            </div>

            {aiFindings.length === 0 ? (
              <div className="empty-state">
                Belum ada temuan AI untuk Trace ID ini.
              </div>
            ) : (
              <div className="table-wrap">
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Divisi &amp; Kategori</th>
                      <th>Deskripsi</th>
                      <th>Severity</th>
                      <th>Status</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {aiFindings.map((f) => (
                      <tr key={f.id}>
                        <td>
                          <strong>{f.division}</strong>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {displayLabel(f.category)}
                          </div>
                        </td>
                        <td>
                          <div>{f.description}</div>
                          {f.review_note && (
                            <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                              Catatan: {f.review_note}
                            </div>
                          )}
                        </td>
                        <td>{f.severity}</td>
                        <td>
                          <span
                            className={`status-badge ${FINDING_STATUS_BADGE[f.status] || 'badge-info'}`}
                            style={{ marginTop: 0 }}
                          >
                            {displayLabel(f.status)}
                          </span>
                        </td>
                        <td>
                          {f.status === 'AI_SUGGESTED' || f.status === 'NEEDS_REVISION' ? (
                            <div className="table-actions">
                              <button
                                type="button"
                                className="btn btn-success btn-sm"
                                onClick={() => void handleReviewFinding(f.id, 'APPROVED')}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="btn btn-warning btn-sm"
                                onClick={() =>
                                  void handleReviewFinding(f.id, 'NEEDS_REVISION')
                                }
                              >
                                Revisi
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger btn-sm"
                                onClick={() => void handleReviewFinding(f.id, 'REJECTED')}
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                              -
                            </span>
                          )}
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
                <h2 className="dash-card-title">Aturan AI Trace per Divisi</h2>
                <p className="dash-card-desc">
                  Dapat diubah pada mode Growth dan Enterprise. Mode Lean bersifat read-only.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveRule} className="dash-form">
              <div className="dash-form-row">
                <div className="field-group">
                  <label htmlFor="rule-div">Divisi Aturan AI</label>
                  <select
                    id="rule-div"
                    className="dash-select"
                    value={ruleDivision}
                    onChange={(e) => setRuleDivision(e.target.value)}
                  >
                    {ENTERPRISE_DIVISIONS.map((d) => (
                      <option key={d.value} value={d.value}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field-group">
                  <label htmlFor="rule-threshold">Threshold Cut-Off (Hari)</label>
                  <input
                    id="rule-threshold"
                    type="number"
                    className="dash-input"
                    min="0"
                    max="30"
                    value={ruleThreshold}
                    onChange={(e) => setRuleThreshold(e.target.value)}
                  />
                </div>
              </div>
              <div className="table-actions">
                <button type="submit" className="btn btn-outline btn-sm">
                  Simpan Aturan AI
                </button>
              </div>
            </form>

            {activeRules.length > 0 && (
              <div className="table-wrap" style={{ marginTop: 14 }}>
                <table className="dash-table">
                  <thead>
                    <tr>
                      <th>Divisi</th>
                      <th>Konfigurasi (JSON)</th>
                      <th>Diperbarui Oleh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeRules.map((rule, idx) => (
                      <tr key={rule.id || `${rule.division}-${idx}`}>
                        <td>
                          <strong>{displayLabel(rule.division)}</strong>
                        </td>
                        <td>
                          <code className="mono-chip">
                            {JSON.stringify(rule.rules_json || {})}
                          </code>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                          {rule.updated_by || '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {subTab === 'close' && !isExecutive && (
        <section className="dash-card">
          <div className="dash-card-head">
            <div>
              <h2 className="dash-card-title">Close Checklist per Divisi &amp; Roll-Forward</h2>
              <p className="dash-card-desc">
                Pantau kesiapan tutup buku setiap divisi sebelum periode dikunci dan di-roll-forward.
              </p>
            </div>
            <div className="dash-inline-form">
              <div style={{ minWidth: 260 }}>
                <SearchableSelect
                  id="chk-source-period"
                  value={checklistPeriodId}
                  onChange={(val) => setChecklistPeriodId(val)}
                  options={periodOptions}
                  loading={loadingLookups}
                  placeholder="Pilih Periode Sumber..."
                  emptyText="Belum ada periode fiskal."
                  showCopyUuid={isAdmin}
                  ariaLabel="Periode Sumber Checklist"
                />
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => void handleLoadChecklists()}
              >
                Muat Checklist
              </button>
            </div>
          </div>

          <form onSubmit={handleUpdateChecklist} className="dash-form">
            <div className="dash-form-row-3">
              <div className="field-group">
                <label htmlFor="chk-div">Divisi</label>
                <select
                  id="chk-div"
                  className="dash-select"
                  value={chkDivision}
                  onChange={(e) => setChkDivision(e.target.value)}
                >
                  {ENTERPRISE_DIVISIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label htmlFor="chk-mod">Module Key</label>
                <input
                  id="chk-mod"
                  type="text"
                  className="dash-input"
                  value={chkModule}
                  onChange={(e) => setChkModule(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label htmlFor="chk-status">Status</label>
                <select
                  id="chk-status"
                  className="dash-select"
                  value={chkStatus}
                  onChange={(e) => setChkStatus(e.target.value)}
                >
                  {CHECKLIST_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {displayLabel(s)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="field-group">
              <label htmlFor="chk-notes">Catatan (opsional)</label>
              <input
                id="chk-notes"
                type="text"
                className="dash-input"
                value={chkNotes}
                onChange={(e) => setChkNotes(e.target.value)}
                placeholder="Keterangan verifikasi atau kendala"
              />
            </div>
            <div className="table-actions">
              <button type="submit" className="btn btn-primary btn-sm">
                Update Checklist
              </button>
            </div>
          </form>

          {checklists.length > 0 ? (
            <div className="table-wrap" style={{ marginTop: 14 }}>
              <table className="dash-table">
                <thead>
                  <tr>
                    <th>Divisi</th>
                    <th>Modul</th>
                    <th>Status</th>
                    <th>Catatan</th>
                    <th>Diperbarui</th>
                  </tr>
                </thead>
                <tbody>
                  {checklists.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{displayLabel(c.division)}</strong>
                      </td>
                      <td>{c.module_key}</td>
                      <td>
                        <span
                          className={`status-badge ${CHECKLIST_STATUS_BADGE[c.status] || 'badge-info'}`}
                          style={{ marginTop: 0 }}
                        >
                          {displayLabel(c.status)}
                        </span>
                      </td>
                      <td style={{ fontSize: 12.5 }}>{c.notes || '-'}</td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {formatDateID(c.updated_at, { withTime: true })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state" style={{ marginTop: 14 }}>
              Belum ada checklist untuk periode ini.
            </div>
          )}

          {isAdmin && (
            <div
              className="dash-form-row action-field-row"
              style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid #f1f5f9' }}
            >
              <SearchableSelect
                id="chk-target-period"
                label="Target Periode (Roll-Forward)"
                value={targetPeriodId}
                onChange={(val) => setTargetPeriodId(val)}
                options={openPeriodOptions}
                loading={loadingLookups}
                placeholder="Pilih Periode Target (Open)..."
                emptyText="Belum ada periode open."
                showCopyUuid={isAdmin}
              />
              <div className="table-actions" style={{ alignItems: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => void handleRollForward()}
                >
                  Jalankan Roll-Forward
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {subTab === 'executive' && (
        <>
          <section className="dash-card">
            <div className="dash-card-head">
              <div>
                <h2 className="dash-card-title">Executive Dashboard (LOCKED Snapshots Only)</h2>
                <p className="dash-card-desc">
                  Menampilkan 6 ringkasan grafik finansial deterministik dari snapshot periode terkunci.
                </p>
              </div>
              <form onSubmit={handleLoadExecutive} className="dash-inline-form">
                <div style={{ minWidth: 260 }}>
                  <SearchableSelect
                    id="exec-period"
                    value={execPeriodId}
                    onChange={(val) => setExecPeriodId(val)}
                    options={lockedPeriodOptions}
                    loading={loadingLookups}
                    required
                    placeholder="Pilih Periode Terkunci..."
                    emptyText="Belum ada periode fiskal."
                    showCopyUuid={isAdmin}
                    ariaLabel="Periode Executive Dashboard"
                  />
                </div>
                <button
                  type="submit"
                  className="btn btn-primary btn-sm"
                  disabled={loadingExec}
                >
                  {loadingExec ? 'Memuat...' : 'Muat Snapshot'}
                </button>
              </form>
            </div>

            {execSnapshot && (
              <div className="session-info" style={{ marginBottom: 0 }}>
                <div className="session-row">
                  <span className="session-label">Versi Snapshot</span>
                  <span className="session-value">v{execSnapshot.version}</span>
                </div>
                <div className="session-row">
                  <span className="session-label">State Hash</span>
                  <span className="session-value">
                    <code className="mono-chip">
                      {shortHash(execSnapshot.state_hash, 18)}
                    </code>
                  </span>
                </div>
                <div className="session-row">
                  <span className="session-label">Dikunci Pada</span>
                  <span className="session-value">
                    {formatDateID(execSnapshot.locked_at, { withTime: true })}
                  </span>
                </div>
              </div>
            )}
          </section>

          {metrics ? (
            <div className="grid-2">
              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  1. Waterfall Cash Flow
                </h3>
                <div className="session-info" style={{ marginBottom: 0 }}>
                  <div className="session-row">
                    <span className="session-label">Net Income</span>
                    <span className="session-value">
                      {formatDecimalString(metrics.waterfall_cash_flow?.net_income)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Operating Cash Flow</span>
                    <span className="session-value">
                      {formatDecimalString(
                        metrics.waterfall_cash_flow?.operating_cash_flow,
                      )}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Ending Cash</span>
                    <span className="session-value">
                      <strong>
                        {formatDecimalString(metrics.waterfall_cash_flow?.ending_cash)}
                      </strong>
                    </span>
                  </div>
                </div>
              </section>

              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  2. Margin Trend (QoQ / YoY)
                </h3>
                <div className="session-info" style={{ marginBottom: 0 }}>
                  <div className="session-row">
                    <span className="session-label">GPM / OPM / NPM</span>
                    <span className="session-value">
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.gpm_bps)} /{' '}
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.opm_bps)} /{' '}
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.npm_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Revenue QoQ / YoY</span>
                    <span className="session-value">
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.revenue_qoq_bps)} /{' '}
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.revenue_yoy_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Net Income QoQ / YoY</span>
                    <span className="session-value">
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.net_income_qoq_bps)} /{' '}
                      {bpsToPercent(metrics.margin_trend_qoq_yoy?.net_income_yoy_bps)}
                    </span>
                  </div>
                </div>
              </section>

              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  3. Balance Sheet &amp; Leverage
                </h3>
                <div className="session-info" style={{ marginBottom: 0 }}>
                  <div className="session-row">
                    <span className="session-label">Total Assets</span>
                    <span className="session-value">
                      {formatDecimalString(metrics.balance_sheet_leverage?.total_assets)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Liabilities / Equity</span>
                    <span className="session-value">
                      {formatDecimalString(
                        metrics.balance_sheet_leverage?.total_liabilities,
                      )}{' '}
                      / {formatDecimalString(metrics.balance_sheet_leverage?.total_equity)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">DAR / DER</span>
                    <span className="session-value">
                      {bpsToPercent(metrics.balance_sheet_leverage?.dar_bps)} /{' '}
                      {bpsToPercent(metrics.balance_sheet_leverage?.der_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Balance Check</span>
                    <span className="session-value">
                      <span
                        className={`status-badge ${
                          metrics.balance_sheet_leverage?.balanced
                            ? 'badge-success'
                            : 'badge-error'
                        }`}
                        style={{ marginTop: 0 }}
                      >
                        {metrics.balance_sheet_leverage?.balanced
                          ? 'SEIMBANG'
                          : 'TIDAK SEIMBANG'}
                      </span>
                    </span>
                  </div>
                </div>
              </section>

              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  4. DuPont ROE Tree
                </h3>
                <div className="session-info" style={{ marginBottom: 0 }}>
                  <div className="session-row">
                    <span className="session-label">ROE / Check</span>
                    <span className="session-value">
                      <strong>{bpsToPercent(metrics.dupont_tree?.roe_bps)}</strong> /{' '}
                      {bpsToPercent(metrics.dupont_tree?.dupont_check_roe_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Net Profit Margin (NPM)</span>
                    <span className="session-value">
                      {bpsToPercent(metrics.dupont_tree?.npm_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Asset Turnover (TATO)</span>
                    <span className="session-value">
                      {bpsToRatio(metrics.dupont_tree?.tato_bps)}
                    </span>
                  </div>
                  <div className="session-row">
                    <span className="session-label">Equity Multiplier</span>
                    <span className="session-value">
                      {bpsToRatio(metrics.dupont_tree?.equity_multiplier_bps)}
                    </span>
                  </div>
                </div>
              </section>

              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  5. AI Anomaly Heatmap
                </h3>
                {Object.keys(metrics.ai_anomaly_heatmap?.findings_by_division || {})
                  .length === 0 ? (
                  <div className="empty-state">Tidak ada temuan anomali per divisi.</div>
                ) : (
                  <div className="table-wrap">
                    <table className="dash-table">
                      <thead>
                        <tr>
                          <th>Divisi</th>
                          <th className="num">Jumlah Temuan</th>
                        </tr>
                      </thead>
                      <tbody>
                        {Object.entries(
                          metrics.ai_anomaly_heatmap.findings_by_division,
                        ).map(([div, count]) => (
                          <tr key={div}>
                            <td>{div}</td>
                            <td className="num">
                              <strong>{count}</strong>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="dash-card">
                <h3 className="dash-card-title" style={{ marginBottom: 10 }}>
                  6. Cash Runway Forecast 1Q
                </h3>
                <div className="grid-3">
                  <div className="scenario-card">
                    <div className="scenario-title">Low</div>
                    <div style={{ fontWeight: 700 }}>
                      {formatDecimalString(metrics.cash_runway_forecast_1q?.low)}
                    </div>
                  </div>
                  <div className="scenario-card">
                    <div className="scenario-title">Base</div>
                    <div style={{ fontWeight: 700 }}>
                      {formatDecimalString(metrics.cash_runway_forecast_1q?.base)}
                    </div>
                  </div>
                  <div className="scenario-card">
                    <div className="scenario-title">High</div>
                    <div style={{ fontWeight: 700 }}>
                      {formatDecimalString(metrics.cash_runway_forecast_1q?.high)}
                    </div>
                  </div>
                </div>
              </section>
            </div>
          ) : (
            <section className="dash-card">
              <div className="empty-state">
                Masukkan period_id berstatus LOCKED untuk menampilkan 6 chart eksekutif.
              </div>
            </section>
          )}
        </>
      )}
    </>
  )
}
