import { useCallback, useEffect, useState } from 'react'
import {
  createTask,
  listTasks,
  reviewTask,
  submitTask,
  warnTask,
} from '../../services/apiService'
import { formatDateID } from '../../utils/money'
import { getEffectiveRole } from '../../utils/rbac'

const STATUS_META = {
  pending: { label: 'Belum Dikerjakan', cls: 'task-badge-pending', icon: '•' },
  submitted: { label: 'Menunggu Review', cls: 'task-badge-submitted', icon: '⏳' },
  approved: { label: 'Disetujui', cls: 'task-badge-approved', icon: '✓' },
  revision: { label: 'Perlu Revisi', cls: 'task-badge-revision', icon: '!' },
  rejected: { label: 'Tidak Disetujui', cls: 'task-badge-rejected', icon: '✕' },
}

export default function TasksTab({ idToken, session, onTaskChanged }) {
  const isAdmin = getEffectiveRole(session) === 'admin'
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(false)
  const [filter, setFilter] = useState(isAdmin ? 'all' : 'todo')
  const [showForm, setShowForm] = useState(false)
  const [busyId, setBusyId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [form, setForm] = useState({
    title: '',
    description: '',
    assigned_role: 'staff',
    assigned_email: '',
    due_date: '',
  })

  const loadTasks = useCallback(async () => {
    setLoading(true)
    setError('')
    const res = await listTasks(idToken)
    setLoading(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setTasks(Array.isArray(res.data) ? res.data : [])
  }, [idToken])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadTasks()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadTasks])

  async function handleCreateTask(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    if (form.title.trim().length < 3) {
      setError('Judul tugas minimal 3 karakter.')
      return
    }
    setBusyId('create')
    const res = await createTask({ idToken, payload: form })
    setBusyId('')
    if (!res.ok) {
      setError(res.error)
      return
    }
    setForm({
      title: '',
      description: '',
      assigned_role: 'staff',
      assigned_email: '',
      due_date: '',
    })
    setShowForm(false)
    setNotice('Tugas baru berhasil dibuat dan notifikasi dikirim.')
    await loadTasks()
    onTaskChanged?.()
  }

  async function handleWarn(task) {
    const message =
      window.prompt(
        `Pesan peringatan untuk tugas "${task.title}":`,
        `Harap segera selesaikan tugas "${task.title}".`,
      ) ?? ''
    if (!message.trim()) return
    setError('')
    setNotice('')
    setBusyId(`warn-${task.id}`)
    const res = await warnTask({ idToken, id: task.id, message: message.trim() })
    setBusyId('')
    if (!res.ok) return setError(res.error)
    setNotice(`Peringatan terkirim untuk tugas "${task.title}".`)
    await loadTasks()
    onTaskChanged?.()
  }

  async function handleSubmitTask(task) {
    const note =
      window.prompt(`Catatan penyelesaian tugas "${task.title}" (opsional):`, '') ?? ''
    setError('')
    setNotice('')
    setBusyId(`submit-${task.id}`)
    const res = await submitTask({ idToken, id: task.id, note: note.trim() })
    setBusyId('')
    if (!res.ok) return setError(res.error)
    setNotice(`Tugas "${task.title}" berhasil diajukan ke Admin.`)
    await loadTasks()
    onTaskChanged?.()
  }

  async function handleReview(task, status) {
    let note = ''
    if (status === 'revision' || status === 'rejected') {
      note = window.prompt(`Catatan untuk status "${STATUS_META[status].label}":`, '') ?? ''
    }
    setError('')
    setNotice('')
    setBusyId(`rev-${task.id}`)
    const res = await reviewTask({ idToken, id: task.id, status, note: note.trim() })
    setBusyId('')
    if (!res.ok) return setError(res.error)
    setNotice(`Status tugas "${task.title}" diperbarui menjadi ${STATUS_META[status].label}.`)
    await loadTasks()
    onTaskChanged?.()
  }

  const filteredTasks = tasks.filter((t) => {
    if (filter === 'todo') return t.status === 'pending' || t.status === 'revision'
    if (filter === 'submitted') return t.status === 'submitted'
    if (filter === 'done') return t.status === 'approved'
    if (filter === 'rejected') return t.status === 'rejected'
    return true
  })

  return (
    <section className="dash-card">
      <div className="dash-card-head">
        <div>
          <h2 className="dash-card-title">
            {isAdmin ? 'Manajemen Tugas' : 'Daftar Tugas Saya'}
          </h2>
          <p className="dash-card-desc">
            {isAdmin
              ? 'Bagikan tugas berdasarkan role atau email, kirim peringatan, dan tinjau hasil.'
              : 'Lihat tugas yang diberikan dan ajukan penyelesaian untuk ditinjau Admin.'}
          </p>
        </div>
        <div className="table-actions">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={loadTasks}
            disabled={loading}
          >
            {loading ? 'Memuat...' : 'Muat Ulang'}
          </button>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowForm((p) => !p)}
            >
              {showForm ? 'Tutup Form' : '+ Buat Tugas'}
            </button>
          )}
        </div>
      </div>

      <div className="subtabs" role="tablist" aria-label="Filter tugas">
        {!isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'todo'}
            className={`subtab ${filter === 'todo' ? 'active' : ''}`}
            onClick={() => setFilter('todo')}
          >
            Belum Dikerjakan
          </button>
        )}
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'all'}
          className={`subtab ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          Semua ({tasks.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'submitted'}
          className={`subtab ${filter === 'submitted' ? 'active' : ''}`}
          onClick={() => setFilter('submitted')}
        >
          Menunggu Review
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'done'}
          className={`subtab ${filter === 'done' ? 'active' : ''}`}
          onClick={() => setFilter('done')}
        >
          Disetujui
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={filter === 'rejected'}
          className={`subtab ${filter === 'rejected' ? 'active' : ''}`}
          onClick={() => setFilter('rejected')}
        >
          Ditolak
        </button>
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

      {isAdmin && showForm && (
        <form className="dash-form" onSubmit={handleCreateTask}>
          <div className="dash-form-row">
            <div className="field">
              <label className="field-label" htmlFor="task-title">
                Judul Tugas
              </label>
              <input
                id="task-title"
                className="dash-input"
                placeholder="Contoh: Rekonsiliasi Kas Bulanan"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="task-role">
                Target Role
              </label>
              <select
                id="task-role"
                className="dash-select"
                value={form.assigned_role}
                onChange={(e) =>
                  setForm((p) => ({ ...p, assigned_role: e.target.value }))
                }
              >
                <option value="staff">Staff</option>
                <option value="supervisor">Supervisor</option>
              </select>
            </div>
          </div>

          <div className="dash-form-row">
            <div className="field">
              <label className="field-label" htmlFor="task-email">
                Email Karyawan Spesifik <span className="field-optional">(opsional)</span>
              </label>
              <input
                id="task-email"
                type="email"
                className="dash-input"
                placeholder="Kosongkan untuk semua anggota role tersebut"
                value={form.assigned_email}
                onChange={(e) =>
                  setForm((p) => ({ ...p, assigned_email: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="task-due">
                Batas Waktu <span className="field-optional">(opsional)</span>
              </label>
              <input
                id="task-due"
                type="date"
                className="dash-input"
                value={form.due_date}
                onChange={(e) => setForm((p) => ({ ...p, due_date: e.target.value }))}
              />
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="task-desc">
              Deskripsi Tugas
            </label>
            <textarea
              id="task-desc"
              className="dash-textarea"
              rows={2}
              placeholder="Rincian pekerjaan yang harus diselesaikan..."
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </div>

          <div>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={busyId === 'create'}
            >
              {busyId === 'create' ? 'Menyimpan...' : 'Kirim Tugas'}
            </button>
          </div>
        </form>
      )}

      {filteredTasks.length === 0 ? (
        <div className="empty-state">
          {loading ? 'Memuat daftar tugas...' : 'Belum ada tugas pada kategori ini.'}
        </div>
      ) : (
        <div className="table-wrap">
          <table className="dash-table">
            <thead>
              <tr>
                <th>Tugas</th>
                <th>Target</th>
                <th>Batas</th>
                <th>Status</th>
                <th>Catatan</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredTasks.map((t) => {
                const meta = STATUS_META[t.status] ?? STATUS_META.pending
                return (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.title}</div>
                      {t.description && (
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>
                          {t.description}
                        </div>
                      )}
                      {t.warn_count > 0 && (
                        <div style={{ fontSize: 11, color: '#b45309', marginTop: 2 }}>
                          Diperingatkan {t.warn_count}×
                        </div>
                      )}
                    </td>
                    <td>
                      <div>{t.assigned_role}</div>
                      {t.assigned_email && (
                        <code className="mono-chip">{t.assigned_email}</code>
                      )}
                    </td>
                    <td>{t.due_date ? formatDateID(t.due_date) : '-'}</td>
                    <td>
                      <span className={`task-badge ${meta.cls}`}>
                        <span aria-hidden="true">{meta.icon}</span>
                        <span>{meta.label}</span>
                      </span>
                    </td>
                    <td>
                      {t.review_note ? (
                        <div style={{ fontSize: 12 }}>{t.review_note}</div>
                      ) : t.submission_note ? (
                        <div style={{ fontSize: 12, color: '#475569' }}>
                          {t.submission_note}
                        </div>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      <div className="table-actions">
                        {!isAdmin && (t.status === 'pending' || t.status === 'revision') && (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleSubmitTask(t)}
                            disabled={busyId === `submit-${t.id}`}
                          >
                            {t.status === 'revision' ? 'Ajukan Ulang' : 'Selesai'}
                          </button>
                        )}
                        {isAdmin && t.status !== 'approved' && (
                          <>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => handleWarn(t)}
                              disabled={busyId === `warn-${t.id}`}
                            >
                              Peringatkan
                            </button>
                            <button
                              type="button"
                              className="btn btn-success btn-sm"
                              onClick={() => handleReview(t, 'approved')}
                              disabled={busyId === `rev-${t.id}`}
                            >
                              Setujui
                            </button>
                            <button
                              type="button"
                              className="btn btn-warning btn-sm"
                              onClick={() => handleReview(t, 'revision')}
                              disabled={busyId === `rev-${t.id}`}
                            >
                              Revisi
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleReview(t, 'rejected')}
                              disabled={busyId === `rev-${t.id}`}
                            >
                              Tolak
                            </button>
                          </>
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
  )
}
