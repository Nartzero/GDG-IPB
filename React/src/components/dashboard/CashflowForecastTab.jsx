import { useMemo, useState } from 'react'
import {
  getQuarterlyCashflow,
} from '../../services/apiService'
import { formatPeriodOptions, useLookupOptions } from '../../hooks/useLookupOptions'
import {
  formatDateID,
  formatMinorUnit,
  shortHash,
} from '../../utils/money'
import { isValidUuid } from '../../utils/uuid'
import SearchableSelect from '../common/SearchableSelect'

export default function CashflowForecastTab({ idToken }) {
  const { periods, loadingLookups } = useLookupOptions(idToken, { needPeriods: true })
  const periodOptions = useMemo(() => formatPeriodOptions(periods), [periods])

  const [periodId, setPeriodId] = useState('')
  const [cashflow, setCashflow] = useState(null)
  const [loadingCf, setLoadingCf] = useState(false)
  const [cfError, setCfError] = useState('')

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
  }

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
            Pilih periode fiskal untuk menampilkan ringkasan arus kas kuartalan.
          </div>
        )}
      </section>

    </>
  )
}
