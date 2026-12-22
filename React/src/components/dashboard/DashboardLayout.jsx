import { useCallback, useEffect, useState } from 'react'
import {
  checkBackendHealth,
  checkDbHealth,
  getAIStatus,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../../services/apiService'
import { getLocalProfilePhoto } from '../../services/authService'
import { formatDateID } from '../../utils/money'
import {
  canAccessTab,
  getEffectiveRole,
  getRoleDisplayLabel,
  getRolePillClass,
} from '../../utils/rbac'
import AISettingsPanel from './AISettingsPanel'
import AuditAITab from './AuditAITab'
import CashflowForecastTab from './CashflowForecastTab'
import JournalsTab from './JournalsTab'
import MembersCodesTab from './MembersCodesTab'
import OverviewTab from './OverviewTab'
import ProfileTab from './ProfileTab'
import SubledgerTab from './SubledgerTab'
import TasksTab from './TasksTab'
import './dashboard.css'

const NAV_ITEMS = [
  { id: 'overview', label: 'Ringkasan' },
  { id: 'journals', label: 'Jurnal & Approval' },
  { id: 'cashflow', label: 'Cashflow & 1Q' },
  { id: 'audit', label: 'Audit AI & Chat' },
  { id: 'subledger', label: 'Sub-Ledger AR/AP' },
  { id: 'tasks', label: 'Tugas' },
  { id: 'members', label: 'Anggota & Kode' },
  { id: 'settings', label: 'Pengaturan' },
  { id: 'profile', label: 'Profil' },
]

const PAGE_TITLES = {
  overview: {
    title: 'Ringkasan Dashboard',
    sub: 'Status sistem dan akses cepat modul.',
  },
  journals: {
    title: 'Jurnal & Dual-Approval',
    sub: 'Buku besar, pengajuan review, dan persetujuan jurnal.',
  },
  cashflow: {
    title: 'Cashflow & Forecast 1Q',
    sub: 'Ringkasan kas kuartalan dan proyeksi 90 hari.',
  },
  audit: {
    title: 'Audit AI & Chat',
    sub: 'Audit anomali transaksi dan asisten tanya-jawab.',
  },
  subledger: {
    title: 'Sub-Ledger AR/AP & Aset',
    sub: 'Dokumen tagihan, pembayaran, pihak, dan aset tetap.',
  },
  tasks: {
    title: 'Manajemen & Daftar Tugas',
    sub: 'Pembagian tugas, pemantauan progres, dan persetujuan hasil.',
  },
  members: {
    title: 'Anggota & Rotasi Kode',
    sub: 'Manajemen anggota, permintaan ubah nama, dan rotasi kode.',
  },
  settings: {
    title: 'Pengaturan AI (Admin)',
    sub: 'Konfigurasi API Key Gemini dan aturan AI kustom.',
  },
  profile: {
    title: 'Profil Akun',
    sub: 'Kelola nama, foto profil, dan kata sandi.',
  },
}

export default function DashboardLayout({
  session,
  isLoggingOut,
  onLogout,
  onSessionUpdate,
}) {
  const [activeTab, setActiveTab] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [health, setHealth] = useState(null)
  const [dbHealth, setDbHealth] = useState(null)
  const [aiStatus, setAiStatus] = useState(null)
  const [loadingStatus, setLoadingStatus] = useState(false)
  const [copiedToken, setCopiedToken] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifOpen, setNotifOpen] = useState(false)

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
    const [h, db, ai] = await Promise.all([
      checkBackendHealth(),
      checkDbHealth(),
      getAIStatus(),
    ])
    setHealth(h)
    setDbHealth(db)
    setAiStatus(ai)
    setLoadingStatus(false)
  }, [])

  useEffect(() => {
    const id = window.setTimeout(() => {
      void refreshStatus()
      void loadNotifications()
    }, 0)
    const timer = window.setInterval(() => {
      void loadNotifications()
    }, 20000)
    return () => {
      window.clearTimeout(id)
      window.clearInterval(timer)
    }
  }, [refreshStatus, loadNotifications])

  const effectiveRole = getEffectiveRole(session)
  const isAdmin = effectiveRole === 'admin'
  const isSupervisor = effectiveRole === 'supervisor'
  const roleLabel = getRoleDisplayLabel(session)
  const rolePillClass = getRolePillClass(session)

  const visibleNav = NAV_ITEMS.filter((item) => canAccessTab(session, item.id))
  const safeActiveTab = canAccessTab(session, activeTab) ? activeTab : 'overview'
  const pageMeta = PAGE_TITLES[safeActiveTab] ?? PAGE_TITLES.overview

  function getNavBadge(tabId) {
    if (tabId === 'members' || tabId === 'settings') return 'Admin'
    if (isSupervisor && tabId === 'subledger') return 'RO'
    if (isSupervisor && (tabId === 'cashflow' || tabId === 'audit')) return 'Review'
    return ''
  }

  async function handleOpenNotification(item) {
    if (!item.is_read && session.idToken) {
      await markNotificationRead({ idToken: session.idToken, id: item.id })
      void loadNotifications()
    }
    if (item.target_tab && canAccessTab(session, item.target_tab)) {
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

  function handleNavigate(tabId) {
    if (!canAccessTab(session, tabId)) return
    setActiveTab(tabId)
    setSidebarOpen(false)
  }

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

      <aside className={`dash-sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="dash-brand">
          <div className="dash-brand-left">
            <span className="dash-logo" aria-hidden="true">
              A
            </span>
            <div>
              <div className="dash-brand-title">aruna.org</div>
              <div className="dash-brand-sub">
                {session.companyName || (isAdmin ? 'Admin Workspace' : isSupervisor ? 'Supervisor Workspace' : 'Staff Workspace')}
              </div>
            </div>
          </div>
          <button
            type="button"
            className="dash-close-nav"
            onClick={() => setSidebarOpen(false)}
            aria-label="Tutup menu"
          >
            ✕
          </button>
        </div>

        <nav className="dash-nav" aria-label="Menu utama dashboard">
          {visibleNav.map((item) => {
            const badge = getNavBadge(item.id)
            return (
              <button
                key={item.id}
                type="button"
                className={`dash-nav-item ${safeActiveTab === item.id ? 'active' : ''}`}
                onClick={() => handleNavigate(item.id)}
              >
                <span>{item.label}</span>
                {badge && (
                  <span className="dash-nav-badge">{badge}</span>
                )}
              </button>
            )
          })}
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
              onClick={() => setSidebarOpen(true)}
              aria-label="Buka menu navigasi"
            >
              ☰
            </button>
            <div>
              <h1 className="dash-page-title">{pageMeta.title}</h1>
              <p className="dash-page-sub">{pageMeta.sub}</p>
            </div>
          </div>
          <div className="dash-topbar-right">
            <div className="notif-wrap">
              <button
                type="button"
                className="notif-btn"
                onClick={() => setNotifOpen((p) => !p)}
                aria-label="Notifikasi"
              >
                <span aria-hidden="true">🔔</span>
                {unreadCount > 0 && (
                  <span className="notif-count">{unreadCount}</span>
                )}
              </button>
              {notifOpen && (
                <div className="notif-dropdown" role="region" aria-label="Daftar Notifikasi">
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
            <span className={`role-pill ${rolePillClass}`}>
              {roleLabel}
            </span>
            <span className={`conn-pill ${connClass}`}>
              <span className="conn-dot" aria-hidden="true" />
              {connLabel}
            </span>
          </div>
        </header>

        <main className="dash-content">
          {safeActiveTab === 'overview' && (
            <OverviewTab
              session={session}
              health={health}
              dbHealth={dbHealth}
              aiStatus={aiStatus}
              loadingStatus={loadingStatus}
              onRefreshStatus={refreshStatus}
              onNavigate={handleNavigate}
            />
          )}
          {safeActiveTab === 'journals' && canAccessTab(session, 'journals') && (
            <JournalsTab idToken={session.idToken} session={session} />
          )}
          {safeActiveTab === 'cashflow' && canAccessTab(session, 'cashflow') && (
            <CashflowForecastTab idToken={session.idToken} />
          )}
          {safeActiveTab === 'audit' && canAccessTab(session, 'audit') && (
            <AuditAITab idToken={session.idToken} session={session} />
          )}
          {safeActiveTab === 'subledger' && canAccessTab(session, 'subledger') && (
            <SubledgerTab idToken={session.idToken} session={session} />
          )}
          {safeActiveTab === 'tasks' && canAccessTab(session, 'tasks') && (
            <TasksTab
              idToken={session.idToken}
              session={session}
              onTaskChanged={loadNotifications}
            />
          )}
          {safeActiveTab === 'members' && canAccessTab(session, 'members') && (
            <MembersCodesTab
              idToken={session.idToken}
              defaultCompanyName={session.companyName || ''}
            />
          )}
          {safeActiveTab === 'settings' && canAccessTab(session, 'settings') && (
            <AISettingsPanel idToken={session.idToken} />
          )}
          {safeActiveTab === 'profile' && (
            <ProfileTab session={session} onSessionUpdate={onSessionUpdate} />
          )}
        </main>
      </div>
    </div>
  )
}
