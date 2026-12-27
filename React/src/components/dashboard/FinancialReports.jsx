import { calculateDemoReports, demoJournal } from '../../utils/demoFinancialReports'

const report = calculateDemoReports()
const money = (value) => 'Rp ' + value.toLocaleString('id-ID')

export default function FinancialReports({ demo }) {
  if (!demo) return <section className="finance-panel"><h3>Laporan keuangan</h3>
    <p>Laporan aktual belum terhubung ke dashboard. Aktifkan simulasi untuk melihat contoh perhitungan.</p></section>
  const groups = [
    ['Laba rugi', [['Pendapatan', report.revenue], ['Beban', report.expense], ['Laba periode', report.profit]]],
    ['Neraca', [['Kas', report.cash], ['Piutang', report.receivable], ['Peralatan', report.equipment],
      ['Total aset', report.assets], ['Liabilitas', report.liabilities], ['Modal', report.capital],
      ['Laba periode', report.profit], ['Total ekuitas', report.equity]]],
    ['Arus kas', [['Aktivitas operasi', report.flow.operating], ['Aktivitas investasi', report.flow.investing],
      ['Aktivitas pendanaan', report.flow.financing], ['Perubahan kas', report.netFlow], ['Kas akhir', report.cash]]],
  ]
  return <div className="finance-view">
    <div className="finance-banner">Simulasi laporan dari {demoJournal.length} jurnal fiktif. Periode contoh dimulai dengan saldo nol.</div>
    {groups.map(([title, lines]) => <section key={title} className="finance-panel"><h3>{title}</h3>
      <dl className="finance-report-lines">{lines.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{money(value)}</dd></div>)}</dl>
    </section>)}
    <p>Status neraca: {report.assets === report.liabilities + report.equity ? 'Seimbang' : 'Perlu diperiksa'}. Kas akhir dihitung dari arus kas aktivitas.</p>
  </div>
}
