import { useCallback, useEffect, useState } from 'react'
import {
  getAISettings,
  resetAICustomRules,
  updateAISettings,
} from '../../services/apiService'

const AI_QUESTIONS = [
  { key: 'high_value_anomaly', label: 'Deteksi transaksi bernilai besar / tidak wajar' },
  { key: 'cashflow_reconciliation', label: 'Pemeriksaan kecocokan arus kas & saldo' },
  { key: 'journal_compliance', label: 'Pengawasan kepatuhan jurnal & dual-approval' },
  { key: 'ar_aging_risk', label: 'Evaluasi risiko piutang macet (AR)' },
  { key: 'ap_due_risk', label: 'Evaluasi kewajiban utang jatuh tempo (AP)' },
  { key: 'opex_consistency', label: 'Konsistensi pengeluaran operasional (Opex)' },
  { key: 'duplicate_detection', label: 'Deteksi duplikasi atau transaksi berulang mencurigakan' },
  { key: 'forecast_conservatism', label: 'Kehati-hatian proyeksi arus kas 1Q (konservatif)' },
  { key: 'finding_sensitivity', label: 'Ketatnya pelaporan temuan berisiko sedang/rendah' },
  { key: 'internal_control_advice', label: 'Penekanan rekomendasi kontrol internal & korektif' },
]

const SCALE_OPTIONS = [
  { value: 1, label: 'Sangat Tidak Penting' },
  { value: 2, label: 'Tidak Penting' },
  { value: 3, label: 'Cukup Penting' },
  { value: 4, label: 'Penting' },
  { value: 5, label: 'Sangat Penting' },
]

export default function AISettingsPanel({ idToken, operatingMode = 'lean', health, loadingStatus, onRefreshStatus }) {
  const isLeanMode = operatingMode === 'lean'
  const [loading, setLoading] = useState(false)
  const [settings, setSettings] = useState(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [apiKeyInput, setApiKeyInput] = useState('')
  const [showApiKey, setShowApiKey] = useState(false)
  const [savingKey, setSavingKey] = useState(false)

  const [questionnaire, setQuestionnaire] = useState({})
  const [customDescription, setCustomDescription] = useState('')
  const [savingRules, setSavingRules] = useState(false)

  const loadSettings = useCallback(async () => {
    if (!idToken || isLeanMode) return
    setLoading(true)
    setError('')
    const res = await getAISettings(idToken)
    setLoading(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    const data = res.data || {}
    setSettings(data)
    setQuestionnaire(data.questionnaire || {})
    setCustomDescription(data.custom_description || '')
  }, [idToken, isLeanMode])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void loadSettings()
    }, 0)
    return () => window.clearTimeout(id)
  }, [loadSettings])

  async function handleSaveApiKey(event) {
    event.preventDefault()
    setError('')
    setNotice('')
    const trimmed = apiKeyInput.trim()
    if (!trimmed) {
      setError('Masukkan API Key Gemini terlebih dahulu.')
      return
    }
    setSavingKey(true)
    const res = await updateAISettings({ idToken, geminiApiKey: trimmed })
    setSavingKey(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setSettings(res.data)
    setApiKeyInput('')
    setNotice('API Key Gemini kustom berhasil disimpan.')
  }

  async function handleClearApiKey() {
    setError('')
    setNotice('')
    setSavingKey(true)
    const res = await updateAISettings({ idToken, geminiApiKey: '' })
    setSavingKey(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setSettings(res.data)
    setApiKeyInput('')
    setNotice('API Key Gemini dikembalikan ke pengaturan default server.')
  }

  function handleSelectScore(key, score) {
    setQuestionnaire((prev) => ({ ...prev, [key]: score }))
  }

  async function handleSaveRules(event) {
    event.preventDefault()
    setError('')
    setNotice('')

    const missing = AI_QUESTIONS.some(
      (q) => !questionnaire[q.key] || questionnaire[q.key] < 1 || questionnaire[q.key] > 5,
    )
    if (missing) {
      setError('Seluruh 10 pertanyaan kuisioner wajib diisi.')
      return
    }

    const cleanDesc = customDescription.trim()
    if (cleanDesc.length < 20) {
      setError('Deskripsi rinci aturan AI wajib diisi minimal 20 karakter.')
      return
    }

    setSavingRules(true)
    const res = await updateAISettings({
      idToken,
      useCustomRules: true,
      questionnaire,
      customDescription: cleanDesc,
    })
    setSavingRules(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setSettings(res.data)
    setNotice('Aturan AI kustom berhasil disimpan dan aktif digunakan.')
  }

  async function handleResetRules() {
    setError('')
    setNotice('')
    setSavingRules(true)
    const res = await resetAICustomRules(idToken)
    setSavingRules(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    setSettings(res.data)
    setQuestionnaire({})
    setCustomDescription('')
    setNotice('Aturan AI dikembalikan ke aturan default bawaan.')
  }

  const answeredCount = AI_QUESTIONS.filter(
    (q) => questionnaire[q.key] >= 1 && questionnaire[q.key] <= 5,
  ).length

  return (
    <>
      {isLeanMode && (
        <div className="alert alert-warning" role="status" style={{ marginBottom: 0 }}>
          <strong>Mode Lean (UMKM):</strong> Pada mode ini, API Key Gemini dikelola oleh platform
          (cooldown 1 audit / 7 hari) dan aturan AI kustom dinonaktifkan. Ubah ke mode{' '}
          <strong>Growth</strong> atau <strong>Enterprise</strong> di menu{' '}
          <strong>Mode Operasi</strong> untuk menggunakan BYOK &amp; aturan AI kustom.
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

      <section className="dash-card" aria-labelledby="backend-status-title">
        <div className="dash-card-head">
          <div>
            <h2 id="backend-status-title" className="dash-card-title">Kondisi Backend</h2>
            <p className="dash-card-desc">Status koneksi layanan aplikasi.</p>
          </div>
          <span role="status" className={`conn-pill ${loadingStatus ? 'conn-warn' : health?.ok ? 'conn-ok' : 'conn-err'}`}>
            <span className="conn-dot" aria-hidden="true" />
            {loadingStatus ? 'Memeriksa' : health?.ok ? 'Terhubung' : 'Belum terhubung'}
          </span>
        </div>
        <div className="table-actions">
          <button type="button" className="btn btn-outline" onClick={onRefreshStatus} disabled={loadingStatus}>
            {loadingStatus ? 'Memeriksa...' : 'Periksa koneksi'}
          </button>
        </div>
      </section>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">API Key Gemini (Admin)</h2>
            <p className="dash-card-desc">
              {settings?.has_custom_api_key
                ? `Aktif: API Key Kustom (${settings.masked_api_key})`
                : settings?.server_default_key_ready
                  ? 'Aktif: API Key Default Server'
                  : 'Belum ada API Key Gemini yang terkonfigurasi.'}
            </p>
          </div>
          {loading && <span className="status-badge badge-info">Memuat...</span>}
        </div>

        <form className="dash-inline-form" onSubmit={handleSaveApiKey}>
          <div className="field">
            <label className="field-label" htmlFor="ai-gemini-key">
              Gemini API Key
            </label>
            <input
              id="ai-gemini-key"
              type={showApiKey ? 'text' : 'password'}
              className="dash-input field-mono"
              placeholder="AIza..."
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              disabled={savingKey}
            />
          </div>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShowApiKey((prev) => !prev)}
          >
            {showApiKey ? 'Sembunyikan' : 'Lihat'}
          </button>
          <button type="submit" className="btn btn-primary" disabled={savingKey}>
            {savingKey ? 'Menyimpan...' : 'Simpan API Key'}
          </button>
          {settings?.has_custom_api_key && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleClearApiKey}
              disabled={savingKey}
            >
              Pakai Default
            </button>
          )}
        </form>
      </section>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Kustomisasi Aturan AI</h2>
            <p className="dash-card-desc">
              Isi 10 kuisioner prioritas dan deskripsi rinci aturan. Jika tidak diisi, sistem menggunakan aturan default bawaan.
            </p>
          </div>
          <span
            className={`status-badge ${settings?.use_custom_rules ? 'badge-success' : 'badge-info'}`}
            style={{ marginTop: 0 }}
          >
            {settings?.use_custom_rules ? 'Aturan Kustom Aktif' : 'Aturan Default Aktif'}
          </span>
        </div>

        <form className="dash-form" onSubmit={handleSaveRules}>
          <div className="ai-q-list">
            {AI_QUESTIONS.map((q, idx) => (
              <div key={q.key} className="ai-q-item">
                <label className="ai-q-title" htmlFor={`ai-score-${q.key}`}>
                  {idx + 1}. {q.label}
                </label>
                <select
                  id={`ai-score-${q.key}`}
                  className="dash-select"
                  value={questionnaire[q.key] ?? ''}
                  onChange={(event) => handleSelectScore(q.key, Number(event.target.value))}
                  disabled={savingRules || isLeanMode}
                >
                  <option value="" disabled>Pilih tingkat prioritas</option>
                  {SCALE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.value}. {opt.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          <div className="field">
            <label className="field-label" htmlFor="ai-custom-desc">
              Deskripsi Rinci Aturan AI (Wajib setelah mengisi kuisioner)
            </label>
            <textarea
              id="ai-custom-desc"
              className="dash-textarea"
              rows={4}
              placeholder="Jelaskan secara rinci batasan, prioritas pemeriksaan, atau kebijakan khusus perusahaan untuk AI Auditor..."
              value={customDescription}
              onChange={(e) => setCustomDescription(e.target.value)}
              disabled={savingRules}
            />
            <span className="field-hint">
              Terisi {answeredCount}/10 kuisioner · Deskripsi minimal 20 karakter.
            </span>
          </div>

          <div className="table-actions">
            <button type="submit" className="btn btn-primary" disabled={savingRules}>
              {savingRules ? 'Menyimpan...' : 'Simpan Aturan Kustom'}
            </button>
            {settings?.use_custom_rules && (
              <button
                type="button"
                className="btn btn-outline"
                onClick={handleResetRules}
                disabled={savingRules}
              >
                Gunakan Aturan Default
              </button>
            )}
          </div>
        </form>
      </section>
    </>
  )
}
