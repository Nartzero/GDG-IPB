import { displayLabel } from '../../utils/displayLabel'
import { useCallback, useEffect, useState } from 'react'
import {
  approveMemberByEmail,
  listMembers,
  listNameChangeRequests,
  reviewNameChangeRequest,
  revokeMemberByEmail,
  rotateCodeManual,
} from '../../services/apiService'
import { formatDateID } from '../../utils/money'

const ALL_SCOPES = ['sales', 'procurement', 'treasury', 'assets']

const STATUS_TABS = [
  { id: 'pending', label: 'Menunggu (Pending)' },
  { id: 'active', label: 'Aktif' },
  { id: 'revoked', label: 'Dicabut' },
  { id: '', label: 'Semua' },
]

const STATUS_BADGE = {
  pending: 'badge-warning',
  active: 'badge-success',
  revoked: 'badge-error',
}

export default function MembersCodesTab({ idToken, defaultCompanyName = '' }) {
  const [members, setMembers] = useState([])
  const [nameRequests, setNameRequests] = useState([])
  const [statusFilter, setStatusFilter] = useState('pending')
  const [loadingMembers, setLoadingMembers] = useState(false)

  const [approveForm, setApproveForm] = useState({
    email: '',
    userCode: '',
    role: 'staff',
    scopes: ['sales'],
    broadcastOptedIn: true,
  })
  const [revokeEmail, setRevokeEmail] = useState('')
  const [rotateForm, setRotateForm] = useState({
    companyName: defaultCompanyName,
    recipientsText: '',
  })

  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [rotationResult, setRotationResult] = useState(null)

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true)
    const [res, reqRes] = await Promise.all([
      listMembers({ idToken, status: statusFilter }),
      listNameChangeRequests({ idToken, status: 'pending' }),
    ])
    setLoadingMembers(false)
    if (!res.ok) {
      setMembers([])
      setError(res.error)
      return
    }
    setMembers(Array.isArray(res.data) ? res.data : [])
    setNameRequests(reqRes.ok && Array.isArray(reqRes.data) ? reqRes.data : [])
  }, [idToken, statusFilter])

  async function handleReviewNameRequest(reqItem, action) {
    let note = ''
    if (action === 'reject') {
      note = window.prompt(`Alasan penolakan untuk ${reqItem.email} (opsional):`, '') ?? ''
    }
    setError('')
    setNotice('')
    setBusy(`name-${reqItem.id}`)
    const res = await reviewNameChangeRequest({
      idToken,
      id: reqItem.id,
      action,
      note,
    })
    setBusy('')
    if (!res.ok) return setError(res.error)
    setNotice(
      action === 'approve'
        ? `Perubahan nama ${reqItem.email} menjadi "${reqItem.requested_name}" disetujui.`
        : `Permintaan ubah nama ${reqItem.email} ditolak.`,
    )
    await loadMembers()
  }

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadMembers()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadMembers])

  function toggleScope(scope) {
    setApproveForm((prev) => ({
      ...prev,
      scopes: prev.scopes.includes(scope)
        ? prev.scopes.filter((s) => s !== scope)
        : [...prev.scopes, scope],
    }))
  }

  function prefillApprove(member) {
    setApproveForm({
      email: member.email || '',
      userCode: member.user_code || '',
      role: member.role === 'supervisor' ? 'supervisor' : member.role === 'admin' ? 'admin' : 'staff',
      scopes:
        Array.isArray(member.scopes) && member.scopes.length > 0
          ? member.scopes
          : ['sales'],
      broadcastOptedIn: true,
    })
    setError('')
    setNotice(`Email ${member.email} dipilih. Klik "Setujui & Aktifkan" untuk ACC.`)
  }

  async function handleApprove(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    setBusy('approve')
    const res = await approveMemberByEmail({
      idToken,
      email: approveForm.email,
      userCode: approveForm.userCode,
      role: approveForm.role,
      scopes: approveForm.role === 'staff' ? approveForm.scopes : ALL_SCOPES,
      broadcastOptedIn: approveForm.broadcastOptedIn,
    })
    setBusy('')
    if (!res.ok) return setError(res.error)
    setNotice(
      `Anggota ${approveForm.email} berhasil disetujui sebagai ${approveForm.role} (status: active).`,
    )
    setApproveForm({
      email: '',
      userCode: '',
      role: 'staff',
      scopes: ['sales'],
      broadcastOptedIn: true,
    })
    await loadMembers()
  }

  async function handleQuickRevoke(email) {
    if (!email) return
    if (!window.confirm(`Cabut akses pengguna ${email}?`)) return
    setError('')
    setNotice('')
    setBusy(`revoke-${email}`)
    const res = await revokeMemberByEmail({ idToken, email })
    setBusy('')
    if (!res.ok) return setError(res.error)
    setNotice(`Akses pengguna ${email} dicabut (cache BE langsung di-invalidate).`)
    await loadMembers()
  }

  async function handleRevokeSubmit(event) {
    event.preventDefault()
    if (!revokeEmail.trim()) return
    await handleQuickRevoke(revokeEmail.trim())
    setRevokeEmail('')
  }

  async function handleRotate(event) {
    event.preventDefault()
    const recipients = rotateForm.recipientsText
      .split(/[\s,;]+/)
      .map((item) => item.trim())
      .filter(Boolean)

    if (recipients.length === 0) {
      setError('Masukkan minimal 1 alamat email penerima broadcast.')
      return
    }

    setError('')
    setNotice('')
    setRotationResult(null)
    setBusy('rotate')
    const res = await rotateCodeManual({
      idToken,
      companyName: rotateForm.companyName,
      recipients,
    })
    setBusy('')
    if (!res.ok) return setError(res.error)
    setRotationResult(res.data)
    setNotice('Rotasi kode manual anti-bocor berhasil dijalankan & disiarkan via Resend.')
  }

  return (
    <>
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

      {nameRequests.length > 0 && (
        <section className="dash-card">
          <div className="dash-card-head">
            <div>
              <h2 className="dash-card-title">Permintaan Ubah Nama</h2>
              <p className="dash-card-desc">
                Setujui atau tolak permintaan perubahan nama dari pengguna.
              </p>
            </div>
            <span className="status-badge badge-warning" style={{ marginTop: 0 }}>
              {nameRequests.length} Menunggu
            </span>
          </div>

          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Nama Saat Ini</th>
                  <th>Nama Diajukan</th>
                  <th>Tanggal</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {nameRequests.map((reqItem) => (
                  <tr key={reqItem.id}>
                    <td>
                      <code className="mono-chip">{reqItem.email}</code>
                    </td>
                    <td>{reqItem.current_name || '-'}</td>
                    <td>
                      <strong>{reqItem.requested_name}</strong>
                    </td>
                    <td>{formatDateID(reqItem.created_at)}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="btn btn-success btn-sm"
                          onClick={() => handleReviewNameRequest(reqItem, 'approve')}
                          disabled={busy === `name-${reqItem.id}`}
                        >
                          Setujui
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleReviewNameRequest(reqItem, 'reject')}
                          disabled={busy === `name-${reqItem.id}`}
                        >
                          Tolak
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Daftar Pengguna & Pengajuan Masuk</h2>
            <p className="dash-card-desc">
              Kelola pengajuan bergabung dan status akses pengguna.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadMembers}
            disabled={loadingMembers}
          >
            {loadingMembers ? 'Memuat...' : 'Muat Ulang'}
          </button>
        </div>

        <div className="subtabs" role="tablist" aria-label="Filter status anggota">
          {STATUS_TABS.map((t) => (
            <button
              key={t.id || 'all'}
              type="button"
              role="tab"
              aria-selected={statusFilter === t.id}
              className={`subtab ${statusFilter === t.id ? 'active' : ''}`}
              onClick={() => setStatusFilter(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {members.length === 0 ? (
          <div className="empty-state">
            {loadingMembers
              ? 'Memuat daftar pengguna...'
              : 'Belum ada pengguna pada filter status ini.'}
          </div>
        ) : (
          <div className="table-wrap">
            <table className="dash-table">
              <thead>
                <tr>
                  <th>Nama Lengkap</th>
                  <th>Email</th>
                  <th>User Code</th>
                  <th>Role</th>
                  <th>Status</th>
                  <th>Bergabung</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={`${m.company_id}_${m.firebase_uid}`}>
                    <td>{m.display_name || '-'}</td>
                    <td>
                      <code className="mono-chip">{m.email}</code>
                    </td>
                    <td>
                      <code className="mono-chip">{m.user_code || '-'}</code>
                    </td>
                    <td>{displayLabel(m.role)}</td>
                    <td>
                      <span
                        className={`status-badge ${STATUS_BADGE[m.status] ?? 'badge-info'}`}
                        style={{ marginTop: 0 }}
                      >
                        {displayLabel(m.status)}
                      </span>
                    </td>
                    <td>{formatDateID(m.joined_at)}</td>
                    <td>
                      <div className="table-actions">
                        {m.status !== 'active' && (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => prefillApprove(m)}
                          >
                            ACC / Atur Role
                          </button>
                        )}
                        {m.status === 'active' && m.role !== 'admin' && (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleQuickRevoke(m.email)}
                            disabled={busy === `revoke-${m.email}`}
                          >
                            Cabut
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid-2">
        <section className="dash-card">
          <div>
            <h2 className="dash-card-title">Setujui Anggota</h2>
          </div>

          <form className="dash-form" onSubmit={handleApprove}>
            <div className="dash-form-row">
              <div className="field">
                <label className="field-label" htmlFor="ap-email">
                  Email Anggota
                </label>
                <input
                  id="ap-email"
                  type="email"
                  className="dash-input"
                  placeholder="staf@perusahaan.com"
                  value={approveForm.email}
                  onChange={(e) =>
                    setApproveForm((p) => ({ ...p, email: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="ap-code">
                  User Code <span className="field-optional">(opsional)</span>
                </label>
                <input
                  id="ap-code"
                  className="dash-input field-mono"
                  placeholder="Otomatis jika kosong"
                  value={approveForm.userCode}
                  onChange={(e) =>
                    setApproveForm((p) => ({ ...p, userCode: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="ap-role">
                Peran (Role)
              </label>
              <select
                id="ap-role"
                className="dash-select"
                value={approveForm.role}
                onChange={(e) =>
                  setApproveForm((p) => ({ ...p, role: e.target.value }))
                }
              >
                <option value="staff">Staff</option>
                <option value="supervisor">Supervisor</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            {approveForm.role === 'staff' && (
              <div className="field">
                <span className="field-label">Scopes Operasional</span>
                <div className="scope-grid">
                  {ALL_SCOPES.map((scope) => (
                    <label key={scope} className="scope-chip">
                      <input
                        type="checkbox"
                        checked={approveForm.scopes.includes(scope)}
                        onChange={() => toggleScope(scope)}
                      />
                      <span>{scope}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            <label className="scope-chip" style={{ alignSelf: 'flex-start' }}>
              <input
                type="checkbox"
                checked={approveForm.broadcastOptedIn}
                onChange={(e) =>
                  setApproveForm((p) => ({
                    ...p,
                    broadcastOptedIn: e.target.checked,
                  }))
                }
              />
              <span>Masukkan ke daftar broadcast kode Resend</span>
            </label>

            <div>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={busy === 'approve'}
              >
                {busy === 'approve' ? 'Memproses...' : 'Setujui & Aktifkan'}
              </button>
            </div>
          </form>
        </section>

        <div className="dash-form" style={{ gap: 16 }}>
          <section className="dash-card">
            <div>
              <h2 className="dash-card-title">Rotasi Kode Manual (Anti-Bocor)</h2>
              <p className="dash-card-desc">
                Perbarui kode perusahaan dan kirimkan ke daftar email penerima.
              </p>
            </div>

            <form className="dash-form" onSubmit={handleRotate}>
              <div className="field">
                <label className="field-label" htmlFor="rot-company">
                  Nama Perusahaan
                </label>
                <input
                  id="rot-company"
                  className="dash-input"
                  placeholder="PT Aruna Nusantara"
                  value={rotateForm.companyName}
                  onChange={(e) =>
                    setRotateForm((p) => ({ ...p, companyName: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="rot-recipients">
                  Email Penerima (pisahkan dengan koma/baris)
                </label>
                <textarea
                  id="rot-recipients"
                  className="dash-textarea"
                  placeholder="staf1@perusahaan.com, staf2@perusahaan.com"
                  value={rotateForm.recipientsText}
                  onChange={(e) =>
                    setRotateForm((p) => ({
                      ...p,
                      recipientsText: e.target.value,
                    }))
                  }
                  required
                />
              </div>
              <div>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy === 'rotate'}
                >
                  {busy === 'rotate'
                    ? 'Merotasi & Mengirim...'
                    : 'Rotasi Kode & Broadcast'}
                </button>
              </div>
            </form>

            {rotationResult && (
              <div className="session-info" style={{ marginBottom: 0 }}>
                <div className="session-row">
                  <span className="session-label">Cycle ID</span>
                  <span className="session-value">
                    <code className="mono-chip">{rotationResult.cycle_id}</code>
                  </span>
                </div>
                <div className="session-row">
                  <span className="session-label">Terkirim / Penerima</span>
                  <span className="session-value">
                    {rotationResult.sent_count} / {rotationResult.recipient_count}
                  </span>
                </div>
              </div>
            )}
          </section>

          <section className="dash-card">
            <div>
              <h2 className="dash-card-title">Cabut Akses Anggota</h2>
            </div>
            <form className="dash-inline-form" onSubmit={handleRevokeSubmit}>
              <div className="field">
                <label className="field-label" htmlFor="rev-email">
                  Email Anggota
                </label>
                <input
                  id="rev-email"
                  type="email"
                  className="dash-input"
                  placeholder="staf@perusahaan.com"
                  value={revokeEmail}
                  onChange={(e) => setRevokeEmail(e.target.value)}
                  required
                />
              </div>
              <button
                type="submit"
                className="btn btn-danger"
                disabled={busy.startsWith('revoke')}
              >
                {busy.startsWith('revoke') ? 'Mencabut...' : 'Cabut Akses'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </>
  )
}
