import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import {
  checkBackendHealth,
  getAITraceRules,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/apiService'
import { getLocalProfilePhoto } from '../../services/authService'
import { formatDateID } from '../../utils/money'
import {
  NAV_ITEMS,
  canAccessNavItem,
  getEffectiveRole,
  getOperatingMode,
  getRoleDisplayLabel,
  getRolePillClass,
  getVisibleNavGroups,
  saveCompanyMode,
} from '../../utils/rbac'
const AISettingsPanel = lazy(() => import('./AISettingsPanel'))
const AuditAITab = lazy(() => import('./AuditAITab'))
const CashflowForecastTab = lazy(() => import('./CashflowForecastTab'))
const EnterpriseTab = lazy(() => import('./EnterpriseTab'))
const JournalsTab = lazy(() => import('./JournalsTab'))
const MasterAccountsPeriodsTab = lazy(() => import('./MasterAccountsPeriodsTab'))
const MembersCodesTab = lazy(() => import('./MembersCodesTab'))
import FinanceOverview from './FinanceOverview'
import NavIcon, { ArunaMark } from './NavIcon'
const ProfileTab = lazy(() => import('./ProfileTab'))
const SubledgerTab = lazy(() => import('./SubledgerTab'))
const TasksTab = lazy(() => import('./TasksTab'))

export default function DashboardLayout({
  session,
  isLoggingOut,
  onLogout,
  onSessionUpdate,
}) {
  const [activeNavId, setActiveNavId] = useState('finance')
  const [financeView, setFinanceView] = useState('insight')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const closeButtonRef = useRef(null)

  useEffect(() => {
    if (!sidebarOpen) return undefined
    const menuButton = menuButtonRef.current
    closeButtonRef.current?.focus()
    function handleMenuKey(event) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    window.addEventListener('keydown', handleMenuKey)
    return () => {
      window.removeEventListener('keydown', handleMenuKey)
      menuButton?.focus()
    }
  }, [sidebarOpen])
  const [health, setHealth] = useState(null)
  const [loadingStatus, setLoadingStatus] = useState(false)
  const [copiedToken, setCopiedToken] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)
  const notifButtonRef = useRef(null)

  useEffect(() => {
    if (!notifOpen) return undefined
    function closeOutside(event) {
      if (!notifRef.current?.contains(event.target)) setNotifOpen(false)
    }
    function handleEscape(event) {
      if (event.key === 'Escape') {
        setNotifOpen(false)
        notifButtonRef.current?.focus()
      }
    }
    function closeForLayer() {
      setNotifOpen(false)
    }
    document.addEventListener('pointerdown', closeOutside, true)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', handleEscape)
    window.addEventListener('aruna:layer-open', closeForLayer)
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', handleEscape)
      window.removeEventListener('aruna:layer-open', closeForLayer)
    }
  }, [notifOpen])
  const [operatingMode, setOperatingMode] = useState(() =>
    getOperatingMode(session),
  )

  const loadOperatingMode = useCallback(async () => {
    const role = getEffectiveRole(session)
    if (!session.idToken || role === 'executive' || role === 'pending') return
    const res = await getAITraceRules(session.idToken)
    if (res.ok && res.data?.operating_mode) {
      const nextMode = getOperatingMode(session, res.data.operating_mode)
      const companyId = session?.companyId || session?.member?.company_id || ''
      saveCompanyMode(companyId, nextMode)
      setOperatingMode(nextMode)
    }
  }, [session])

  const loadNotifications = useCallback(async () => {
    if (!session.idToken) return
    const res = await listNotifications(session.idToken)
    if (res.ok && res.data) {
      setNotifications(Array.isArray(res.data.items) ? res.data.items : [])
      setUnreadCount(Number(res.data.unread_count || 0))
    }
  }, [session.idToken])

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true)
    const h = await checkBackendHealth()
    setHealth(h)
    setLoadingStatus(false)
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshStatus()
      void loadNotifications()
      void loadOperatingMode()
    }, 0)
    let timer
    function scheduleNotifications() {
      window.clearTimeout(timer)
      if (document.visibilityState !== 'visible') return
      timer = window.setTimeout(() => {
        void loadNotifications()
        scheduleNotifications()
      }, 60000 + Math.random() * 15000)
    }
    function handleVisibility() {
      if (document.visibilityState === 'visible') void loadNotifications()
      scheduleNotifications()
    }
    scheduleNotifications()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.clearTimeout(id)
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [refreshStatus, loadNotifications, loadOperatingMode])

  const effectiveRole = getEffectiveRole(session)
  const isAdmin = effectiveRole === 'admin'
  const isSupervisor = effectiveRole === 'supervisor'
  const isExecutive = effectiveRole === 'executive'
  const roleLabel = getRoleDisplayLabel(session)
  const rolePillClass = getRolePillClass(session)

  const FINANCE_VIEW_META = {
    insight: {
      tab: 'finance',
      title: 'Business Insight',
      sub: 'Analisis kinerja dan wawasan bisnis perusahaan.',
    },
    products: {
      tab: 'finance',
      title: 'Produk Keuangan',
      sub: 'Modul sesuai paket dan akses akun.',
    },
    reports: {
      tab: 'finance',
      title: 'Laporan Keuangan',
      sub: 'Laporan posisi keuangan, laba rugi, dan arus kas.',
    },
  }

  const navGroups = getVisibleNavGroups(session, operatingMode)
  const safeActiveNavId =
    activeNavId === 'finance' || canAccessNavItem(session, activeNavId, operatingMode)
      ? activeNavId
      : 'finance'
  const activeNavItem =
    safeActiveNavId === 'finance'
      ? FINANCE_VIEW_META[financeView] || FINANCE_VIEW_META.insight
      : NAV_ITEMS.find((item) => item.id === safeActiveNavId) ?? FINANCE_VIEW_META.insight
  const activeTab = activeNavItem.tab

  function getNavBadge(itemId) {
    if (itemId === 'members' || itemId === 'operating_mode') return 'Admin'
    if (itemId === 'settings') {
      return operatingMode === 'lean' ? 'Platform' : 'BYOK'
    }
    if (itemId === 'executive') return 'LOCKED'
    if (itemId === 'rbac_requests' && !isAdmin) return 'Ajukan'
    if (isSupervisor && itemId === 'subledger') return 'RO'
    if (isSupervisor && (itemId === 'cashflow' || itemId === 'audit')) return 'Review'
    return ''
  }

  function handleNavigate(targetId) {
    // Support navigating by either nav item id or legacy tab id
    if (targetId === 'overview' || targetId === 'finance') {
      setActiveNavId('finance')
      setFinanceView('insight')
      setSidebarOpen(false)
      return
    }
    const resolvedId =
      targetId === 'enterprise'
        ? isExecutive
          ? 'executive'
          : 'ai_tracer'
        : targetId
    if (!canAccessNavItem(session, resolvedId, operatingMode)) return
    setActiveNavId(resolvedId)
    setSidebarOpen(false)
  }

  async function handleOpenNotification(item) {
    if (!item.is_read && session.idToken) {
      await markNotificationRead({ idToken: session.idToken, id: item.id })
      void loadNotifications()
    }
    if (item.target_tab) {
      handleNavigate(item.target_tab)
    }
    setNotifOpen(false)
  }

  async function handleReadAllNotifications() {
    if (!session.idToken) return
    await markAllNotificationsRead(session.idToken)
    void loadNotifications()
  }

  const displayName =
    session.profile?.full_name ||
    session.profile?.display_name ||
    session.user?.displayName ||
    session.user?.email ||
    'User'
  const avatarChar = displayName.trim().charAt(0).toUpperCase() || 'A'
  const uid = session.user?.uid || session.profile?.uid || ''
  const photoUrl = session.profile?.photo_url || getLocalProfilePhoto(uid) || ''

  const connClass = health?.ok ? 'conn-ok' : loadingStatus ? 'conn-warn' : 'conn-err'
  const connLabel = health?.ok
    ? 'BE Terhubung'
    : loadingStatus
      ? 'Mengecek BE...'
      : 'BE Offline'

  async function handleCopyToken() {
    if (!session.idToken) return
    try {
      await navigator.clipboard.writeText(session.idToken)
      setCopiedToken(true)
      window.setTimeout(() => setCopiedToken(false), 1800)
    } catch {
      setCopiedToken(false)
    }
  }

  return (
    <div className="dash-shell">
      <div
        className={`dash-overlay ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      <aside id="dashboard-navigation" inert={!sidebarOpen} aria-label="Navigasi dashboard" className={`dash-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="dash-brand">
          <div className="dash-brand-left">
            <span className="dash-logo" aria-hidden="true"><ArunaMark /></span>
            <div>
              <div className="dash-brand-title">aruna</div>
              <div className="dash-brand-sub">
                {session.companyName ||
                  (isAdmin
                    ? 'Admin Workspace'
                    : isExecutive
                      ? 'Executive Workspace'
                      : isSupervisor
                        ? 'Division Admin'
                        : 'Staff Workspace')}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="dash-close-nav"
            ref={closeButtonRef}
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <nav className="dash-nav" aria-label="Menu utama dashboard">
          <div className="dash-nav-group">
            <div className="dash-nav-group-label">Dashboard</div>
            {[['insight', 'Business Insight'], ['products', 'Produk Keuangan'], ['reports', 'Laporan']].map(([id, label]) => (
              <button key={id} type="button"
                className={`dash-nav-item ${safeActiveNavId === 'finance' && financeView === id ? 'active' : ''}`}
                onClick={() => {
                  setActiveNavId('finance')
                  setFinanceView(id)
                  setSidebarOpen(false)
                }}
              ><NavIcon name={id} />{label}</button>
            ))}
          </div>
          {navGroups.map((group) => (
            <div key={group.id} className="dash-nav-group">
              <div className="dash-nav-group-label">{group.id === 'period_audit' ? 'Produk Keuangan' : group.label}</div>
              {group.items.map((item) => {
                const badge = getNavBadge(item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`dash-nav-item ${safeActiveNavId === item.id ? 'active' : ''}`}
                    onClick={() => handleNavigate(item.id)}
                  >
                    <NavIcon name={item.id} /><span>{item.label}</span>
                    {badge && <span className="dash-nav-badge">{badge}</span>}
                  </button>
                )
              })}
            </div>
          ))}
        </nav>

        <div className="dash-user-card">
          <div className="dash-user-row">
            {photoUrl ? (
              <img
                src={photoUrl}
                alt={displayName}
                className="dash-avatar dash-avatar-img"
              />
            ) : (
              <span className="dash-avatar" aria-hidden="true">
                {avatarChar}
              </span>
            )}
            <div className="dash-user-meta">
              <div className="dash-user-name">{displayName}</div>
              <div className="dash-user-email">{session.user?.email || '-'}</div>
            </div>
          </div>
          <div className="dash-user-actions">
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={handleCopyToken}
              disabled={!session.idToken}
            >
              {copiedToken ? 'Disalin' : 'Salin Token'}
            </button>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={onLogout}
              disabled={isLoggingOut}
            >
              {isLoggingOut ? '...' : 'Keluar'}
            </button>
          </div>
        </div>
      </aside>

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar-left">
            <button
              type="button"
              className="dash-menu-btn"
              ref={menuButtonRef}
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-navigation"
              onClick={() => {
                setNotifOpen(false)
                setSidebarOpen(true)
              }}
              aria-label="Buka menu navigasi"
            ><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>
            <div>
              <h1 className="dash-page-title">{activeNavItem.title}</h1>
              <p className="dash-page-sub">{activeNavItem.sub}</p>
            </div>
          </div>
          <div className="dash-topbar-right">
            <div className="notif-wrap" ref={notifRef}>
              <button
                type="button"
                className="notif-btn"
                ref={notifButtonRef}
                aria-expanded={notifOpen}
                aria-controls="notification-panel"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifikasi"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20a2 2 0 0 0 4 0"/></svg>
                {unreadCount > 0 && (
                  <span className="notif-count">{unreadCount}</span>
                )}
              </button>
              {notifOpen && (
                <div id="notification-panel" className="notif-dropdown" role="region" aria-label="Daftar Notifikasi">
                  <div className="notif-head">
                    <strong>Notifikasi</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="copy-mini-button"
                        onClick={handleReadAllNotifications}
                      >
                        Tandai dibaca
                      </button>
                    )}
                  </div>
                  {notifications.length === 0 ? (
                    <div className="notif-empty">Belum ada notifikasi.</div>
                  ) : (
                    <div className="notif-list">
                      {notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          className={`notif-item ${n.is_read ? '' : 'unread'}`}
                          onClick={() => handleOpenNotification(n)}
                        >
                          <div className="notif-title">{n.title}</div>
                          <div className="notif-msg">{n.message}</div>
                          <div className="notif-time">
                            {formatDateID(n.created_at, { withTime: true })}
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <div className="dash-status-group">
            <span className={`mode-pill mode-pill-${operatingMode}`}>
              {operatingMode.toUpperCase()}
            </span>
            <span className={`role-pill ${rolePillClass}`}>{roleLabel}</span>
            <span className={`conn-pill ${connClass}`}>
              <span className="conn-dot" aria-hidden="true" />
              {connLabel}
            </span>
            </div>
          </div>
        </header>

        <main className="dash-content">
          <Suspense fallback={<div className="empty-state" role="status">Memuat halaman...</div>}>
          {activeTab === 'finance' && (
            <FinanceOverview session={session} operatingMode={operatingMode} onNavigate={handleNavigate} initialView={financeView} key={financeView} />
          )}
          {activeTab === 'journals' && (
            <JournalsTab idToken={session.idToken} session={session} />
          )}
          {activeTab === 'cashflow' && (
            <CashflowForecastTab idToken={session.idToken} />
          )}
          {activeTab === 'audit' && (
            <AuditAITab idToken={session.idToken} session={session} />
          )}
          {activeTab === 'subledger' && (
            <SubledgerTab idToken={session.idToken} session={session} />
          )}
          {activeTab === 'coa_periods' && (
            <MasterAccountsPeriodsTab idToken={session.idToken} session={session} />
          )}
          {activeTab === 'enterprise' && (
            <EnterpriseTab
              idToken={session.idToken}
              session={session}
              initialSubTab={activeNavItem.enterpriseSubTab || 'mode'}
              operatingMode={operatingMode}
              onModeChanged={(nextMode) => {
                const companyId = session?.companyId || session?.member?.company_id || ''
                saveCompanyMode(companyId, nextMode)
                setOperatingMode(nextMode)
              }}
            />
          )}
          {activeTab === 'tasks' && (
            <TasksTab
              idToken={session.idToken}
              session={session}
              onTaskChanged={loadNotifications}
            />
          )}
          {activeTab === 'members' && (
            <MembersCodesTab
              idToken={session.idToken}
              defaultCompanyName={session.companyName || ''}
            />
          )}
          {activeTab === 'settings' && (
            <AISettingsPanel
              idToken={session.idToken}
              operatingMode={operatingMode}
              health={health}
              loadingStatus={loadingStatus}
              onRefreshStatus={refreshStatus}
            />
          )}
          {activeTab === 'profile' && (
            <ProfileTab session={session} onSessionUpdate={onSessionUpdate} />
          )}
          </Suspense>
        </main>
      </div>
    </div>
  )
}




