import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth, isFirebaseConfigured } from './lib/firebase'
import { logoutAccount } from './services/authService'
import { getMemberStatus } from './utils/rbac'
import AuthPage from './pages/AuthPage'
import LobbyView from './components/LobbyView'
import './App.css'

const DashboardLayout = lazy(() => import('./components/dashboard/DashboardLayout'))

export default function App() {
  const [session, setSession] = useState(null)
  const [authNotice, setAuthNotice] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const isAuthFlowActiveRef = useRef(false)

  useEffect(() => {
    if (!session) return
    const status = getMemberStatus(session)
    document.title =
      status === 'active'
        ? 'Dashboard — aruna'
        : 'Menu Lobi — aruna'
  }, [session])

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return undefined

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (isAuthFlowActiveRef.current) return
      if (!user) {
        setSession(null)
      }
    })

    return () => unsubscribe()
  }, [])

  async function handleLogout() {
    setIsLoggingOut(true)
    try {
      await logoutAccount()
      setSession(null)
      setAuthNotice('Berhasil keluar.')
    } finally {
      setIsLoggingOut(false)
    }
  }

  if (session) {
    if (getMemberStatus(session) !== 'active') {
      return (
        <LobbyView
          session={session}
          isLoggingOut={isLoggingOut}
          onLogout={handleLogout}
          onSessionConfirmed={(nextSession) => setSession(nextSession)}
        />
      )
    }

    return (
      <Suspense fallback={<div role="status">Memuat dashboard...</div>}>
        <DashboardLayout
          session={session}
          isLoggingOut={isLoggingOut}
          onLogout={handleLogout}
          onSessionUpdate={(nextSession) => setSession(nextSession)}
        />
      </Suspense>
    )
  }

  return (
    <AuthPage
      initialNotice={authNotice}
      onAuthenticated={(nextSession) => {
        setAuthNotice('')
        setSession(nextSession)
      }}
      onAuthFlowChange={(active) => {
        isAuthFlowActiveRef.current = active
      }}
    />
  )
}
