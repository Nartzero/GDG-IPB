import { useMemo, useState } from 'react'
import {
  createForecast1Q,
  getQuarterlyCashflow,
} from '../../services/apiService'
import { formatPeriodOptions, useLookupOptions } from '../../hooks/useLookupOptions'
import {
  formatDateID,
  formatDecimalString,
  formatMinorUnit,
  normalizeDecimalForApi,
  shortHash,
} from '../../utils/money'
import { isValidUuid } from '../../utils/uuid'
import SearchableSelect from '../common/SearchableSelect'

function safeParseJson(raw) {
  if (!raw) return null
  if (typeof raw === 'object') return raw
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export default function CashflowForecastTab({ idToken }) {
  const { periods, loadingLookups } = useLookupOptions(idToken, { needPeriods: true })
  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])

  const [periodId, setPeriodId] = useState('')
  const [cashflow, setCashflow] = useState(null)
  const [loadingCf, setLoadingCf] = useState(false)
  const [cfError, setCfError] = useState('')

  const [forecastForm, setForecastForm] = useState({
    period_id: '',
    horizon_days: '90',
    opening_cash: '100000.00',
    scheduled_ar: '50000.00',
    scheduled_ap: '30000.00',
    fixed_opex: '20000.00',
  })
  const [forecast, setForecast] = useState(null)
  const [loadingFc, setLoadingFc] = useState(false)
  const [fcError, setFcError] = useState('')

  async function handleFetchCashflow(event) {
    event.preventDefault()
    if (!isValidUuid(periodId)) {
      setCfError('Pilih periode fiskal yang valid terlebih dahulu.')
      return
    }
    setCfError('')
    setLoadingCf(true)
    const res = await getQuarterlyCashflow({ idToken, periodId: periodId.trim() })
    setLoadingCf(false)
    if (!res.ok) {
      setCfError(res.error)
      return
    }
    setCashflow(res.data)
    setForecastForm((prev) => ({
      ...prev,
      period_id: prev.period_id || periodId.trim(),
    }))
  }

  async function handleCreateForecast(event) {
    event.preventDefault()
    setFcError('')

    const opening = normalizeDecimalForApi(forecastForm.opening_cash)
    const ar = normalizeDecimalForApi(forecastForm.scheduled_ar)
    const ap = normalizeDecimalForApi(forecastForm.scheduled_ap)
    const opex = normalizeDecimalForApi(forecastForm.fixed_opex)
    if (!forecastForm.period_id.trim()) {
      setFcError('Period ID wajib diisi.')
      return
    }
    if (!opening || !ar || !ap || !opex) {
      setFcError('Format nominal wajib berupa angka desimal valid (contoh: 100000.00).')
      return
    }

    setLoadingFc(true)
    const res = await createForecast1Q({
      idToken,
      payload: {
        period_id: forecastForm.period_id.trim(),
        horizon_days: Number(forecastForm.horizon_days) || 90,
        opening_cash: opening,
        scheduled_ar: ar,
        scheduled_ap: ap,
        fixed_opex: opex,
      },
    })
    setLoadingFc(false)
    if (!res.ok) {
      setFcError(res.error)
      return
    }
    setForecast(res.data)
  }

  const scenarios = safeParseJson(forecast?.scenarios_json)
  const narrative = safeParseJson(forecast?.narrative_json)

  return (
    <>
      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Cashflow Kuartalan</h2>
            <p className="dash-card-desc">
              Ringkasan arus kas masuk, keluar, dan neto per periode.
            </p>
          </div>
        </div>

        <form className="dash-inline-form" onSubmit={handleFetchCashflow}>
          <div className="field" style={{ minWidth: 260 }}>
            <SearchableSelect
              id="cf-period"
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
            disabled={loadingCf}
          >
            {loadingCf ? 'Menghitung...' : 'Ambil Cashflow'}
          </button>
        </form>

        {cfError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
            {cfError}
          </div>
        )}

        {cashflow ? (
          <>
            <div className="kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Kas Awal</span>
                <span className="kpi-value">{formatMinorUnit(cashflow.opening_cash)}</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Arus Kas Masuk</span>
                <span className="kpi-value" style={{ color: '#15803d' }}>
                  {formatMinorUnit(cashflow.cash_inflow)}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Arus Kas Keluar</span>
                <span className="kpi-value" style={{ color: '#b91c1c' }}>
                  {formatMinorUnit(cashflow.cash_outflow)}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Kas Akhir</span>
                <span className="kpi-value">{formatMinorUnit(cashflow.closing_cash)}</span>
                <span className="kpi-meta">
                  Net: {formatMinorUnit(cashflow.net_cashflow)}
                </span>
              </div>
            </div>
            <div className="session-info" style={{ marginBottom: 0 }}>
              <div className="session-row">
                <span className="session-label">data_sha256</span>
                <span className="session-value">
                  <code className="mono-chip">{shortHash(cashflow.data_sha256, 24)}</code>
                </span>
              </div>
              <div className="session-row">
                <span className="session-label">Jumlah Transaksi</span>
                <span className="session-value">
                  {(cashflow.transaction_ids || []).length}
                </span>
              </div>
              <div className="session-row">
                <span className="session-label">Dihitung Pada</span>
                <span className="session-value">
                  {formatDateID(cashflow.calculated_at, { withTime: true })}
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="empty-state">
            Masukkan <strong>Period ID</strong> untuk menampilkan agregasi arus kas
            kuartalan deterministik.
          </div>
        )}
      </section>

      <section className="dash-card">
        <div className="dash-card-head">
          <div>
            <h2 className="dash-card-title">Simulasi Proyeksi 1Q (90 Hari)</h2>
            <p className="dash-card-desc">
              Simulasi proyeksi arus kas 90 hari ke depan (estimasi).
            </p>
          </div>
        </div>

        <form className="dash-form" onSubmit={handleCreateForecast}>
          <div className="dash-form-row-3">
            <SearchableSelect
              id="fc-period"
              label="Periode Fiskal"
              value={forecastForm.period_id}
              onChange={(val) =>
                setForecastForm((p) => ({ ...p, period_id: val }))
              }
              options={periodOptions}
              loading={loadingLookups}
              required
              placeholder="Pilih Periode Fiskal..."
              emptyText="Belum ada periode fiskal."
            />
            <div className="field">
              <label className="field-label" htmlFor="fc-horizon">
                Horizon (Hari)
              </label>
              <input
                id="fc-horizon"
                type="number"
                min="1"
                className="dash-input"
                value={forecastForm.horizon_days}
                onChange={(e) =>
                  setForecastForm((p) => ({ ...p, horizon_days: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="fc-opening">
                Opening Cash
              </label>
              <input
                id="fc-opening"
                className="dash-input field-mono"
                value={forecastForm.opening_cash}
                onChange={(e) =>
                  setForecastForm((p) => ({ ...p, opening_cash: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="dash-form-row-3">
            <div className="field">
              <label className="field-label" htmlFor="fc-ar">
                Scheduled AR (Piutang)
              </label>
              <input
                id="fc-ar"
                className="dash-input field-mono"
                value={forecastForm.scheduled_ar}
                onChange={(e) =>
                  setForecastForm((p) => ({ ...p, scheduled_ar: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="fc-ap">
                Scheduled AP (Utang)
              </label>
              <input
                id="fc-ap"
                className="dash-input field-mono"
                value={forecastForm.scheduled_ap}
                onChange={(e) =>
                  setForecastForm((p) => ({ ...p, scheduled_ap: e.target.value }))
                }
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="fc-opex">
                Fixed Opex
              </label>
              <input
                id="fc-opex"
                className="dash-input field-mono"
                value={forecastForm.fixed_opex}
                onChange={(e) =>
                  setForecastForm((p) => ({ ...p, fixed_opex: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="table-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loadingFc}
            >
              {loadingFc ? 'Menjalankan Simulasi...' : 'Jalankan Forecast 1Q'}
            </button>
          </div>
        </form>

        {fcError && (
          <div className="alert alert-error" role="alert" style={{ marginBottom: 0 }}>
            {fcError}
          </div>
        )}

        {forecast && (
          <>
            <div className="alert alert-warning" role="note" style={{ marginBottom: 0 }}>
              <strong>ESTIMASI / SKENARIO:</strong> {forecast.label || 'Proyeksi 1Q'} ·{' '}
              <code>rule_version: {forecast.rule_version}</code> ·{' '}
              <code>data_sha256: {shortHash(forecast.data_sha256, 16)}</code>
            </div>

            {scenarios && typeof scenarios === 'object' && (
              <div className="grid-3">
                {['conservative', 'base', 'optimistic'].map((key) => {
                  const s = scenarios[key]
                  if (!s) return null
                  return (
                    <div
                      key={key}
                      className={`scenario-card ${key === 'base' ? 'scenario-base' : ''}`}
                    >
                      <div className="scenario-title">
                        <span>{key}</span>
                        <span className="status-badge badge-info" style={{ marginTop: 0 }}>
                          Estimasi
                        </span>
                      </div>
                      {Object.entries(s).map(([field, val]) => (
                        <div key={field} className="scenario-row">
                          <span>{field}</span>
                          <span>
                            {typeof val === 'number'
                              ? formatMinorUnit(val)
                              : /^-?\d+(\.\d{1,2})?$/.test(String(val))
                                ? formatDecimalString(val)
                                : String(val)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            )}

            {narrative?.summary && (
              <div className="session-info" style={{ marginBottom: 0 }}>
                <div className="kpi-label" style={{ marginBottom: 4 }}>
                  Narasi Gemini AI (Terlabel Estimasi)
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {narrative.summary}
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}
