import { useCallback, useEffect, useState } from 'react'
import { listAccounts, listParties, listPeriods } from '../services/apiService'
import { formatDateID } from '../utils/money'

export function formatPeriodOptions(periods = []) {
  return periods.map((p) => ({
    value: p.id,
    label: `${p.name} (${formatDateID(p.start_date)} – ${formatDateID(p.end_date)})`,
    badge: p.status,
    keywords: `${p.name} ${p.start_date} ${p.end_date} ${p.status}`,
    raw: p,
  }))
}

export function formatAccountOptions(accounts = [], preferredTypes = []) {
  const prefSet = new Set(preferredTypes)
  const sorted =
    prefSet.size > 0
      ? [...accounts].sort((a, b) => {
          const aPref = prefSet.has(a.account_type) ? 0 : 1
          const bPref = prefSet.has(b.account_type) ? 0 : 1
          if (aPref !== bPref) return aPref - bPref
          return String(a.code).localeCompare(String(b.code))
        })
      : accounts

  return sorted.map((a) => ({
    value: a.id,
    label: `${a.code} - ${a.name}`,
    sublabel: a.is_cash_account ? 'Akun Kas / Bank' : '',
    badge: a.account_type,
    keywords: `${a.code} ${a.name} ${a.account_type}`,
    raw: a,
  }))
}

export function formatPartyOptions(parties = [], preferredTypes = []) {
  const prefSet = new Set(preferredTypes)
  const sorted =
    prefSet.size > 0
      ? [...parties].sort((a, b) => {
          const aPref = prefSet.has(a.party_type) ? 0 : 1
          const bPref = prefSet.has(b.party_type) ? 0 : 1
          if (aPref !== bPref) return aPref - bPref
          return String(a.code).localeCompare(String(b.code))
        })
      : parties

  return sorted.map((p) => ({
    value: p.id,
    label: `${p.code} - ${p.name}`,
    sublabel: p.email || p.tax_id || '',
    badge: p.party_type,
    keywords: `${p.code} ${p.name} ${p.email || ''} ${p.party_type}`,
    raw: p,
  }))
}

/**
 * Loads company-scoped lookup lists (periods, accounts, parties) on demand.
 */
export function useLookupOptions(
  idToken,
  { needPeriods = false, periodStatus = '', needAccounts = false, needParties = false } = {},
) {
  const [periods, setPeriods] = useState([])
  const [accounts, setAccounts] = useState([])
  const [parties, setParties] = useState([])
  const [loading, setLoading] = useState(false)

  const reload = useCallback(async () => {
    if (!idToken) return
    setLoading(true)
    const tasks = []
    if (needPeriods) {
      tasks.push(
        listPeriods({ idToken, status: periodStatus }).then((r) => {
          if (r.ok && Array.isArray(r.data)) setPeriods(r.data)
        }),
      )
    }
    if (needAccounts) {
      tasks.push(
        listAccounts({ idToken }).then((r) => {
          if (r.ok && Array.isArray(r.data)) setAccounts(r.data)
        }),
      )
    }
    if (needParties) {
      tasks.push(
        listParties({ idToken }).then((r) => {
          if (r.ok && Array.isArray(r.data)) setParties(r.data)
        }),
      )
    }
    await Promise.all(tasks)
    setLoading(false)
  }, [idToken, needPeriods, periodStatus, needAccounts, needParties])

  useEffect(() => {
    const tid = window.setTimeout(() => {
      void reload()
    }, 0)
    return () => window.clearTimeout(tid)
  }, [reload])

  return {
    periods,
    accounts,
    parties,
    loadingLookups: loading,
    reloadLookups: reload,
  }
}
