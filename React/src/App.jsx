import { useEffect, useRef, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { auth, isFirebaseConfigured } from './lib/firebase'
import { getUserProfile, logoutAccount } from './services/authService'
import AuthPage from './pages/AuthPage'
import './App.css'

const ROLE_LABELS = {
  user: 'User',
  super_admin: 'Super Admin',
}

export default function App() {
  const [session, setSession] = useState(null)
  const [authNotice, setAuthNotice] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const isRegisteringRef = useRef(false)

  useEffect(() => {
    if (session) {
      document.title = 'Sesi Aktif'
    }
  }, [session])

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) return undefined

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (isRegisteringRef.current) return

      if (!user) {
        setSession(null)
        return
      }

      try {
        const profile = await getUserProfile(user.uid)
        setSession({ user, profile })
      } catch {
        setSession({ user, profile: null })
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
    const roleKey = session.profile?.role
    const roleText = ROLE_LABELS[roleKey] ?? 'Belum tersedia'

    return (
      <main className="page">
        <section className="auth-card" aria-labelledby="session-title">
          <h1 id="session-title" className="auth-title">
            Masuk Berhasil
          </h1>

          <div className="session-info">
            <div className="session-row">
              <span className="session-label">Nama</span>
              <span className="session-value">
                {session.profile?.full_name ?? '-'}
              </span>
            </div>
            <div className="session-row">
              <span className="session-label">Email</span>
              <span className="session-value">{session.user.email}</span>
            </div>
            <div className="session-row">
              <span className="session-label">Jenis akun</span>
              <span className="session-value">{roleText}</span>
            </div>
          </div>

          <p className="session-note">
            Tampilan sementara untuk pengujian autentikasi dan Firebase ID Token.
          </p>

          <button
            type="button"
            className="submit-button"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            {isLoggingOut ? 'Memproses...' : 'Keluar'}
          </button>
        </section>
      </main>
    )
  }

  return (
    <AuthPage
      initialNotice={authNotice}
      onAuthenticated={({ user, profile }) => {
        setAuthNotice('')
        setSession({ user, profile })
      }}
      onRegisterStateChange={(flag) => {
        isRegisteringRef.current = flag
      }}
    />
  )
}
