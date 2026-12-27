import { useState } from 'react'
import { canAccessNavItem } from '../../utils/rbac'
import FinancialReports from './FinancialReports'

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
const tier = (mode) => mode === 'enterprise' ? 2 : mode === 'growth' ? 1 : 0

export default function FinanceOverview({ session, operatingMode, onNavigate, initialView = 'insight' }) {
  const [view, setView] = useState(initialView)
  const level = tier(operatingMode)
  return <div className="finance-view">
    <div className="finance-intro">
      <div><div className="finance-eyebrow">ARUNA FINANCE</div>
        <h2>Dashboard keuangan</h2>
        <p>Kinerja dan wawasan bisnis perusahaan.</p></div>
    </div>
    <div className="finance-tabs" aria-label="Tampilan dashboard">
      {[['insight','Business Insight'], ['products','Produk Keuangan'], ['reports','Laporan']].map(([id, label]) =>
        <button key={id} className={view === id ? 'selected' : ''} aria-pressed={view === id} onClick={() => setView(id)}>{label}</button>)}
    </div>
    {view === 'reports' ? <FinancialReports /> : view === 'products' ? <section className="finance-panel">
      <h3>Produk Keuangan</h3><p>Modul sesuai paket dan akses akun.</p>
      <div className="finance-products">{PRODUCTS.filter(([, min]) => min <= level).map(([name, , desc, target]) => {
        const available = target && canAccessNavItem(session, target, operatingMode)
        return <article className="finance-product" key={name}><h4>{name}</h4><p>{desc}</p>
          {available ? <button className="finance-link" onClick={() => onNavigate(target)}>Buka modul</button> : <span className="finance-muted">Belum tersedia untuk akun ini</span>}
        </article>
      })}</div>
    </section> : (
      <section className="finance-panel"><div className="finance-panel-head"><div><h3>Business Insight</h3><p>Analisis kinerja perusahaan.</p></div></div>
        <p>Insight akan muncul setelah data aktual tersedia.</p>
      </section>
    )}
  </div>
}
