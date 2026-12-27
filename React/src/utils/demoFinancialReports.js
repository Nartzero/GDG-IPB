// Demonstration ledger, in whole rupiah. Each entry has balanced debit and credit.
export const demoJournal = [
  { name: 'Setoran modal', debit: 'cash', credit: 'capital', amount: 100000000, flow: 'financing' },
  { name: 'Pembelian peralatan', debit: 'equipment', credit: 'cash', amount: 30000000, flow: 'investing' },
  { name: 'Penjualan tunai', debit: 'cash', credit: 'revenue', amount: 80000000, flow: 'operating' },
  { name: 'Penjualan kredit', debit: 'receivable', credit: 'revenue', amount: 40000000 },
  { name: 'Pembayaran beban', debit: 'expense', credit: 'cash', amount: 55000000, flow: 'operating' },
  { name: 'Penerimaan piutang', debit: 'cash', credit: 'receivable', amount: 25000000, flow: 'operating' },
  { name: 'Pinjaman diterima', debit: 'cash', credit: 'loan', amount: 20000000, flow: 'financing' },
]

export function calculateDemoReports(entries = demoJournal) {
  const balances = { cash: 0, equipment: 0, receivable: 0, capital: 0, revenue: 0, expense: 0, loan: 0 }
  const flow = { operating: 0, investing: 0, financing: 0 }
  for (const entry of entries) {
    if (!(entry.debit in balances) || !(entry.credit in balances) || !Number.isSafeInteger(entry.amount) || entry.amount <= 0) {
      throw new Error('Jurnal simulasi tidak valid')
    }
    balances[entry.debit] += entry.amount
    balances[entry.credit] -= entry.amount
    if (entry.flow) {
      if (!(entry.flow in flow) || (entry.debit !== 'cash' && entry.credit !== 'cash')) throw new Error('Arus kas tidak valid')
      flow[entry.flow] += entry.debit === 'cash' ? entry.amount : -entry.amount
    }
  }
  const revenue = -balances.revenue
  const expense = balances.expense
  const profit = revenue - expense
  const assets = balances.cash + balances.equipment + balances.receivable
  const liabilities = -balances.loan
  const capital = -balances.capital
  return { revenue, expense, profit, cash: balances.cash, equipment: balances.equipment,
    receivable: balances.receivable, assets, liabilities, capital, equity: capital + profit,
    flow, netFlow: flow.operating + flow.investing + flow.financing }
}
