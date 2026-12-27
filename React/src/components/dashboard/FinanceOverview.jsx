import { useState } from 'react'
import { canAccessNavItem } from '../../utils/rbac'
import './finance-overview.css'
import FinancialReports from './FinancialReports'

const MONTHS = [
  { month: 'Apr', revenue: 112, expenses: 83, cash: 124, receivables: 29, payables: 18 },
  { month: 'Mei', revenue: 124, expenses: 91, cash: 137, receivables: 32, payables: 21 },
  { month: 'Jun', revenue: 118, expenses: 89, cash: 132, receivables: 35, payables: 19 },
  { month: 'Jul', revenue: 138, expenses: 99, cash: 151, receivables: 31, payables: 23 },
  { month: 'Agu', revenue: 146, expenses: 104, cash: 168, receivables: 34, payables: 22 },
  { month: 'Sep', revenue: 162, expenses: 112, cash: 191, receivables: 38, payables: 24 },
]

const PRODUCTS = [
  ['Treasury & Cash Management', 0, 'Kas, bank dan arus kas', 'cashflow'],
  ['Sales, Billing & AR', 0, 'Penjualan, faktur dan piutang', 'subledger'],
  ['Procurement & AP', 0, 'Pembelian dan utang supplier', 'subledger'],
  ['Warehouse & Supply Chain', 0, 'Persediaan dan pergerakan barang', null],
  ['HR & Payroll', 0, 'Gaji dan beban tenaga kerja', null],
  ['Accounting / General Ledger', 0, 'Jurnal dan buku besar', 'journals'],
  ['Operations & Asset Management', 1, 'Aset tetap dan penyusutan', 'subledger'],
  ['Tax', 1, 'Rekap pajak dan rekonsiliasi fiskal', null],
  ['Internal Control & Risk', 1, 'Pemantauan persetujuan dan temuan', 'rbac_requests'],
  ['Corporate Secretary & Legal', 2, 'Dokumen legal dan kepemilikan', null],
  ['FP&A / Strategy', 2, 'Anggaran dan proyeksi', 'cashflow'],
  ['Internal Audit / Final Audit', 2, 'Review dan penutupan periode', 'ai_tracer'],
]

const rupiah = (millions) => 'Rp ' + millions.toLocaleString('id-ID') + ' jt'
const tier = (mode) => mode === 'enterprise' ? 2 : mode === 'growth' ? 1 : 0

export default function FinanceOverview({ session, operatingMode, onNavigate, initialView = 'overview' }) {
  const [demo, setDemo] = useState(false)
  const [period, setPeriod] = useState('6')
  const [view, setView] = useState(initialView)
  const level = tier(operatingMode)
  const rows = MONTHS.slice(-Number(period))
  const latest = MONTHS.at(-1)
  const previous = MONTHS.at(-2)
  const revenueChange = ((latest.revenue - previous.revenue) / previous.revenue * 100).toFixed(1)
  const profit = latest.revenue - latest.expenses
  const metrics = [
    ['Pendapatan', latest.revenue, 'Pendapatan bulan terakhir'],
    ['Laba bersih', profit, 'Pendapatan dikurangi beban simulasi'],
    ['Saldo kas', latest.cash, 'Saldo akhir bulan'],
    ['Piutang usaha', latest.receivables, 'Saldo piutang akhir bulan'],
  ]
  const insights = [
    ['Pertumbuhan pendapatan', 'Pendapatan naik ' + revenueChange + '% dibanding Agustus. Tinjau sumber kenaikan penjualan.'],
    ['Posisi kas', 'Saldo kas simulasi ' + rupiah(latest.cash) + ' pada akhir September.'],
  ]
  if (level >= 1) insights.push(['Modal kerja', 'Piutang ' + rupiah(latest.receivables) + ' dan utang ' + rupiah(latest.payables) + '. Tinjau jadwal penagihan dan pembayaran.'])
  if (level >= 2) insights.push(['Margin laba', 'Margin simulasi ' + (profit / latest.revenue * 100).toFixed(1) + '%. Bandingkan dengan target sebelum mengambil keputusan.'])

  return <div className="finance-view">
    <div className="finance-intro">
      <div><div className="finance-eyebrow">ARUNA FINANCE</div>
        <h2>Dashboard keuangan</h2>
        <p>Ringkasan kinerja dan wawasan bisnis perusahaan.</p></div>
      <button className="finance-button" onClick={() => setDemo(!demo)}>{demo ? 'Kembali ke data aktual' : 'Lihat simulasi'}</button>
    </div>
    <div className="finance-tabs" aria-label="Tampilan dashboard">
      {[['overview','Ringkasan'], ['insight','Business Insight'], ['products','Produk Keuangan'], ['reports','Laporan']].map(([id, label]) =>
        <button key={id} className={view === id ? 'selected' : ''} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
    </div>
    {view === 'reports' ? <FinancialReports demo={demo} /> : view === 'products' ? <section className="finance-panel">
      <h3>Produk Keuangan</h3><p>Modul sesuai paket dan akses akun. Modul tanpa halaman terhubung ditandai di bawah.</p>
      <div className="finance-products">{PRODUCTS.filter(([, min]) => min <= level).map(([name, , desc, target]) => {
        const available = target && canAccessNavItem(session, target, operatingMode)
        return <article className="finance-product" key={name}><h4>{name}</h4><p>{desc}</p>
          {available ? <button className="finance-link" onClick={() => onNavigate(target)}>Buka modul →</button> : <span className="finance-muted">Belum tersedia untuk akun ini</span>}
        </article>
      })}</div>
    </section> : <>
      <div className="finance-banner" role="status">{demo ? 'Mode simulasi · Semua angka dan insight adalah contoh fiktif.' : 'Data aktual · Ringkasan laporan belum terhubung ke API dashboard.'}</div>
      {view === 'overview' && <>
        <div className="finance-kpis">{metrics.map(([label, value, note]) => <article className="finance-panel" key={label}>
          <span className="finance-muted">{label}</span><strong>{demo ? rupiah(value) : '—'}</strong><small>{demo ? note : 'Menunggu data aktual'}</small>
        </article>)}</div>
        <div className="finance-charts">
          <section className="finance-panel"><div className="finance-panel-head"><div><h3>Pendapatan & beban</h3><p>Tren bulanan dalam juta rupiah</p></div>
            <select aria-label="Rentang grafik simulasi" value={period} onChange={e => setPeriod(e.target.value)}><option value="6">6 bulan</option><option value="3">3 bulan</option></select></div>
            {demo ? <><div className="finance-bars" role="img" aria-label={rows.map(r => r.month + ': pendapatan ' + r.revenue + ', beban ' + r.expenses + ' juta').join('; ')}>
              {rows.map(r => <div className="finance-bar-group" key={r.month}><div className="finance-bar-pair"><i style={{height: r.revenue / 180 * 100 + '%'}}/><i style={{height: r.expenses / 180 * 100 + '%'}}/></div><span>{r.month}</span></div>)}
            </div><div className="finance-legend"><span>Pendapatan</span><span>Beban</span></div></> : <div className="finance-empty">Grafik tersedia setelah data laporan terhubung.</div>}
          </section>
          <section className="finance-panel"><h3>Komposisi laba</h3><p>Pendapatan bulan terakhir</p>
            {demo ? <><div className="finance-donut" style={{'--share': profit / latest.revenue * 100 + '%'}}><span>{(profit / latest.revenue * 100).toFixed(1)}%</span></div>
              <div className="finance-legend"><span>Laba</span><span>Beban</span></div></> : <div className="finance-empty">Belum ada data.</div>}
          </section>
        </div>
      </>}
      <section className="finance-panel"><div className="finance-panel-head"><div><h3>Business Insight</h3><p>Analisis berdasarkan paket {level === 0 ? 'UMKM' : level === 1 ? 'Bisnis Berkembang' : 'Corporate'}.</p></div>
        {view !== 'insight' && <button className="finance-link" onClick={() => setView('insight')}>Lihat semua →</button>}</div>
        {demo ? <div className="finance-insights">{insights.map(([title, desc]) => <article key={title}><h4>{title}</h4><p>{desc}</p></article>)}</div> : <p>Insight akan muncul setelah data aktual tersedia. Aktifkan simulasi untuk melihat contoh.</p>}
      </section>
    </>}
  </div>
}


